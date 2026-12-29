const ALLOWED_SERVER_MODELS = new Set(['gemini-2.5-flash', 'gemini-2.5-flash-lite']);
const ALLOWED_BYOK_MODELS = new Set(['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro']);

export interface GeminiInlineAttachment {
  mimeType: string;
  dataBase64: string;
}

export interface GeminiJsonCallOptions {
  apiKey: string;
  authMode: 'byok' | 'school_passcode' | 'server_open';
  systemInstruction: string;
  userPrompt: string;
  attachments?: GeminiInlineAttachment[];
  requestedModel?: string;
  temperature?: number;
  maxOutputTokens?: number;
}

function buildFallbackChain(
  primary: string,
  allowSet: Set<string>,
): string[] {
  const ordered =
    primary === 'gemini-2.5-pro'
      ? ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.5-flash-lite']
      : primary === 'gemini-2.5-flash-lite'
        ? ['gemini-2.5-flash-lite', 'gemini-2.5-flash']
        : ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];
  return ordered.filter((m, idx) => allowSet.has(m) && ordered.indexOf(m) === idx);
}

function isTransientOverload(status: number, message: string): boolean {
  if (status === 500 || status === 502 || status === 503 || status === 504) return true;
  return /high demand|unavailable|overloaded|try again later/i.test(message);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function callGeminiJson<T>(options: GeminiJsonCallOptions): Promise<T> {
  const defaultModel = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const allowSet = options.authMode === 'byok' ? ALLOWED_BYOK_MODELS : ALLOWED_SERVER_MODELS;
  const primaryModel =
    options.requestedModel && allowSet.has(options.requestedModel)
      ? options.requestedModel
      : allowSet.has(defaultModel)
        ? defaultModel
        : 'gemini-2.5-flash';

  const modelChain = buildFallbackChain(primaryModel, allowSet);

  const userParts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [{ text: options.userPrompt }];

  if (options.attachments && options.attachments.length > 0) {
    for (const att of options.attachments) {
      userParts.push({
        inlineData: {
          mimeType: att.mimeType,
          data: att.dataBase64,
        },
      });
    }
  }

  const payload = {
    systemInstruction: {
      parts: [{ text: options.systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: userParts,
      },
    ],
    generationConfig: {
      temperature: options.temperature ?? 0.55,
      maxOutputTokens: options.maxOutputTokens ?? 8192,
      responseMimeType: 'application/json',
    },
  };

  let lastOverload = false;
  let lastErrMsg = '';

  for (let mIdx = 0; mIdx < modelChain.length; mIdx++) {
    const model = modelChain[mIdx];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const maxAttemptsForModel = mIdx === 0 ? 2 : 1;

    for (let attempt = 1; attempt <= maxAttemptsForModel; attempt++) {
      let resp: Response;
      try {
        resp = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': options.apiKey,
          },
          body: JSON.stringify(payload),
        });
      } catch {
        lastOverload = true;
        lastErrMsg = '無法連線至 Google Gemini 伺服器，請稍後重試。';
        if (attempt < maxAttemptsForModel) {
          await sleep(1200);
          continue;
        }
        break;
      }

      const data = (await resp.json().catch(() => null)) as {
        error?: { message?: string; status?: string };
        candidates?: Array<{
          finishReason?: string;
          content?: { parts?: Array<{ text?: string }> };
        }>;
      } | null;

      if (!resp.ok) {
        const errMsg = data?.error?.message || `Gemini API 回傳錯誤（HTTP ${resp.status}）`;
        if (resp.status === 400 || resp.status === 403) {
          throw new Error(`Gemini API 驗證或請求失敗：${errMsg}`);
        }
        if (resp.status === 429) {
          // If primary hits rate limit and a fallback model exists, try fallback first
          lastErrMsg = 'Gemini API 配額暫時已達上限，請稍候再試，或切換至自帶 Gemini API Key。';
          if (mIdx < modelChain.length - 1) {
            console.warn(`[gemini] ${model} hit 429, falling back to ${modelChain[mIdx + 1]}`);
            break;
          }
          throw new Error(lastErrMsg);
        }
        if (isTransientOverload(resp.status, errMsg)) {
          lastOverload = true;
          lastErrMsg = errMsg;
          if (attempt < maxAttemptsForModel) {
            console.warn(`[gemini] ${model} high demand (${resp.status}), retrying in 1.2s...`);
            await sleep(1200);
            continue;
          }
          if (mIdx < modelChain.length - 1) {
            console.warn(
              `[gemini] ${model} still unavailable (${resp.status}), falling back to ${modelChain[mIdx + 1]}`,
            );
            break;
          }
          break;
        }
        throw new Error(errMsg);
      }

      const candidate = data?.candidates?.[0];
      const rawText = candidate?.content?.parts?.map((p) => p.text || '').join('') || '';
      if (!rawText.trim()) {
        if (attempt < maxAttemptsForModel) {
          await sleep(800);
          continue;
        }
        if (mIdx < modelChain.length - 1) break;
        throw new Error('AI 未回傳有效內容，請稍後重試。');
      }

      return extractJson<T>(rawText);
    }
  }

  if (lastOverload) {
    throw new Error(
      'Google Gemini 伺服器目前瞬間流量尖峰（高負載 503），系統已自動重試並切換備援模型仍暫時壅塞，請稍候 10–30 秒後再試一次。',
    );
  }
  throw new Error(lastErrMsg || 'Gemini API 暫時無法回應，請稍後再試。');
}

function extractJson<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new Error('AI 回傳格式無法解析為 JSON，請重新執行一次。');
  }
}
