export type CoreDriveId = 'CD1' | 'CD2' | 'CD3' | 'CD4' | 'CD5' | 'CD6' | 'CD7' | 'CD8';

export type HatType = 'white' | 'balanced' | 'black';
export type BrainType = 'center' | 'left' | 'right';
export type GamificationThemeId = 'expedition' | 'mystery' | 'community' | 'maker';

export type OctalysisScores = Record<CoreDriveId, number>;

export interface CoreDriveSpec {
  id: CoreDriveId;
  key: string;
  number: number;
  name_zh: string;
  short_zh: string;
  name_en: string;
  hat: HatType;
  brain: BrainType;
  octagon_slot: string;
  angle_deg: number;
  elementary_focus: string;
  scoring_anchors: Record<string, string>;
  classroom_techniques: string[];
  elementary_guardrails: string;
}

export interface GamificationThemeSpec {
  id: GamificationThemeId;
  name_zh: string;
  tagline: string;
  target_drives: CoreDriveId[];
  typical_props: string[];
}

export interface HealthAlert {
  level: 'warning' | 'caution' | 'info';
  code: 'BLACK_HAT_HEAVY' | 'WHITE_HAT_BORDERLINE' | 'CD8_HIGH' | 'PBL_TRAP' | 'EXTRINSIC_HEAVY';
  message: string;
}

export interface OctalysisTier {
  min_score_100: number;
  grade: string;
  label: string;
  summary: string;
}

export interface EvaluatedDrive {
  id: CoreDriveId;
  name_zh: string;
  short_zh: string;
  name_en: string;
  score: number;
  squared: number;
  hat: HatType;
  brain: BrainType;
}

export interface OctalysisEvaluation {
  brand: string;
  octalysis_score: number;
  octalysis_max: number;
  score_100: number;
  average_score: number;
  tier: OctalysisTier;
  white_hat_sum: number;
  black_hat_sum: number;
  white_hat_ratio: number;
  black_hat_ratio: number;
  intrinsic_sum: number;
  extrinsic_sum: number;
  intrinsic_ratio: number;
  extrinsic_ratio: number;
  health_badge: string;
  alerts: HealthAlert[];
  strongest: Array<{ id: CoreDriveId; name_zh: string; score: number }>;
  upgrade_priorities: Array<{
    id: CoreDriveId;
    name_zh: string;
    score: number;
    hat: HatType;
    brain: BrainType;
    suggested_techniques: string[];
  }>;
  scores: OctalysisScores;
  drives: EvaluatedDrive[];
}

export interface DriveAnalysisItem {
  id: CoreDriveId;
  score: number;
  evidence: string;
  strength: string;
  blindspot: string;
}

export interface PlayerJourneyItem {
  phase: 'discovery' | 'onboarding' | 'scaffolding' | 'endgame';
  name_zh: string;
  status: 'green' | 'yellow' | 'red';
  observation: string;
}

export interface QuickWinSuggestion {
  id: string;
  title: string;
  target_drives: CoreDriveId[];
  before: string;
  after: string;
  impact_note: string;
}

export interface AnalyzeCourseResult {
  course_title: string;
  grade?: number;
  periods?: number;
  executive_summary: string;
  evaluation: OctalysisEvaluation;
  drive_analyses: DriveAnalysisItem[];
  player_journey: PlayerJourneyItem[];
  quick_wins: QuickWinSuggestion[];
  markdown_report: string;
  analyzed_at: string;
}

export interface SchoolProfilePreset {
  id: string;
  name: string;
  school_name: string;
  school_vision: string[];
  local_resources: string;
  philosophy_note: string;
}

export interface CourseParamInput {
  title: string;
  grade: number;
  periods?: number;
  weekly_periods?: number;
  weeks?: number;
  semester?: string;
  subjects?: string[];
  elastic_category?: string;
  theme?: GamificationThemeId;
  issues?: string;
  school_profile?: SchoolProfilePreset;
}

export interface ValidatedCourseParams {
  title: string;
  grade: number;
  semester: string;
  stage: string;
  elastic_category: string;
  weeks: number;
  weekly_periods: number;
  semester_periods: number;
  periods: number;
  duration_minutes: number;
  statutory_elastic_range: string;
  force_life_domain: boolean;
  subjects: string[];
  gamification_theme: GamificationThemeSpec;
  warnings: string[];
  passed: boolean;
}

export interface WeeklyStageItem {
  weeks_label: string;
  journey_phase: string;
  mission_title: string;
  activities: string;
  drive_tags: CoreDriveId[];
  venue_resources: string;
  assessment_output: string;
}

export interface RubricRow {
  dimension: string;
  gold: string;
  silver: string;
  bronze: string;
}

export interface GeneratedCoursePlan {
  params: ValidatedCourseParams;
  school_name: string;
  school_vision: string[];
  design_rationale: string;
  student_analysis: string;
  worldview: {
    story_hook: string;
    hero_role: string;
    signature_artifact: string;
  };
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
    objectives: {
      cognitive: string;
      skills: string;
      affective: string;
    };
  };
  octalysis_blueprint: {
    white_hat_engine: string;
    ownership_social: string;
    curiosity_guardrail: string;
  };
  weekly_schedule: WeeklyStageItem[];
  grasps: {
    goal: string;
    role: string;
    audience: string;
    situation: string;
    product: string;
    standards: string;
  };
  rubrics: RubricRow[];
  minimal_props: string[];
  safety_and_resources: string;
  differentiation_note: string;
  self_check: OctalysisEvaluation;
  markdown: string;
  generated_at: string;
}

export interface UpgradeCourseResult {
  upgraded_markdown: string;
  change_summary: string[];
  before_evaluation: OctalysisEvaluation;
  after_evaluation: OctalysisEvaluation;
}
