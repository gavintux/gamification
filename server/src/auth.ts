import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export interface ResolvedAiAuth {
  apiKey: string;
  mode: 'byok' | 'school_passcode' | 'server_open';
}

declare module 'express-serve-static-core' {
  interface Request {
    aiAuth?: ResolvedAiAuth;
  }
}

function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function getAuthConfigStatus() {
  const hasServerKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  const passcodeRequired = Boolean(process.env.SCHOOL_PASSCODE?.trim());
  return {
    hasServerKey,
    passcodeRequired,
    byokSupported: true,
    defaultModel: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
  };
}

/**
 * Dual-mode AI Auth:
 * 1) External workshop teachers pass `X-Gemini-Api-Key` (BYOK) -> uses their own key directly.
 * 2) School teachers pass `X-School-Passcode` matching `SCHOOL_PASSCODE` -> uses server `GEMINI_API_KEY`.
 * 3) If `SCHOOL_PASSCODE` is unset in local dev and `GEMINI_API_KEY` is set -> uses server key.
 */
export function resolveAiAuth(req: Request, res: Response, next: NextFunction): void {
  const byokKey = String(req.header('X-Gemini-Api-Key') || '').trim();
  if (byokKey) {
    if (byokKey.length < 20 || /\s/.test(byokKey)) {
      res.status(400).json({
        error: '自帶 Gemini API Key 格式看來不完整，請確認已完整複製（以 AIza 開頭）。',
      });
      return;
    }
    req.aiAuth = { apiKey: byokKey, mode: 'byok' };
    next();
    return;
  }

  const serverKey = (process.env.GEMINI_API_KEY || '').trim();
  const expectedPasscode = (process.env.SCHOOL_PASSCODE || '').trim();

  if (expectedPasscode) {
    const providedPasscode = String(req.header('X-School-Passcode') || '').trim();
    if (!providedPasscode) {
      res.status(401).json({
        error: '請點擊右上角「🔑 存取設定」，輸入校內通關碼，或填入您自己的免費 Gemini API Key（外校研習 BYOK 模式）。',
        code: 'AUTH_REQUIRED',
      });
      return;
    }
    if (!safeEqual(providedPasscode, expectedPasscode)) {
      res.status(401).json({
        error: '校內通關碼不正確，請重新確認；若為外校研習夥伴，可切換至「自帶 Gemini API Key」分頁免費體驗！',
        code: 'INVALID_PASSCODE',
      });
      return;
    }
    if (!serverKey) {
      res.status(503).json({
        error: '伺服器尚未設定 GEMINI_API_KEY，請聯繫管理員或改用 BYOK 自帶金鑰模式。',
      });
      return;
    }
    req.aiAuth = { apiKey: serverKey, mode: 'school_passcode' };
    next();
    return;
  }

  if (serverKey) {
    req.aiAuth = { apiKey: serverKey, mode: 'server_open' };
    next();
    return;
  }

  res.status(401).json({
    error: '本機／伺服器尚未配置 GEMINI_API_KEY。請點擊右上角「🔑 存取設定」輸入您自己的 Gemini API Key（BYOK）。',
    code: 'AUTH_REQUIRED',
  });
}

// Lightweight in-memory sliding-window IP rate limiter
const ipHits = new Map<string, number[]>();

export function aiRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const limitPerMin = Math.max(3, Number(process.env.RATE_LIMIT_PER_MIN || 15));
  const ip =
    String(req.header('CF-Connecting-IP') || req.header('X-Forwarded-For') || req.ip || 'local')
      .split(',')[0]
      .trim();

  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (ipHits.get(ip) ?? []).filter((ts) => ts > windowStart);

  if (recent.length >= limitPerMin) {
    res.setHeader('Retry-After', '60');
    res.status(429).json({
      error: `請求過於頻繁（每分鐘上限 ${limitPerMin} 次），請稍候 1 分鐘再試。`,
    });
    return;
  }

  recent.push(now);
  ipHits.set(ip, recent);
  next();
}
