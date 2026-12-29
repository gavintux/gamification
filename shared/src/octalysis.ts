import rubricData from './octalysis-rubric.json' with { type: 'json' };
import {
  DEFAULT_COURSE_CONTEXT,
  getCourseContextSpec,
  getGamificationThemeSpec,
} from './courseContexts.js';
import { DEFAULT_PEDAGOGY_LENSES } from './pedagogy.js';
import type {
  CoreDriveId,
  CoreDriveSpec,
  CourseContextId,
  CourseParamInput,
  EvaluatedDrive,
  GamificationThemeSpec,
  HealthAlert,
  OctalysisEvaluation,
  OctalysisScores,
  OctalysisTier,
  PedagogyLensOptions,
  ValidatedCourseParams,
} from './types.js';

export const ALL_DRIVES: CoreDriveId[] = ['CD1', 'CD2', 'CD3', 'CD4', 'CD5', 'CD6', 'CD7', 'CD8'];

// Official Octalysis vertex order starting at 12 o'clock moving clockwise
export const CLOCKWISE_DRIVES: CoreDriveId[] = ['CD1', 'CD3', 'CD5', 'CD7', 'CD8', 'CD6', 'CD4', 'CD2'];

export const LIFE_MERGE_ALIASES = new Set([
  '自然',
  '自然科學',
  '社會',
  '藝術',
  '藝文',
  '音樂',
  '美勞',
  '視覺藝術',
]);

export const OCTALYSIS_RUBRIC = rubricData as unknown as {
  schema_version: string;
  brand: string;
  philosophy: string;
  framework: string;
  scoring_meta: {
    per_drive_min: number;
    per_drive_max: number;
    octalysis_max: number;
    formula_description: string;
    tiers: OctalysisTier[];
  };
  elementary_health_rules: {
    white_hat_healthy_min_pct: number;
    white_hat_caution_min_pct: number;
    intrinsic_healthy_min_pct: number;
    cd8_caution_threshold: number;
    pbl_trap_rule: {
      description: string;
      cd2_min: number;
      cd1_max: number;
      cd3_max: number;
      cd5_max: number;
    };
    badges: {
      healthy: string;
      caution: string;
      warning: string;
    };
  };
  player_journey_phases: Array<{
    id: 'discovery' | 'onboarding' | 'scaffolding' | 'endgame';
    name_zh: string;
    classroom_meaning: string;
  }>;
  core_drives: CoreDriveSpec[];
  gamification_themes: GamificationThemeSpec[];
  grade_stage_rules: Record<
    string,
    {
      stage: string;
      elastic_min: number;
      elastic_max: number;
      force_life_domain: boolean;
      default_weeks: number;
      minutes_per_period: number;
    }
  >;
};

