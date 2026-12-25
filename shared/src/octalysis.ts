import rubricData from './octalysis-rubric.json' with { type: 'json' };
import type {
  CoreDriveId,
  CoreDriveSpec,
  CourseParamInput,
  EvaluatedDrive,
  GamificationThemeSpec,
  HealthAlert,
  OctalysisEvaluation,
  OctalysisScores,
  OctalysisTier,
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
  const grade = Math.floor(Number(input.grade));
  if (![1, 2, 3, 4, 5, 6].includes(grade)) {
    throw new Error('年級必須為 1 至 6 的整數。');
  }
  const title = (input.title || '').trim();
  if (!title) {
    throw new Error('請輸入課程名稱。');
  }

  const stageRule = OCTALYSIS_RUBRIC.grade_stage_rules[String(grade)];
  const weeks = input.weeks && input.weeks > 0 ? Math.floor(input.weeks) : stageRule.default_weeks;
  const minutesPerPeriod = stageRule.minutes_per_period;

  let weekly_periods: number;
  let total_periods: number;

  if (input.weekly_periods !== undefined && input.weekly_periods !== null && Number.isFinite(input.weekly_periods)) {
    weekly_periods = roundTo(Number(input.weekly_periods), 2);
    total_periods = roundTo(weekly_periods * weeks, 1);
  } else if (input.periods !== undefined && input.periods !== null && Number.isFinite(input.periods)) {
    total_periods = roundTo(Number(input.periods), 1);
    weekly_periods = roundTo(total_periods / weeks, 2);
  } else {
    throw new Error('請提供學期總節數或每週節數。');
  }

  const duration_minutes = Math.round(total_periods * minutesPerPeriod);
  const warnings: string[] = [];

  if (weekly_periods > stageRule.elastic_max) {
    warnings.push(
      `每週 ${weekly_periods} 節已超過 ${grade} 年級（${stageRule.stage}）108 總綱表 4 彈性學習法定上限（${stageRule.elastic_min}–${stageRule.elastic_max} 節/週），建議拆分為跨學期或調整節數。`,
    );
  } else if (weekly_periods <= 0) {
    warnings.push('節數必須大於 0。');
  }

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
      : stageRule.force_life_domain
        ? ['生活', '國語']
        : ['自然', '社會', '國語'];

  const themeId = input.theme || 'expedition';
  const gamification_theme =
    OCTALYSIS_RUBRIC.gamification_themes.find((t) => t.id === themeId) ??
    OCTALYSIS_RUBRIC.gamification_themes[0];

  const passed = !warnings.some((w) => w.includes('超過') || w.includes('必須大於 0'));

  return {
    title,
    grade,
    semester: input.semester || '上',
    stage: stageRule.stage,
    elastic_category: input.elastic_category || '統整性主題/專題/議題探究',
    weeks,
    weekly_periods,
    semester_periods: total_periods,
    periods: total_periods,
    duration_minutes,
    statutory_elastic_range: `${stageRule.elastic_min}–${stageRule.elastic_max} 節/週`,
    force_life_domain: stageRule.force_life_domain,
    subjects: finalSubjects,
    gamification_theme,
    warnings,
    passed,
  };
}
