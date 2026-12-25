const ALLOWED_SERVER_MODELS = new Set(['gemini-2.5-flash', 'gemini-2.5-flash-lite']);
const ALLOWED_BYOK_MODELS = new Set(['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro']);

export interface GeminiJsonCallOptions {
  apiKey: string;
  authMode: 'byok' | 'school_passcode' | 'server_open';
  systemInstruction: string;
  userPrompt: string;
  requestedModel?: string;
  temperature?: number;
  maxOutputTokens?: number;
}

export async function callGeminiJson<T>(options: GeminiJsonCallOptions): Promise<T> {
  const defaultModel = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const allowSet = options.authMode === 'byok' ? ALLOWED_BYOK_MODELS : ALLOWED_SERVER_MODELS;
  const model =
    options.requestedModel && allowSet.has(options.requestedModel)
      ? options.requestedModel
      : allowSet.has(defaultModel)
        ? defaultModel
        : 'gemini-2.5-flash';

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const payload = {
    systemInstruction: {
      parts: [{ text: options.systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: options.userPrompt }],
      },
    ],
    generationConfig: {
      temperature: options.temperature ?? 0.55,
      maxOutputTokens: options.maxOutputTokens ?? 8192,
      responseMimeType: 'application/json',
    },
  };

  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': options.apiKey,
    },
    body: JSON.stringify(payload),
  });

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
      throw new Error('Gemini API 配額暫時已達上限，請稍候再試，或切換至自帶 Gemini API Key。');
    }
    throw new Error(errMsg);
  }

  const candidate = data?.candidates?.[0];
  const rawText = candidate?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!rawText.trim()) {
    throw new Error('AI 未回傳有效內容，請稍後重試。');
  }

  return extractJson<T>(rawText);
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
