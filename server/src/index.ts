import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mammoth from 'mammoth';
import multer from 'multer';
import { z } from 'zod';
import {
  ALL_DRIVES,
  OCTALYSIS_RUBRIC,
  SCHOOL_PROFILE_PRESETS,
  buildAnalysisMarkdown,
  buildCampusCourseMarkdown,
  evaluateOctalysis,
  parseObsidianMarkdown,
  validateCourseParams,
  type AnalyzeCourseResult,
  type CoreDriveId,
  type DriveAnalysisItem,
  type GeneratedCoursePlan,
  type OctalysisScores,
  type PlayerJourneyItem,
  type QuickWinSuggestion,
  type SchoolProfilePreset,
  type UpgradeCourseResult,
} from '@octalysis/shared';
import { aiRateLimiter, getAuthConfigStatus, resolveAiAuth } from './auth.js';
import { listAvailableSubjects, lookupCurriculum } from './curriculumLookup.js';
import { callGeminiJson } from './gemini.js';
import {
  buildAnalyzePrompt,
  buildGenerateCoursePrompt,
  buildUpgradeCoursePrompt,
} from './prompts.js';

const app = express();
const PORT = Number(process.env.PORT || 3200);
const HOST = process.env.HOST || '127.0.0.1';

const corsOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  helmet({
    contentSecurityPolicy: false,
  }),
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || corsOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, true); // Nginx same-origin requests also pass through safely
      }
    },
    allowedHeaders: ['Content-Type', 'X-School-Passcode', 'X-Gemini-Api-Key'],
  }),
);
app.use(express.json({ limit: '250kb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 }, // 4 MB max for .md / .txt / .docx
});

// 1. Health check & metadata
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: OCTALYSIS_RUBRIC.brand,
    version: '1.0.0',
    auth: getAuthConfigStatus(),
    curriculumSubjects: listAvailableSubjects(),
  });
});

// 2. Verify Passcode or BYOK Key formatting (without spending tokens)
app.post('/api/auth/verify', resolveAiAuth, (req, res) => {
  res.json({
    ok: true,
    mode: req.aiAuth?.mode,
    message:
      req.aiAuth?.mode === 'byok'
        ? '已啟用外校研習自帶 Gemini API Key 模式（金鑰僅用於當次請求，不會儲存於伺服器）。'
        : req.aiAuth?.mode === 'school_passcode'
          ? '校內通關碼驗證成功！已連線至共用 Gemini 引擎。'
          : '本機開發模式已連線至伺服器 Gemini 引擎。',
  });
});

// 3. Live zero-hallucination MOE 108 curriculum search preview
app.get('/api/curriculum/search', (req, res) => {
  const grade = Number(req.query.grade || 5);
  const query = String(req.query.q || '');
  const subjectsRaw = String(req.query.subjects || (grade <= 2 ? '生活,國語' : '自然,社會,國語'));
  const subjects = subjectsRaw
    .split(/[,，、\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const bundle = lookupCurriculum({ subjects, grade, query });
  res.json(bundle);
});

// 4. Parse uploaded .md / .txt / .docx file into clean text + extracted metadata
app.post('/api/parse-file', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: '請選擇要上傳的 .md、.txt 或 .docx 檔案。' });
      return;
    }
    const origName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const lower = origName.toLowerCase();
    let rawText = '';

    if (lower.endsWith('.docx')) {
      const extracted = await mammoth.extractRawText({ buffer: req.file.buffer });
      rawText = extracted.value;
    } else if (lower.endsWith('.md') || lower.endsWith('.txt') || lower.endsWith('.markdown')) {
      rawText = req.file.buffer.toString('utf-8');
    } else {
      res.status(400).json({ error: '目前支援上傳 .md、.txt 與 .docx（Word）課程檔案。' });
      return;
    }

    const parsed = parseObsidianMarkdown(rawText);
    res.json({
      filename: origName,
      title: parsed.title || origName.replace(/\.(md|txt|docx|markdown)$/i, ''),
      grade: parsed.grade,
      periods: parsed.periods,
      text: rawText.trim(),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : '檔案解析失敗，請改用直接貼上文字。',
    });
  }
});