function roundTo(n: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

export function clampScore(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return roundTo(Math.max(0, Math.min(10, v)), 1);
}

export function normalizeScores(raw: Partial<Record<CoreDriveId, number>>): OctalysisScores {
  return {
    CD1: clampScore(Number(raw.CD1 ?? 0)),
    CD2: clampScore(Number(raw.CD2 ?? 0)),
    CD3: clampScore(Number(raw.CD3 ?? 0)),
    CD4: clampScore(Number(raw.CD4 ?? 0)),
    CD5: clampScore(Number(raw.CD5 ?? 0)),
    CD6: clampScore(Number(raw.CD6 ?? 0)),
    CD7: clampScore(Number(raw.CD7 ?? 0)),
    CD8: clampScore(Number(raw.CD8 ?? 0)),
  };
}

/**
 * Deterministic Octalysis evaluator — 100% mathematically aligned with Python `octalysis_tool.py`.
 */
export function evaluateOctalysis(rawScores: Partial<Record<CoreDriveId, number>>): OctalysisEvaluation {
  const scores = normalizeScores(rawScores);
  const drivesById = Object.fromEntries(
    OCTALYSIS_RUBRIC.core_drives.map((d) => [d.id, d]),
  ) as Record<CoreDriveId, CoreDriveSpec>;

  // Official Octalysis Score: sum of squares (0–800)
  const octalysisRaw = roundTo(
    ALL_DRIVES.reduce((sum, d) => sum + scores[d] ** 2, 0),
    1,
  );
  const octalysis_score = Number.isInteger(octalysisRaw) ? octalysisRaw : octalysisRaw;
  const average_score = roundTo(
    ALL_DRIVES.reduce((sum, d) => sum + scores[d], 0) / 8,
    2,
  );

  // Elementary-Calibrated 100-point Composite Score:
  // White Hat (CD1+CD2+CD3)*1.6 [48] + Balanced (CD4+CD5)*1.4 [28]
  // + Curiosity CD7*1.2 [12] + Scarcity min(CD6,7) [7] + Safe CD8 curve [5]
  const cd8 = scores.CD8;
  const cd8Pts = cd8 >= 2 && cd8 <= 5 ? 5 : cd8 < 2 || cd8 <= 7 ? 3 : 0;
  const score_100 = roundTo(
    (scores.CD1 + scores.CD2 + scores.CD3) * 1.6 +
      (scores.CD4 + scores.CD5) * 1.4 +
      scores.CD7 * 1.2 +
      Math.min(scores.CD6, 7) +
      cd8Pts,
    1,
  );

  // White Hat vs Black Hat
  const white_hat_sum = roundTo(scores.CD1 + scores.CD2 + scores.CD3, 1);
  const black_hat_sum = roundTo(scores.CD6 + scores.CD7 + scores.CD8, 1);
  const hatTotal = white_hat_sum + black_hat_sum;
  const white_hat_ratio = hatTotal > 0 ? roundTo((white_hat_sum / hatTotal) * 100, 1) : 50;
  const black_hat_ratio = hatTotal > 0 ? roundTo(100 - white_hat_ratio, 1) : 50;

  // Right Brain Intrinsic vs Left Brain Extrinsic
  const intrinsic_sum = roundTo(scores.CD3 + scores.CD5 + scores.CD7, 1);
  const extrinsic_sum = roundTo(scores.CD2 + scores.CD4 + scores.CD6, 1);
  const brainTotal = intrinsic_sum + extrinsic_sum;
  const intrinsic_ratio = brainTotal > 0 ? roundTo((intrinsic_sum / brainTotal) * 100, 1) : 50;
  const extrinsic_ratio = brainTotal > 0 ? roundTo(100 - intrinsic_ratio, 1) : 50;

  // Tier lookup
  const tiers = OCTALYSIS_RUBRIC.scoring_meta.tiers;
  const tier = tiers.find((t) => score_100 >= t.min_score_100) ?? tiers[tiers.length - 1];

  // Elementary Health & Guardrail Checks
  const rules = OCTALYSIS_RUBRIC.elementary_health_rules;
  const { badges } = rules;
  const alerts: HealthAlert[] = [];
  let health_badge = badges.healthy;

  if (white_hat_ratio < rules.white_hat_caution_min_pct) {
    health_badge = badges.warning;
    alerts.push({
      level: 'warning',
      code: 'BLACK_HAT_HEAVY',
      message: `黑帽比例達 ${black_hat_ratio}%（白帽僅 ${white_hat_ratio}%），國小課堂長期操作易造成焦慮或疲乏，建議優先強化 CD1（使命感）與 CD3（創造自主權）。`,
    });
  } else if (white_hat_ratio < rules.white_hat_healthy_min_pct) {
    health_badge = badges.caution;
    alerts.push({
      level: 'caution',
      code: 'WHITE_HAT_BORDERLINE',
      message: `白帽比例為 ${white_hat_ratio}%（建議 ≥ ${rules.white_hat_healthy_min_pct}%），可適度補強白帽驅動力讓學習更有長效愉悅感。`,
    });
  }

  if (scores.CD8 >= rules.cd8_caution_threshold) {
    if (health_badge === badges.healthy) health_badge = badges.caution;
    alerts.push({
      level: 'warning',
      code: 'CD8_HIGH',
      message: `CD8（損失與避免）為 ${scores.CD8} 分偏高：請檢核是否含懲罰性扣分、剝奪下課或公開排名；國小建議改為低風險的『正向守護機制』（維持 2–5 分最健康）。`,
    });
  }

  const pbl = rules.pbl_trap_rule;
  if (
    scores.CD2 >= pbl.cd2_min &&
    scores.CD1 <= pbl.cd1_max &&
    scores.CD3 <= pbl.cd3_max &&
    scores.CD5 <= pbl.cd5_max
  ) {
    if (health_badge === badges.healthy) health_badge = badges.caution;
    alerts.push({
      level: 'caution',
      code: 'PBL_TRAP',
      message:
        '偵測到『淺層 PBL（點數／貼紙／排行榜）陷阱』風險：外在成就偏高但使命感、創造力與合作同理偏低，建議增加自主選擇與真實利他任務。',
    });
  }

  if (intrinsic_ratio < rules.intrinsic_healthy_min_pct) {
    alerts.push({
      level: 'info',
      code: 'EXTRINSIC_HEAVY',
      message: `右腦內在動機比例為 ${intrinsic_ratio}%（左腦外在動機 ${extrinsic_ratio}%），建議透過『任務選單（CD3）』、『同儕共創（CD5）』或『懸念探索（CD7）』提升內在樂趣。`,
    });
  }

  const rankedDesc = [...ALL_DRIVES].sort(
    (a, b) => scores[b] - scores[a] || Number(a.slice(2)) - Number(b.slice(2)),
  );
  const strongest = rankedDesc.slice(0, 2).map((id) => ({
    id,
    name_zh: drivesById[id].name_zh,
    score: scores[id],
  }));

  const hatPriority: Record<string, number> = { white: 0, balanced: 1, black: 2 };
  const boostCandidates: CoreDriveId[] = ['CD1', 'CD2', 'CD3', 'CD4', 'CD5', 'CD7', 'CD6'];
  const rankedBoost = [...boostCandidates].sort((a, b) => {
    const scoreA = scores[a] + (a === 'CD6' ? 1.5 : 0);
    const scoreB = scores[b] + (b === 'CD6' ? 1.5 : 0);
    if (scoreA !== scoreB) return scoreA - scoreB;
    const hatDiff = hatPriority[drivesById[a].hat] - hatPriority[drivesById[b].hat];
    if (hatDiff !== 0) return hatDiff;
    return Number(a.slice(2)) - Number(b.slice(2));
  });

  const upgrade_priorities = rankedBoost.slice(0, 3).map((id) => ({
    id,
    name_zh: drivesById[id].name_zh,
    score: scores[id],
    hat: drivesById[id].hat,
    brain: drivesById[id].brain,
    suggested_techniques: drivesById[id].classroom_techniques.slice(0, 2),
  }));

  const drives: EvaluatedDrive[] = ALL_DRIVES.map((id) => ({
    id,
    name_zh: drivesById[id].name_zh,
    short_zh: drivesById[id].short_zh,
    name_en: drivesById[id].name_en,
    score: scores[id],
    squared: roundTo(scores[id] ** 2, 1),
    hat: drivesById[id].hat,
    brain: drivesById[id].brain,
  }));

  return {
    brand: OCTALYSIS_RUBRIC.brand,
    octalysis_score,
    octalysis_max: 800,
    score_100,
    average_score,
    tier,
    white_hat_sum,
    black_hat_sum,
    white_hat_ratio,
    black_hat_ratio,
    intrinsic_sum,
    extrinsic_sum,
    intrinsic_ratio,
    extrinsic_ratio,
    health_badge,
    alerts,
    strongest,
    upgrade_priorities,
    scores,
    drives,
  };
}

export function validateCourseParams(input: CourseParamInput): ValidatedCourseParams {
  const course_type: CourseContextId = input.course_type ?? DEFAULT_COURSE_CONTEXT;
  const spec = getCourseContextSpec(course_type);

  const title = (input.title || '').trim();
  if (!title) {
    throw new Error('請輸入課程名稱。');
  }

  const themeId = input.theme || spec.recommended_themes[0] || 'expedition';
  const gamification_theme = getGamificationThemeSpec(themeId);

  // Flow Learning defaults ON across all 5 modes; Deep Ecology defaults OFF (user toggles by topic)
  const lenses: PedagogyLensOptions = {
    flow_learning: input.lenses?.flow_learning ?? DEFAULT_PEDAGOGY_LENSES.flow_learning,
    deep_ecology: input.lenses?.deep_ecology ?? DEFAULT_PEDAGOGY_LENSES.deep_ecology,
  };

  const warnings: string[] = [];

  const publisher = input.publisher?.trim() || undefined;

  // Branch A: Elementary 108 MOE courses (school_based & mandated)
  if (course_type === 'school_based' || course_type === 'mandated') {
    const grade = Math.floor(Number(input.grade));
    if (![1, 2, 3, 4, 5, 6].includes(grade)) {
      throw new Error('年級必須為 1 至 6 的整數。');
    }

    const stageRule = OCTALYSIS_RUBRIC.grade_stage_rules[String(grade)];
    const minutesPerPeriod = stageRule.minutes_per_period;
    const isMandated = course_type === 'mandated';

    const weeks =
      input.weeks && input.weeks > 0
        ? Math.floor(input.weeks)
        : isMandated
          ? 1
          : stageRule.default_weeks;

    let weekly_periods: number;
    let total_periods: number;

    if (
      !isMandated &&
      input.weekly_periods !== undefined &&
      input.weekly_periods !== null &&
      Number.isFinite(input.weekly_periods)
    ) {
      weekly_periods = roundTo(Number(input.weekly_periods), 2);
      total_periods = roundTo(weekly_periods * weeks, 1);
    } else if (input.periods !== undefined && input.periods !== null && Number.isFinite(input.periods)) {
      total_periods = roundTo(Number(input.periods), 1);
      weekly_periods = isMandated ? total_periods : roundTo(total_periods / weeks, 2);
    } else {
      total_periods = spec.default_periods;
      weekly_periods = isMandated ? total_periods : roundTo(total_periods / weeks, 2);
    }

    if (total_periods <= 0) {
      warnings.push('節數必須大於 0。');
    } else if (spec.enforces_table4 && weekly_periods > stageRule.elastic_max) {
      warnings.push(
        `每週 ${weekly_periods} 節已超過 ${grade} 年級（${stageRule.stage}）108 總綱表 4 彈性學習法定上限（${stageRule.elastic_min}–${stageRule.elastic_max} 節/週），建議拆分為跨學期或調整節數。`,
      );
    }

    const duration_minutes = Math.round(total_periods * minutesPerPeriod);
    const rawSubjects = (input.subjects ?? []).map((s) => s.trim()).filter(Boolean);
    const mappedSubjects: string[] = [];
    const lifeMappedFrom: string[] = [];

    for (const subj of rawSubjects) {
      if (stageRule.force_life_domain && LIFE_MERGE_ALIASES.has(subj)) {
        lifeMappedFrom.push(subj);
        if (!mappedSubjects.includes('生活')) mappedSubjects.push('生活');
      } else if (!mappedSubjects.includes(subj)) {
        mappedSubjects.push(subj);
      }
    }

    if (lifeMappedFrom.length > 0) {
      warnings.push(
        `低年級（1–2 年級）108 課綱規範：已自動將 ${lifeMappedFrom.join('、')} 對應至《生活課程》（life）。`,
      );
    }

    const finalSubjects =
      mappedSubjects.length > 0
        ? mappedSubjects
        : isMandated
          ? stageRule.force_life_domain
            ? ['生活']
            : ['自然']
          : stageRule.force_life_domain
            ? ['生活', '國語']
            : ['自然', '社會', '國語'];

    const is_open_class = Boolean(input.is_open_class ?? (isMandated && total_periods === 1));
    const passed = !warnings.some((w) => w.includes('超過') || w.includes('必須大於 0'));
    const audience = input.audience?.trim() || `國小 ${grade} 年級學生`;
    const time_summary = isMandated
      ? `單一單元共 ${total_periods} 節（${duration_minutes} 分鐘${is_open_class ? '・公開觀課版' : ''}）`
      : `共 ${weeks} 週，每週 ${weekly_periods} 節，共 ${total_periods} 節（${duration_minutes} 分鐘）`;

    return {
      title,
      course_type,
      course_type_label: spec.name_zh,
      grade,
      publisher,
      audience,
      semester: input.semester || '上',
      stage: stageRule.stage,
      elastic_category: isMandated
        ? `部定領域課程（${finalSubjects[0]}）`
        : input.elastic_category || '統整性主題/專題/議題探究',
      weeks,
      weekly_periods,
      semester_periods: total_periods,
      periods: total_periods,
      sessions: Math.max(1, Math.round(total_periods)),
      duration_hours: roundTo(duration_minutes / 60, 1),
      session_minutes: minutesPerPeriod,
      duration_minutes,
      time_summary,
      is_open_class,
      uses_moe_108: true,
      statutory_elastic_range: spec.enforces_table4
        ? `${stageRule.elastic_min}–${stageRule.elastic_max} 節/週`
        : '部定領域單元（無表 4 彈性上限）',
      force_life_domain: stageRule.force_life_domain,
      subjects: finalSubjects,
      gamification_theme,
      lenses,
      warnings,
      passed,
    };
  }

  // Branch B: Club (混齡社團)
  if (course_type === 'club') {
    const periods =
      input.periods && Number.isFinite(input.periods) && input.periods > 0
        ? roundTo(Number(input.periods), 1)
        : spec.default_periods;
    const weeks =
      input.weeks && Number.isFinite(input.weeks) && input.weeks > 0
        ? Math.floor(input.weeks)
        : Math.max(1, Math.round(periods));
    const session_minutes =
      input.session_minutes && input.session_minutes > 0 ? Math.round(input.session_minutes) : 40;
    const duration_minutes = Math.round(periods * session_minutes);
    const audience = input.audience?.trim() || spec.default_audience;
    const subjects = (input.subjects ?? []).map((s) => s.trim()).filter(Boolean);
    const gradeNum =
      input.grade && [1, 2, 3, 4, 5, 6].includes(Math.floor(Number(input.grade)))
        ? Math.floor(Number(input.grade))
        : undefined;

    return {
      title,
      course_type,
      course_type_label: spec.name_zh,
      grade: gradeNum,
      audience,
      semester: input.semester || '上',
      stage: audience,
      elastic_category: '社團活動與技藝',
      weeks,
      weekly_periods: roundTo(periods / weeks, 2),
      semester_periods: periods,
      periods,
      sessions: Math.max(1, Math.round(periods)),
      duration_hours: roundTo(duration_minutes / 60, 1),
      session_minutes,
      duration_minutes,
      time_summary: `共 ${weeks} 週・${periods} 節（每節 ${session_minutes} 分鐘，合計 ${duration_minutes} 分鐘）`,
      is_open_class: Boolean(input.is_open_class),
      uses_moe_108: false,
      statutory_elastic_range: '社團彈性期程',
      force_life_domain: false,
      subjects: subjects.length > 0 ? subjects : ['社團實作', '團隊合作'],
      gamification_theme,
      lenses,
      warnings,
      passed: true,
    };
  }

  // Branch C: Teacher Workshop (成人教師研習)
  if (course_type === 'teacher_workshop') {
    const sessions =
      input.sessions && Number.isFinite(input.sessions) && input.sessions > 0
        ? Math.floor(input.sessions)
        : spec.default_sessions;
    const duration_hours =
      input.duration_hours && Number.isFinite(input.duration_hours) && input.duration_hours > 0
        ? roundTo(Number(input.duration_hours), 1)
        : spec.default_duration_hours;
    const session_minutes = Math.round(duration_hours * 60);
    const duration_minutes = session_minutes * sessions;
    const total_hours = roundTo(duration_minutes / 60, 1);
    const audience = input.audience?.trim() || spec.default_audience;
    const subjects = (input.subjects ?? []).map((s) => s.trim()).filter(Boolean);

    return {
      title,
      course_type,
      course_type_label: spec.name_zh,
      audience,
      semester: input.semester || '研習場次',
      stage: '成人教師專業增能',
      elastic_category: '教師專業發展研習',
      weeks: sessions,
      weekly_periods: duration_hours,
      semester_periods: total_hours,
      periods: sessions,
      sessions,
      duration_hours: total_hours,
      session_minutes,
      duration_minutes,
      time_summary:
        sessions === 1
          ? `單場 ${duration_hours} 小時（${duration_minutes} 分鐘）`
          : `共 ${sessions} 場，每場 ${duration_hours} 小時（合計 ${total_hours} 小時）`,
      is_open_class: false,
      uses_moe_108: false,
      statutory_elastic_range: '教師增能工作坊',
      force_life_domain: false,
      subjects: subjects.length > 0 ? subjects : ['教學設計', '共備實作'],
      gamification_theme,
      lenses,
      warnings,
      passed: true,
    };
  }

  // Branch D: Senior Learning (樂齡課程／青銀共學)
  const sessions =
    input.sessions && Number.isFinite(input.sessions) && input.sessions > 0
      ? Math.floor(input.sessions)
      : spec.default_sessions;
  const session_minutes =
    input.session_minutes && Number.isFinite(input.session_minutes) && input.session_minutes > 0
      ? Math.round(input.session_minutes)
      : spec.default_session_minutes;
  const duration_minutes = session_minutes * sessions;
  const total_hours = roundTo(duration_minutes / 60, 1);
  const audience = input.audience?.trim() || spec.default_audience;
  const subjects = (input.subjects ?? []).map((s) => s.trim()).filter(Boolean);

  return {
    title,
    course_type,
    course_type_label: spec.name_zh,
    audience,
    semester: input.semester || '樂齡期程',
    stage: '樂齡高齡友善學習',
    elastic_category: '樂齡學習與代間共融',
    weeks: sessions,
    weekly_periods: 1,
    semester_periods: sessions,
    periods: sessions,
    sessions,
    duration_hours: total_hours,
    session_minutes,
    duration_minutes,
    time_summary:
      sessions === 1
        ? `單場 ${session_minutes} 分鐘`
        : `共 ${sessions} 場，每場 ${session_minutes} 分鐘（合計 ${duration_minutes} 分鐘）`,
    is_open_class: false,
    uses_moe_108: false,
    statutory_elastic_range: '樂齡友善節奏',
    force_life_domain: false,
    subjects: subjects.length > 0 ? subjects : ['樂齡生活', '代間互動'],
    gamification_theme,
    lenses,
    warnings,
    passed: true,
  };
}
