import dns from 'node:dns/promises';
import net from 'node:net';

export interface FetchedUrlResult {
  url: string;
  title: string;
  text: string;
  charCount: number;
}

const MAX_REDIRECTS = 3;
const MAX_HTML_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_EXTRACTED_CHARS = 12000;
const FETCH_TIMEOUT_MS = 10000;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIp(address: string): boolean {
  const lower = address.trim().toLowerCase();
  if (net.isIPv4(lower)) return isPrivateIpv4(lower);
  if (net.isIPv6(lower)) {
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // ULA fc00::/7
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return true; // fe80::/10 link-local
    }
    if (lower.startsWith('::ffff:')) {
      const mapped = lower.slice(7);
      if (net.isIPv4(mapped)) return isPrivateIpv4(mapped);
    }
    return false;
  }
  return true;
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('網址格式不正確，請輸入完整的 http:// 或 https:// 網址。');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('僅支援讀取 http:// 或 https:// 開頭的公開網頁。');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0'
  ) {
    throw new Error('為確保系統安全，無法讀取本機或內部網路位址。');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('為確保系統安全，無法讀取私有 IP 或內部網路位址。');
    }
    return parsed;
  }

  let records: Array<{ address: string }>;
  try {
    records = await dns.lookup(host, { all: true });
  } catch {
    throw new Error(`找不到網域「${host}」，請檢查網址是否拼寫正確。`);
  }

  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw new Error('為確保系統安全，此網址指向內部或受保護網路位址，無法讀取。');
  }

  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const cp = Number(dec);
      return Number.isFinite(cp) && cp > 0 && cp < 0x10ffff ? String.fromCodePoint(cp) : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) && cp > 0 && cp < 0x10ffff ? String.fromCodePoint(cp) : ' ';
    });
}

function extractReadableTextFromHtml(html: string, fallbackTitle: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const ogTitleMatch = html.match(
    /<meta[^>]+(?:property|name)=["']og:title["'][^>]+content=["']([^"']+)["']/i,
  );
  const descMatch = html.match(
    /<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["']/i,
  );

  const title = decodeHtmlEntities((ogTitleMatch?.[1] || titleMatch?.[1] || fallbackTitle).trim())
    .replace(/\s+/g, ' ')
    .trim();
  const description = descMatch?.[1] ? decodeHtmlEntities(descMatch[1]).replace(/\s+/g, ' ').trim() : '';

  // Prefer <article> or <main> if it contains substantial content
  const articleMatch = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);

  const stripBoilerplate = (chunk: string) =>
    decodeHtmlEntities(
      chunk
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/<(script|style|noscript|svg|iframe|nav|footer|aside|header|form|button)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<\/(p|div|li|h[1-6]|tr|section|article|br|blockquote)>/gi, '\n')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, ' '),
    )
      .replace(/[ \t\r]+/g, ' ')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

  let extracted = '';
  for (const candidate of [articleMatch?.[1], mainMatch?.[1], bodyMatch?.[1], html]) {
    if (!candidate) continue;
    const cleaned = stripBoilerplate(candidate);
    if (cleaned.length >= 160 || candidate === html) {
      extracted = cleaned;
      break;
    }
  }

  const combined =
    description && !extracted.includes(description)
      ? `${description}\n\n${extracted}`.trim()
      : extracted;

  return {
    title: title || fallbackTitle,
    text: combined.slice(0, MAX_EXTRACTED_CHARS),
  };
}

async function readResponseWithLimit(resp: Response, maxBytes: number): Promise<string> {
  if (!resp.body) return (await resp.text()).slice(0, maxBytes);
  const reader = resp.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        chunks.push(value.subarray(0, Math.max(0, value.byteLength - (total - maxBytes))));
        await reader.cancel().catch(() => undefined);
        break;
      }
      chunks.push(value);
    }
  }
  const merged = Buffer.concat(chunks.map((c) => Buffer.from(c)));
  return merged.toString('utf-8');
}

export async function fetchSafeUrlContent(rawUrl: string): Promise<FetchedUrlResult> {
  let currentUrl = await assertPublicHttpUrl(rawUrl);

  let resp: Response | null = null;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    try {
      resp = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; OctalysisCourseStudio/1.0; +https://gavintux.github.io/yi/)',
          Accept: 'text/html,text/plain,text/markdown,application/xhtml+xml;q=0.9,*/*;q=0.1',
          'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.5',
        },
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'TimeoutError') {
        throw new Error('網頁連線逾時（超過 10 秒），建議直接複製網頁重點文字貼在下方。');
      }
      throw new Error('無法連線至該網址，建議改以複製貼上重點文字或上傳 PDF／圖片。');
    }

    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get('location');
      if (!loc || hop === MAX_REDIRECTS) {
        throw new Error('此網址轉址次數過多，建議直接複製目標頁面文字貼在下方。');
      }
      const nextUrl = new URL(loc, currentUrl).toString();
      currentUrl = await assertPublicHttpUrl(nextUrl);
      continue;
    }
    break;
  }

  if (!resp) {
    throw new Error('無法取得網頁回應，請稍後再試。');
  }

  if (resp.status === 401 || resp.status === 403) {
    throw new Error(
      `此網站限制自動讀取或需要登入（HTTP ${resp.status}），建議直接複製網頁重點文字貼在下方，或列印成 PDF 上傳。`,
    );
  }
  if (!resp.ok) {
    throw new Error(`網頁回傳錯誤（HTTP ${resp.status}），請確認網址是否可公開瀏覽。`);
  }

  const contentType = (resp.headers.get('content-type') || '').toLowerCase();
  if (
    !contentType.includes('text/') &&
    !contentType.includes('html') &&
    !contentType.includes('xml') &&
    !contentType.includes('json')
  ) {
    throw new Error(
      `此網址指向非文字檔案（${contentType || '未知格式'}）；若是 PDF 或圖片教材，請下載後直接使用上方「上傳教材檔案」功能！`,
    );
  }

  const rawBody = await readResponseWithLimit(resp, MAX_HTML_BYTES);
  const isHtml = contentType.includes('html') || /<html|<body|<p\b/i.test(rawBody.slice(0, 500));

  const { title, text } = isHtml
    ? extractReadableTextFromHtml(rawBody, currentUrl.hostname)
    : {
        title: currentUrl.pathname.split('/').filter(Boolean).pop() || currentUrl.hostname,
        text: rawBody.trim().slice(0, MAX_EXTRACTED_CHARS),
      };

  if (text.length < 30) {
    throw new Error(
      '此網頁可能是動態載入（如登入頁或純影音頁），擷取不到足夠文字；建議直接複製重點文字貼在下方，或截圖上傳！',
    );
  }

  return {
    url: currentUrl.toString(),
    title,
    text,
    charCount: text.length,
  };
}
