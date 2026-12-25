import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CURRICULUM_DIR = path.resolve(__dirname, '../data/curriculum');

export interface CurriculumItem {
  code: string;
  text: string;
  grades?: number[];
  stage?: string;
  issue?: string;
}

interface SubjectFileData {
  subject_key: string;
  subject: string;
  domain?: string;
  aliases?: string[];
  core_competencies?: CurriculumItem[];
  learning_performance?: CurriculumItem[];
  learning_content?: CurriculumItem[];
}

export interface CurriculumLookupBundle {
  grade: number;
  stage: string;
  general_core: CurriculumItem[];
  subjects: Array<{
    subject: string;
    domain: string;
    core_competencies: CurriculumItem[];
    learning_performance: CurriculumItem[];
    learning_content: CurriculumItem[];
  }>;
  issues: CurriculumItem[];
  missing_subjects: string[];
}

let cachedSubjects: SubjectFileData[] | null = null;
let cachedGeneralCore: CurriculumItem[] | null = null;
let cachedIssues: CurriculumItem[] | null = null;

function readJson<T>(filename: string): T {
  const full = path.join(CURRICULUM_DIR, filename);
  return JSON.parse(fs.readFileSync(full, 'utf-8')) as T;
}

function ensureLoaded(): void {
  if (cachedSubjects && cachedGeneralCore && cachedIssues) return;
  if (!fs.existsSync(CURRICULUM_DIR)) {
    cachedSubjects = [];
    cachedGeneralCore = [];
    cachedIssues = [];
    return;
  }

  const files = fs.readdirSync(CURRICULUM_DIR).filter((f) => f.endsWith('.json'));
  const subjects: SubjectFileData[] = [];

  for (const f of files.sort()) {
    if (f === 'manifest.json') continue;
    if (f === 'general_core.json') {
      const raw = readJson<{ items?: CurriculumItem[]; core_competencies?: CurriculumItem[] }>(f);
      cachedGeneralCore = raw.items ?? raw.core_competencies ?? [];
      continue;
    }
    if (f === 'issues_19.json') {
      const raw = readJson<{ items?: CurriculumItem[]; issues?: Array<{ name?: string; items?: CurriculumItem[] }> }>(f);
      if (Array.isArray(raw.items)) {
        cachedIssues = raw.items;
      } else if (Array.isArray(raw.issues)) {
        cachedIssues = raw.issues.flatMap((grp) =>
          (grp.items ?? []).map((it) => ({ ...it, issue: it.issue ?? grp.name })),
        );
      } else {
        cachedIssues = [];
      }
      continue;
    }
    subjects.push(readJson<SubjectFileData>(f));
  }

  cachedSubjects = subjects;
  cachedGeneralCore = cachedGeneralCore ?? [];
  cachedIssues = cachedIssues ?? [];
}

function findSubject(query: string): SubjectFileData | null {
  ensureLoaded();
  const q = query.trim().toLowerCase();
  if (!q || !cachedSubjects) return null;

  for (const data of cachedSubjects) {
    const aliases = [data.subject_key, data.subject, data.domain ?? '', ...(data.aliases ?? [])];
    if (aliases.some((a) => a && a.toLowerCase() === q)) return data;
  }
  for (const data of cachedSubjects) {
    const aliases = [data.subject_key, data.subject, data.domain ?? '', ...(data.aliases ?? [])];
    if (aliases.some((a) => a && (a.toLowerCase().includes(q) || q.includes(a.toLowerCase())))) {
      return data;
    }
  }
  return null;
}

function tokenizeQuery(query: string): string[] {
  if (!query.trim()) return [];
  const parts = query
    .trim()
    .split(/[\s,，、/／;；・\-]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const tokens: string[] = [];
  for (const p of parts) {
    if (!tokens.includes(p)) tokens.push(p);
    if (p.length >= 4 && /^[\u4e00-\u9fff]+$/.test(p)) {
      for (let i = 0; i < p.length - 1; i += 2) {
        const bg = p.slice(i, i + 2);
        if (bg.length === 2 && !tokens.includes(bg)) tokens.push(bg);
      }
    }
  }
  return tokens;
}

function scoreText(text: string, code: string, extra: string, tokens: string[]): number {
  if (tokens.length === 0) return 1;
  const hay = `${code} ${extra} ${text}`.toLowerCase();
  let score = 0;
  tokens.forEach((tok, idx) => {
    const tl = tok.toLowerCase();
    if (tl === code.toLowerCase()) score += 100;
    else if (hay.includes(tl)) score += idx === 0 ? 20 : 10;
  });
  return score;
}

function filterAndRank(items: CurriculumItem[], grade: number, tokens: string[], top: number): CurriculumItem[] {
  const gradeMatched = items.filter((it) => !it.grades || it.grades.length === 0 || it.grades.includes(grade));
  const scored = gradeMatched
    .map((it) => ({
      sc: scoreText(it.text || '', it.code || '', it.issue || '', tokens),
      it,
    }))
    .filter((x) => x.sc > 0)
    .sort((a, b) => b.sc - a.sc || (a.it.code || '').localeCompare(b.it.code || ''));

  if (scored.length > 0) {
    return scored.slice(0, top).map((x) => x.it);
  }
  // Fallback: return first few grade-matched items so cross-domain prompts always have verified codes
  return gradeMatched.slice(0, Math.min(top, 4));
}

export function listAvailableSubjects(): string[] {
  ensureLoaded();
  return (cachedSubjects ?? []).map((s) => s.subject);
}

export function lookupCurriculum(options: {
  subjects: string[];
  grade: number;
  query: string;
  issuesQuery?: string;
}): CurriculumLookupBundle {
  ensureLoaded();
  const { subjects, grade, query, issuesQuery } = options;
  const stage = grade <= 2 ? '第一學習階段' : grade <= 4 ? '第二學習階段' : '第三學習階段';
  const queryTokens = tokenizeQuery(query);
  const issueTokens = tokenizeQuery(issuesQuery || `${query} 戶外 閱讀 環境 科技`);

  const foundSubjects: CurriculumLookupBundle['subjects'] = [];
  const missingSubjects: string[] = [];

  for (const sName of subjects) {
    const data = findSubject(sName);
    if (!data) {
      missingSubjects.push(sName);
      continue;
    }
    foundSubjects.push({
      subject: data.subject,
      domain: data.domain || data.subject,
      core_competencies: filterAndRank(data.core_competencies ?? [], grade, queryTokens, 4),
      learning_performance: filterAndRank(data.learning_performance ?? [], grade, queryTokens, 6),
      learning_content: filterAndRank(data.learning_content ?? [], grade, queryTokens, 6),
    });
  }

  const general_core = (cachedGeneralCore ?? []).slice(0, 9);
  const issues = filterAndRank(cachedIssues ?? [], grade, issueTokens, 6);

  return {
    grade,
    stage,
    general_core,
    subjects: foundSubjects,
    issues,
    missing_subjects: missingSubjects,
  };
}
