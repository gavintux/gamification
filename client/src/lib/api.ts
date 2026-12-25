import type {
  AnalyzeCourseResult,
  CourseParamInput,
  GeneratedCoursePlan,
  UpgradeCourseResult,
} from '@octalysis/shared';

export interface AccessCredentials {
  mode: 'passcode' | 'byok';
  passcode: string;
  apiKey: string;
  model: string;
}

const ACCESS_STORAGE_KEY = 'octalysis_studio_access_v1';

export function loadCredentials(): AccessCredentials {
  try {
    const raw = localStorage.getItem(ACCESS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AccessCredentials>;
      return {
        mode: parsed.mode === 'byok' ? 'byok' : 'passcode',
        passcode: parsed.passcode || '',
        apiKey: parsed.apiKey || '',
        model: parsed.model || 'gemini-2.5-flash',
      };
    }
  } catch {
    // ignore storage errors
  }
  return { mode: 'passcode', passcode: '', apiKey: '', model: 'gemini-2.5-flash' };
}

export function saveCredentials(creds: AccessCredentials): void {
  try {
    localStorage.setItem(ACCESS_STORAGE_KEY, JSON.stringify(creds));
  } catch {
    // ignore
  }
}

function apiBase(): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? `${base}api` : `${base}/api`;
}

function buildHeaders(creds: AccessCredentials, json = true): Record<string, string> {
  const headers: Record<string, string> = {};
  if (json) headers['Content-Type'] = 'application/json';
  if (creds.mode === 'byok' && creds.apiKey.trim()) {
    headers['X-Gemini-Api-Key'] = creds.apiKey.trim();
  } else if (creds.passcode.trim()) {
    headers['X-School-Passcode'] = creds.passcode.trim();
  }
  return headers;
}

async function handleJson<T>(resp: Response): Promise<T> {
  const data = (await resp.json().catch(() => null)) as { error?: string; code?: string } | null;
  if (!resp.ok) {
    const err = new Error(data?.error || `伺服器回應錯誤（HTTP ${resp.status}）`) as Error & {
      code?: string;
      status?: number;
    };
    err.code = data?.code;
    err.status = resp.status;
    throw err;
  }
  return data as T;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  auth: {
    hasServerKey: boolean;
    passcodeRequired: boolean;
    byokSupported: boolean;
    defaultModel: string;
  };
  curriculumSubjects: string[];
}

export async function fetchHealth(): Promise<HealthResponse> {
  const resp = await fetch(`${apiBase()}/health`);
  return handleJson<HealthResponse>(resp);
}

export async function verifyAccess(
  creds: AccessCredentials,
): Promise<{ ok: boolean; mode: string; message: string }> {
  const resp = await fetch(`${apiBase()}/auth/verify`, {
    method: 'POST',
    headers: buildHeaders(creds),
    body: JSON.stringify({}),
  });
  return handleJson(resp);
}

export async function uploadAndParseFile(file: File): Promise<{
  filename: string;
  title: string;
  grade?: number;
  periods?: number;
  text: string;
}> {
  const form = new FormData();
  form.append('file', file);
  const resp = await fetch(`${apiBase()}/parse-file`, {
    method: 'POST',
    body: form,
  });
  return handleJson(resp);
}

export async function analyzeCourseApi(
  creds: AccessCredentials,
  payload: {
    courseText: string;
    courseTitle?: string;
    grade?: number;
    periods?: number;
  },
): Promise<AnalyzeCourseResult> {
  const resp = await fetch(`${apiBase()}/analyze`, {
    method: 'POST',
    headers: buildHeaders(creds),
    body: JSON.stringify({ ...payload, model: creds.model }),
  });
  return handleJson<AnalyzeCourseResult>(resp);
}

export async function generateCourseApi(
  creds: AccessCredentials,
  payload: CourseParamInput,
): Promise<GeneratedCoursePlan> {
  const resp = await fetch(`${apiBase()}/generate`, {
    method: 'POST',
    headers: buildHeaders(creds),
    body: JSON.stringify({ ...payload, model: creds.model }),
  });
  return handleJson<GeneratedCoursePlan>(resp);
}

export async function upgradeCourseApi(
  creds: AccessCredentials,
  payload: {
    originalText: string;
    beforeScores: Record<string, number>;
    selectedWins: Array<{ title: string; target_drives: string[]; before: string; after: string }>;
  },
): Promise<UpgradeCourseResult> {
  const resp = await fetch(`${apiBase()}/upgrade`, {
    method: 'POST',
    headers: buildHeaders(creds),
    body: JSON.stringify({ ...payload, model: creds.model }),
  });
  return handleJson<UpgradeCourseResult>(resp);
}

export function downloadTextFile(filename: string, content: string, mime = 'text/markdown;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function openInObsidian(filename: string, markdown: string): void {
  const cleanName = filename.replace(/\.md$/i, '');
  const uri = `obsidian://new?name=${encodeURIComponent(cleanName)}&content=${encodeURIComponent(markdown)}`;
  window.location.href = uri;
}