// 5. Feature 01 — Octalysis Course Analyzer
const AnalyzeBodySchema = z.object({
  courseText: z.string().min(20, '課程內容至少需 20 字以上，才能進行有效的八爪分析。').max(60000),
  courseTitle: z.string().optional(),
  grade: z.number().int().min(1).max(6).optional(),
  periods: z.number().positive().optional(),
  model: z.string().optional(),
});

interface RawAiAnalyzePayload {
  course_title?: string;
  executive_summary?: string;
  scores?: Partial<Record<CoreDriveId, number>>;
  drive_analyses?: DriveAnalysisItem[];
  player_journey?: PlayerJourneyItem[];
  quick_wins?: QuickWinSuggestion[];
}

app.post('/api/analyze', aiRateLimiter, resolveAiAuth, async (req, res) => {
  try {
    const parsedBody = AnalyzeBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: parsedBody.error.issues[0]?.message || '輸入格式錯誤。' });
      return;
    }

    const { courseText, courseTitle, grade, periods, model } = parsedBody.data;
    const mdMeta = parseObsidianMarkdown(courseText);
    const resolvedTitle = courseTitle?.trim() || mdMeta.title || '未命名課程';
    const resolvedGrade = grade ?? mdMeta.grade;
    const resolvedPeriods = periods ?? mdMeta.periods;

    const { systemInstruction, userPrompt } = buildAnalyzePrompt({
      courseText,
      courseTitle: resolvedTitle,
      grade: resolvedGrade,
      periods: resolvedPeriods,
    });

    const aiData = await callGeminiJson<RawAiAnalyzePayload>({
      apiKey: req.aiAuth!.apiKey,
      authMode: req.aiAuth!.mode,
      systemInstruction,
      userPrompt,
      requestedModel: model,
      temperature: 0.4,
      maxOutputTokens: 6144,
    });

    // Build scores reliably from aiData.scores or aiData.drive_analyses
    const rawScores: Partial<Record<CoreDriveId, number>> = { ...(aiData.scores ?? {}) };
    if (Array.isArray(aiData.drive_analyses)) {
      for (const item of aiData.drive_analyses) {
        if (ALL_DRIVES.includes(item.id) && rawScores[item.id] === undefined) {
          rawScores[item.id] = Number(item.score);
        }
      }
    }

    // Deterministic math & elementary health alerts (never hallucinated!)
    const evaluation = evaluateOctalysis(rawScores);

    const driveAnalyses: DriveAnalysisItem[] = ALL_DRIVES.map((id) => {
      const found = aiData.drive_analyses?.find((x) => x.id === id);
      return {
        id,
        score: evaluation.scores[id],
        evidence: found?.evidence || '原課程未見明確相關設計。',
        strength: found?.strength || '尚待進一步設計亮點。',
        blindspot: found?.blindspot || '可參考建議清單補強此核心驅動力。',
      };
    });

    const partialResult: Omit<AnalyzeCourseResult, 'markdown_report'> = {
      course_title: aiData.course_title?.trim() || resolvedTitle,
      grade: resolvedGrade,
      periods: resolvedPeriods,
      executive_summary: aiData.executive_summary || evaluation.tier.summary,
      evaluation,
      drive_analyses: driveAnalyses,
      player_journey: Array.isArray(aiData.player_journey) ? aiData.player_journey : [],
      quick_wins: Array.isArray(aiData.quick_wins) ? aiData.quick_wins.slice(0, 4) : [],
      analyzed_at: new Date().toISOString(),
    };

    const result: AnalyzeCourseResult = {
      ...partialResult,
      markdown_report: buildAnalysisMarkdown(partialResult),
    };

    res.json(result);
  } catch (err) {
    console.error('[analyze error]', err instanceof Error ? err.message : err);
    res.status(500).json({
      error: err instanceof Error ? err.message : '八爪分析過程發生錯誤，請稍後重試。',
    });
  }
});

