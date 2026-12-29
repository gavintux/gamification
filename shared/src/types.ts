export type CoreDriveId = 'CD1' | 'CD2' | 'CD3' | 'CD4' | 'CD5' | 'CD6' | 'CD7' | 'CD8';

export type HatType = 'white' | 'balanced' | 'black';
export type BrainType = 'center' | 'left' | 'right';
export type GamificationThemeId =
  | 'expedition'
  | 'mystery'
  | 'community'
  | 'maker'
  | 'contemplative'
  | 'storytelling'
  | 'coop_challenge'
  | 'salon';

export type CourseContextId =
  | 'school_based'
  | 'mandated'
  | 'club'
  | 'teacher_workshop'
  | 'senior_learning';

export interface CourseContextInspiration {
  title: string;
  grade?: number;
  periods?: number;
  sessions?: number;
  duration_hours?: number;
  session_minutes?: number;
  audience?: string;
  subjects?: string[];
  theme: GamificationThemeId;
}

export interface CourseContextSpec {
  id: CourseContextId;
  name_zh: string;
  short_zh: string;
  icon: string;
  tagline: string;
  uses_moe_108: boolean;
  enforces_table4: boolean;
  time_unit: 'periods' | 'hours' | 'minutes';
  default_audience: string;
  default_periods: number;
  default_weeks: number;
  default_sessions: number;
  default_duration_hours: number;
  default_session_minutes: number;
  octalysis_guardrails: string;
  flow_adaptation: string;
  deep_ecology_note: string;
  recommended_themes: GamificationThemeId[];
  quick_inspirations: CourseContextInspiration[];
}

export interface PedagogyLensOptions {
  flow_learning: boolean;
  deep_ecology: boolean;
}

export type FlowStageId = 'awaken' | 'focus' | 'direct_experience' | 'share_inspiration';
export type FlowTrapCode = 'OVERSTIMULATION' | 'LECTURE_FIRST' | 'NO_REFLECTION';

export interface FlowStageSpec {
  id: FlowStageId;
  order: number;
  name_zh: string;
  energy_profile: string;
  classroom_meaning: string;
  octalysis_pairing: string;
}

export interface FlowTrapSpec {
  code: FlowTrapCode;
  label: string;
  description: string;
}

export interface FlowStageAssessment {
  stage: FlowStageId;
  name_zh: string;
  status: 'green' | 'yellow' | 'red';
  energy_note: string;
  observation: string;
}

export interface FlowLearningDiagnosis {
  overall_status: 'green' | 'yellow' | 'red';
  rhythm_summary: string;
  five_principles_check: string;
  stages: FlowStageAssessment[];
  traps: Array<{
    code: FlowTrapCode;
    label: string;
    detail: string;
  }>;
}

export type DeepEcologyElementId =
  | 'local_autonomy'
  | 'decentralization'
  | 'equality'
  | 'holism'
  | 'interconnectedness'
  | 'diversity'
  | 'symbiosis';

export type DeepEcologyStance =
  | 'anthropocentric'
  | 'shallow_ecology'
  | 'transitional'
  | 'deep_ecology';

export interface DeepEcologyElementSpec {
  id: DeepEcologyElementId;
  name_zh: string;
  summary: string;
}

export interface DeepEcologyStanceSpec {
  id: DeepEcologyStance;
  level: 1 | 2 | 3 | 4;
  label: string;
  description: string;
}

export interface DeepEcologyGradeAxis {
  band: 'lower' | 'middle' | 'upper';
  grades: number[];
  title: string;
  focus: string;
  sample_themes: string[];
}

export interface DeepEcologyDiagnosis {
  stance: DeepEcologyStance;
  stance_label: string;
  stance_summary: string;
  elements_detected: DeepEcologyElementId[];
  elements_missing_suggestion: string;
  grade_axis_fit: string;
  inquiry_to_action: string;
  tension_alerts: string[];
}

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
  code:
    | 'BLACK_HAT_HEAVY'
    | 'WHITE_HAT_BORDERLINE'
    | 'CD8_HIGH'
    | 'PBL_TRAP'
    | 'EXTRINSIC_HEAVY'
    | 'SENIOR_PRESSURE'
    | 'ADULT_INFANTILIZATION';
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
  lens?: 'octalysis' | 'flow' | 'deep_ecology';
  target_drives: CoreDriveId[];
  before: string;
  after: string;
  impact_note: string;
}

export interface AnalyzeCourseResult {
  course_title: string;
  course_type?: CourseContextId;
  audience?: string;
  grade?: number;
  periods?: number;
  duration_minutes?: number;
  lenses?: PedagogyLensOptions;
  executive_summary: string;
  evaluation: OctalysisEvaluation;
  drive_analyses: DriveAnalysisItem[];
  player_journey: PlayerJourneyItem[];
  flow_diagnosis?: FlowLearningDiagnosis;
  deep_ecology_diagnosis?: DeepEcologyDiagnosis;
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
  default_lenses?: PedagogyLensOptions;
}

export interface ReferenceAttachment {
  name: string;
  mime_type: 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp';
  data_base64: string;
  size_bytes?: number;
}

export interface ReferenceSourceMeta {
  kind: 'url' | 'file' | 'text';
  label: string;
  url?: string;
}

export interface CourseParamInput {
  title: string;
  course_type?: CourseContextId;
  grade?: number;
  publisher?: string;
  audience?: string;
  periods?: number;
  weekly_periods?: number;
  weeks?: number;
  sessions?: number;
  duration_hours?: number;
  session_minutes?: number;
  is_open_class?: boolean;
  semester?: string;
  subjects?: string[];
  elastic_category?: string;
  theme?: GamificationThemeId;
  issues?: string;
  lenses?: Partial<PedagogyLensOptions>;
  school_profile?: SchoolProfilePreset;
  reference_material?: string;
  reference_urls?: string[];
  reference_attachments?: ReferenceAttachment[];
}

export interface ValidatedCourseParams {
  title: string;
  course_type: CourseContextId;
  course_type_label: string;
  grade?: number;
  publisher?: string;
  audience: string;
  semester: string;
  stage: string;
  elastic_category: string;
  weeks: number;
  weekly_periods: number;
  semester_periods: number;
  periods: number;
  sessions: number;
  duration_hours: number;
  session_minutes: number;
  duration_minutes: number;
  time_summary: string;
  is_open_class: boolean;
  uses_moe_108: boolean;
  statutory_elastic_range: string;
  force_life_domain: boolean;
  subjects: string[];
  gamification_theme: GamificationThemeSpec;
  lenses: PedagogyLensOptions;
  warnings: string[];
  passed: boolean;
}

export interface WeeklyStageItem {
  weeks_label: string;
  journey_phase: string;
  mission_title: string;
  activities: string;
  teacher_script?: string;
  classroom_tip?: string;
  flow_plain_badge?: string;
  flow_micro_rhythm?: string;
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
  plain_summary?: {
    why_kids_love_it: string;
    opening_hook_plain: string;
  };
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
  flow_blueprint?: {
    rhythm_strategy: string;
    five_principles_guardrail: string;
    stage_transitions: string;
  };
  deep_ecology_blueprint?: {
    grade_axis_stage: string;
    selected_elements: DeepEcologyElementId[];
    worldview_shift: string;
    inquiry_prompt: string;
    apron_action: string;
    simple_means_note: string;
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
  reference_sources?: ReferenceSourceMeta[];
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