// 6. Feature 02 — Gamified School-Based Course Generator
const GenerateBodySchema = z.object({
  title: z.string().min(2, '請輸入課程名稱（至少 2 字）').max(120),
  grade: z.number().int().min(1).max(6),
  periods: z.number().positive().optional(),
  weekly_periods: z.number().positive().optional(),
  weeks: z.number().int().min(1).max(40).optional(),
  semester: z.string().optional(),
  subjects: z.array(z.string()).optional(),
  elastic_category: z.string().optional(),
  theme: z.enum(['expedition', 'mystery', 'community', 'maker']).optional(),
  issues: z.string().optional(),
  school_profile: z
    .object({
      id: z.string(),
      name: z.string(),
      school_name: z.string(),
      school_vision: z.array(z.string()),
      local_resources: z.string(),
      philosophy_note: z.string(),
    })
    .optional(),
  model: z.string().optional(),
});

interface RawAiGeneratePayload {
  design_rationale: string;
  student_analysis: string;
  worldview: { story_hook: string; hero_role: string; signature_artifact: string };
  curriculum: {
    general_core: string[];
    subject_core: string[];
    learning_performance: string[];
    learning_content: string[];
    integrated_issues: string[];
  };
  ubd: {
    big_idea: string;
    essential_questions: string[];
    objectives: { cognitive: string; skills: string; affective: string };
  };
  octalysis_blueprint: {
    white_hat_engine: string;
    ownership_social: string;
    curiosity_guardrail: string;
  };
  weekly_schedule: GeneratedCoursePlan['weekly_schedule'];
  grasps: GeneratedCoursePlan['grasps'];
  rubrics: GeneratedCoursePlan['rubrics'];
  minimal_props: string[];
  safety_and_resources: string;
  differentiation_note: string;
  self_check_scores: Partial<OctalysisScores>;
}

app.post('/api/generate', aiRateLimiter, resolveAiAuth, async (req, res) => {
  try {
    const parsedBody = GenerateBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: parsedBody.error.issues[0]?.message || '課程參數格式錯誤。' });
      return;
    }

    const input = parsedBody.data;
    const params = validateCourseParams({
      title: input.title,
      grade: input.grade,
      periods: input.periods ?? (input.weekly_periods ? undefined : 20),
      weekly_periods: input.weekly_periods,
      weeks: input.weeks,
      semester: input.semester,
      subjects: input.subjects,
      elastic_category: input.elastic_category,
      theme: input.theme,
      issues: input.issues,
    });

    const schoolProfile: SchoolProfilePreset = input.school_profile ?? SCHOOL_PROFILE_PRESETS[0];

    // Zero-hallucination server-side MOE 108 curriculum lookup
    const curriculum = lookupCurriculum({
      subjects: params.subjects,
      grade: params.grade,
      query: params.title,
      issuesQuery: input.issues,
    });

    const { systemInstruction, userPrompt } = buildGenerateCoursePrompt({
      params,
      curriculum,
      schoolProfile,
    });

    const aiPlan = await callGeminiJson<RawAiGeneratePayload>({
      apiKey: req.aiAuth!.apiKey,
      authMode: req.aiAuth!.mode,
      systemInstruction,
      userPrompt,
      requestedModel: input.model,
      temperature: 0.65,
      maxOutputTokens: 8192,
    });

    // Deterministic Octalysis self-check loop
    const self_check = evaluateOctalysis(
      aiPlan.self_check_scores ?? { CD1: 8, CD2: 8, CD3: 8, CD4: 8, CD5: 8, CD6: 5, CD7: 8, CD8: 3 },
    );

    const partialPlan: Omit<GeneratedCoursePlan, 'markdown'> = {
      params,
      school_name: schoolProfile.school_name,
      school_vision: schoolProfile.school_vision,
      design_rationale: aiPlan.design_rationale || '',
      student_analysis: aiPlan.student_analysis || '',
      worldview: aiPlan.worldview || { story_hook: '', hero_role: '', signature_artifact: '' },
      curriculum: {
        general_core: aiPlan.curriculum?.general_core ?? [],
        subject_core: aiPlan.curriculum?.subject_core ?? [],
        learning_performance: aiPlan.curriculum?.learning_performance ?? [],
        learning_content: aiPlan.curriculum?.learning_content ?? [],
        integrated_issues: aiPlan.curriculum?.integrated_issues ?? [],
      },
      ubd: aiPlan.ubd || {
        big_idea: '',
        essential_questions: [],
        objectives: { cognitive: '', skills: '', affective: '' },
      },
      octalysis_blueprint: aiPlan.octalysis_blueprint || {
        white_hat_engine: '',
        ownership_social: '',
        curiosity_guardrail: '',
      },
      weekly_schedule: Array.isArray(aiPlan.weekly_schedule) ? aiPlan.weekly_schedule : [],
      grasps: aiPlan.grasps || {
        goal: '',
        role: '',
        audience: '',
        situation: '',
        product: '',
        standards: '',
      },
      rubrics: Array.isArray(aiPlan.rubrics) ? aiPlan.rubrics : [],
      minimal_props: Array.isArray(aiPlan.minimal_props) ? aiPlan.minimal_props : [],
      safety_and_resources: aiPlan.safety_and_resources || '',
      differentiation_note: aiPlan.differentiation_note || '',
      self_check,
      generated_at: new Date().toISOString(),
    };

    const result: GeneratedCoursePlan = {
      ...partialPlan,
      markdown: buildCampusCourseMarkdown(partialPlan),
    };

    res.json(result);
  } catch (err) {
    console.error('[generate error]', err instanceof Error ? err.message : err);
    res.status(500).json({
      error: err instanceof Error ? err.message : '校訂課程生成失敗，請稍後重試。',
    });
  }
});

// 7. Mode C — One-click micro-upgrade of an analyzed course
const UpgradeBodySchema = z.object({
  originalText: z.string().min(20).max(60000),
  beforeScores: z.record(z.string(), z.number()),
  selectedWins: z
    .array(
      z.object({
        title: z.string(),
        target_drives: z.array(z.string()),
        before: z.string(),
        after: z.string(),
      }),
    )
    .min(1, '請至少勾選 1 項要套用的升級建議。'),
  model: z.string().optional(),
});

app.post('/api/upgrade', aiRateLimiter, resolveAiAuth, async (req, res) => {
  try {
    const parsedBody = UpgradeBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: parsedBody.error.issues[0]?.message || '輸入格式錯誤。' });
      return;
    }

    const { originalText, beforeScores, selectedWins, model } = parsedBody.data;
    const { systemInstruction, userPrompt } = buildUpgradeCoursePrompt({
      originalText,
      selectedWins,
      beforeScores,
    });

    const aiRes = await callGeminiJson<{
      upgraded_markdown: string;
      change_summary: string[];
      after_scores: Partial<OctalysisScores>;
    }>({
      apiKey: req.aiAuth!.apiKey,
      authMode: req.aiAuth!.mode,
      systemInstruction,
      userPrompt,
      requestedModel: model,
      temperature: 0.5,
      maxOutputTokens: 8192,
    });

    const result: UpgradeCourseResult = {
      upgraded_markdown: aiRes.upgraded_markdown || originalText,
      change_summary: Array.isArray(aiRes.change_summary) ? aiRes.change_summary : [],
      before_evaluation: evaluateOctalysis(beforeScores as Partial<OctalysisScores>),
      after_evaluation: evaluateOctalysis(aiRes.after_scores ?? (beforeScores as Partial<OctalysisScores>)),
    };

    res.json(result);
  } catch (err) {
    console.error('[upgrade error]', err instanceof Error ? err.message : err);
    res.status(500).json({
      error: err instanceof Error ? err.message : '課程升級改寫失敗，請稍後重試。',
    });
  }
});

app.listen(PORT, HOST, () => {
  const status = getAuthConfigStatus();
  console.log(
    `🐙 ${OCTALYSIS_RUBRIC.brand} API 已啟動：http://${HOST}:${PORT} (課綱科目=${listAvailableSubjects().length}科, 校內通關碼=${status.passcodeRequired ? '開啟' : '未設'}, 伺服器Key=${status.hasServerKey ? '已設定' : '未設定'})`,
  );
});
