import type {
  DeepEcologyDiagnosis,
  DeepEcologyElementId,
  DeepEcologyElementSpec,
  DeepEcologyGradeAxis,
  DeepEcologyStance,
  DeepEcologyStanceSpec,
  FlowLearningDiagnosis,
  FlowStageAssessment,
  FlowStageId,
  FlowStageSpec,
  FlowTrapCode,
  FlowTrapSpec,
  PedagogyLensOptions,
} from './types.js';

export const DEFAULT_PEDAGOGY_LENSES: PedagogyLensOptions = {
  flow_learning: true,
  deep_ecology: false,
};

export const FLOW_STAGE_ORDER: FlowStageId[] = [
  'awaken',
  'focus',
  'direct_experience',
  'share_inspiration',
];

export const FLOW_LEARNING_SPEC: {
  name_zh: string;
  name_en: string;
  five_principles: string[];
  stages: FlowStageSpec[];
  traps: FlowTrapSpec[];
} = {
  name_zh: '心流學習法（Flow Learning）',
  name_en: 'Joseph Cornell Flow Learning',
  five_principles: [
    '少教導、多分享（老師當引路人與共學者，而非單向灌輸）',
    '開啟五感、多感受（眼、耳、鼻、觸、心靈同步投入）',
    '集中注意力（在熱情與體驗之間建立收斂專注的橋梁）',
    '先觀察體驗、再說話（先讓孩子接觸現場，再進行概念歸納）',
    '創造歡樂氣氛（溫暖安全、自然投入，而非焦慮競爭）',
  ],
  stages: [
    {
      id: 'awaken',
      order: 1,
      name_zh: '喚醒熱情',
      energy_profile: '開啟與暖身（興致湧現，非吵鬧亢奮）',
      classroom_meaning:
        '透過具指導性與體驗性的破冰或懸念小活動，喚起好奇與覺察，建立師生與主題的溫暖連結。',
      octalysis_pairing: '適合搭配 CD7（好奇懸念）、CD5（溫暖破冰）、CD1（情境邀請）',
    },
    {
      id: 'focus',
      order: 2,
      name_zh: '培養專注',
      energy_profile: '收斂與降噪（安定散亂思緒，打開感官天線）',
      classroom_meaning:
        '在進入深層體驗前，透過聚焦感官或清晰小任務收斂浮躁能量，讓學生真正開始留意現場訊息。',
      octalysis_pairing: '宜主動降噪、避免 CD6 高壓倒數；適合輕度 CD2／CD3 聚焦任務',
    },
    {
      id: 'direct_experience',
      order: 3,
      name_zh: '直接體驗',
      energy_profile: '安靜與沉浸（與自然或學習對象產生直觀深層連結）',
      classroom_meaning:
        '安排安靜、留白且深具意義的實境體驗或沉浸實作，讓外在分數機制暫時退場，由直觀感受當主角。',
      octalysis_pairing: '讓外在集點退場，轉由內在投入（五感直觀、完形體驗）主導',
    },
    {
      id: 'share_inspiration',
      order: 4,
      name_zh: '分享啟發',
      energy_profile: '溫潤收束（反思傾聽、鞏固經驗與昇華意義）',
      classroom_meaning:
        '透過圓圈分享、彼此傾聽與反思提問，釐清並深化個人體悟，帶出教室形成完整收束與生活行動。',
      octalysis_pairing: '適合搭配 CD5（同理傾聽）、CD1（意義昇華與行動承諾）',
    },
  ],
  traps: [
    {
      code: 'OVERSTIMULATION',
      label: '亢奮過頭陷阱',
      description: '整節課停留在高張力闖關、搶答或倒數刺激，缺少「培養專注」的收斂與安靜「直接體驗」。',
    },
    {
      code: 'LECTURE_FIRST',
      label: '先說教後體驗陷阱',
      description: '違反「先觀察體驗、再說話」原則，開頭單向講解知識或規範過久，消耗孩子好奇心。',
    },
    {
      code: 'NO_REFLECTION',
      label: '玩完就散陷阱',
      description: '活動結束即匆忙下課或只剩收學習單，缺少第 4 階段反思分享與意義收束，難以內化。',
    },
  ],
};

export const DEEP_ECOLOGY_ELEMENTS: DeepEcologyElementSpec[] = [
  {
    id: 'local_autonomy',
    name_zh: '在地自主',
    summary: '扎根家鄉山、田、水、校園與社區真實脈絡，培養由下而上的在地觀察與自主行動。',
  },
  {
    id: 'decentralization',
    name_zh: '去中心化',
    summary: '打破「人類獨尊」與「教師單向權威」，讓孩子與自然萬物建立平等對話空間。',
  },
  {
    id: 'equality',
    name_zh: '平等（內在價值）',
    summary: '肯定萬物生而平等、本身即具內在價值，而非因為「對人類有用或好看」才值得尊重。',
  },
  {
    id: 'holism',
    name_zh: '全觀（完形整體）',
    summary: '打破主客二分，看見人與自然互為依存的完形整體，建立「你—我夥伴」而非「主—客對象」關係。',
  },
  {
    id: 'interconnectedness',
    name_zh: '關連（生命網絡）',
    summary: '理解生態與社會皆是環環相扣的關係網，看見一個小選擇如何牽動整個系統。',
  },
  {
    id: 'diversity',
    name_zh: '多樣（豐富韌性）',
    summary: '讚賞物種、文化與觀點的多樣性，體認豐富性本身即是系統韌性與價值所在。',
  },
  {
    id: 'symbiosis',
    name_zh: '共生（共好共存）',
    summary: '實踐「活著，也讓它者活著」，在尊重彼此界線與需求的基礎上尋求和諧共處。',
  },
];

export const DEEP_ECOLOGY_STANCES: DeepEcologyStanceSpec[] = [
  {
    id: 'anthropocentric',
    level: 1,
    label: '人類中心（工具視角）',
    description: '將自然或對象視為被利用、被征服、被採集的背景資源或知識標本。',
  },
  {
    id: 'shallow_ecology',
    level: 2,
    label: '淺層生態（技術／口號環保）',
    description: '停留在垃圾分類、省水減碳或表層環保口號，背後仍以人類便利與效用為出發點。',
  },
  {
    id: 'transitional',
    level: 3,
    label: '過渡轉向（初具關係連結）',
    description: '開始引導同理觀察、系統關聯或無痕實踐，尚未深化為內在價值反思或長期日常選擇。',
  },
  {
    id: 'deep_ecology',
    level: 4,
    label: '深層生態（完形共融・生態自我）',
    description: '以生態中心與內在價值為底層，引導「質疑追問 → 邏輯推演 → 圍裙圖生活實踐」，培育有教養的地球成員。',
  },
];

export const DEEP_ECOLOGY_GRADE_AXES: DeepEcologyGradeAxis[] = [
  {
    band: 'lower',
    grades: [1, 2],
    title: '低年級：感官連結與情感建立',
    focus: '透過五感接觸與故事陪伴，讓孩子覺得山、樹、鳥、水與周遭生命是「活著的好朋友」，而非背景裝飾。',
    sample_themes: ['我和學校的一草一木', '我的山水好朋友', '大樹鄰居的秘密'],
  },
  {
    band: 'middle',
    grades: [3, 4],
    title: '中年級：關係與系統網絡',
    focus: '從單一對象走向關係網絡，理解「一種行為會牽動整個系統」，體會物種與環境的相互依存。',
    sample_themes: ['一滴水的旅行', '田間的生命網', '換個高度看大樹與樹冠鄰居'],
  },
  {
    band: 'upper',
    grades: [5, 6],
    title: '高年級：價值、選擇與圍裙行動',
    focus: '從「知道」走向「價值選擇與日常實踐」，運用質疑追問與圍裙圖邏輯，設計不傷害生命網的具體生活行動。',
    sample_themes: ['如果山林／家鄉生病了', '深層生態與我的日常選擇', '校園微棲地公民提案'],
  },
];

export const DEEP_ECOLOGY_OCTALYSIS_GUARDRAILS: string[] = [
  '【CD4 歸屬而非佔有】在深層生態視角下，CD4 應轉譯為「歸屬感與守護責任（Stewardship）」（如認養觀察大樹、維護專屬自然筆記、照顧校園微棲地），嚴禁把動植物或自然物當成採集戰利品或抽獎籌碼。',
  '【CD1 平等共好而非人類救世主】CD1 使命感不採「人類高高在上拯救弱小自然」的英雄敘事，而是覺察「自己也是生命網的一員」，成為謙卑、有教養的地球成員。',
  '【簡單方法、富裕目的（Simple in Means, Rich in Ends）】呼應奈斯生態智慧 T 與低備課原則，減少一次性塑膠與過度裝飾耗材，追求體驗深度與生命品質，而非物質獎勵堆砌。',
];

const VALID_ELEMENT_IDS = new Set<DeepEcologyElementId>(DEEP_ECOLOGY_ELEMENTS.map((e) => e.id));
const VALID_STANCE_IDS = new Set<DeepEcologyStance>(DEEP_ECOLOGY_STANCES.map((s) => s.id));
const VALID_TRAP_CODES = new Set<FlowTrapCode>(FLOW_LEARNING_SPEC.traps.map((t) => t.code));

export function getDeepEcologyGradeAxis(grade?: number): DeepEcologyGradeAxis {
  if (grade && grade <= 2) return DEEP_ECOLOGY_GRADE_AXES[0];
  if (grade && grade <= 4) return DEEP_ECOLOGY_GRADE_AXES[1];
  return DEEP_ECOLOGY_GRADE_AXES[2];
}

export function getDeepEcologyElementMeta(id: DeepEcologyElementId): DeepEcologyElementSpec {
  return DEEP_ECOLOGY_ELEMENTS.find((e) => e.id === id) ?? DEEP_ECOLOGY_ELEMENTS[0];
}

export function getDeepEcologyStanceMeta(stance: DeepEcologyStance): DeepEcologyStanceSpec {
  return DEEP_ECOLOGY_STANCES.find((s) => s.id === stance) ?? DEEP_ECOLOGY_STANCES[1];
}

function normalizeStatus(raw: unknown): 'green' | 'yellow' | 'red' {
  if (raw === 'green' || raw === 'yellow' || raw === 'red') return raw;
  return 'yellow';
}

export function normalizeFlowDiagnosis(raw: unknown): FlowLearningDiagnosis | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const rawStages = Array.isArray(obj.stages) ? obj.stages : [];

  const stages: FlowStageAssessment[] = FLOW_LEARNING_SPEC.stages.map((spec) => {
    const found = rawStages.find(
      (item) => item && typeof item === 'object' && (item as Record<string, unknown>).stage === spec.id,
    ) as Record<string, unknown> | undefined;
    return {
      stage: spec.id,
      name_zh: spec.name_zh,
      status: normalizeStatus(found?.status),
      energy_note:
        typeof found?.energy_note === 'string' && found.energy_note.trim()
          ? found.energy_note.trim()
          : spec.energy_profile,
      observation:
        typeof found?.observation === 'string' && found.observation.trim()
          ? found.observation.trim()
          : '原課程此階段設計尚未明確呈現。',
    };
  });

  const rawTraps = Array.isArray(obj.traps) ? obj.traps : [];
  const traps: FlowLearningDiagnosis['traps'] = [];
  for (const t of rawTraps) {
    if (!t || typeof t !== 'object') continue;
    const rec = t as Record<string, unknown>;
    const code = rec.code as FlowTrapCode;
    if (!VALID_TRAP_CODES.has(code)) continue;
    const spec = FLOW_LEARNING_SPEC.traps.find((x) => x.code === code)!;
    traps.push({
      code,
      label: typeof rec.label === 'string' && rec.label.trim() ? rec.label.trim() : spec.label,
      detail: typeof rec.detail === 'string' && rec.detail.trim() ? rec.detail.trim() : spec.description,
    });
  }

  const redCount = stages.filter((s) => s.status === 'red').length;
  const greenCount = stages.filter((s) => s.status === 'green').length;
  const inferredOverall: 'green' | 'yellow' | 'red' =
    redCount >= 2 || traps.length >= 2 ? 'red' : greenCount >= 3 && traps.length === 0 ? 'green' : 'yellow';

  return {
    overall_status:
      obj.overall_status === 'green' || obj.overall_status === 'yellow' || obj.overall_status === 'red'
        ? obj.overall_status
        : inferredOverall,
    rhythm_summary:
      typeof obj.rhythm_summary === 'string' && obj.rhythm_summary.trim()
        ? obj.rhythm_summary.trim()
        : '已依心流學習法四階段檢視本課程之動靜能量曲線。',
    five_principles_check:
      typeof obj.five_principles_check === 'string' && obj.five_principles_check.trim()
        ? obj.five_principles_check.trim()
        : '建議持續落實「先觀察體驗、再說話」與開啟五感原則。',
    stages,
    traps,
  };
}

export function normalizeDeepEcologyElements(raw: unknown): DeepEcologyElementId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<DeepEcologyElementId>();
  const result: DeepEcologyElementId[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && VALID_ELEMENT_IDS.has(item as DeepEcologyElementId)) {
      const id = item as DeepEcologyElementId;
      if (!seen.has(id)) {
        seen.add(id);
        result.push(id);
      }
    }
  }
  return result;
}

export function normalizeDeepEcologyDiagnosis(
  raw: unknown,
  grade?: number,
): DeepEcologyDiagnosis | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const stance: DeepEcologyStance = VALID_STANCE_IDS.has(obj.stance as DeepEcologyStance)
    ? (obj.stance as DeepEcologyStance)
    : 'shallow_ecology';
  const stanceMeta = getDeepEcologyStanceMeta(stance);
  const elements_detected = normalizeDeepEcologyElements(obj.elements_detected);
  const tension_alerts = Array.isArray(obj.tension_alerts)
    ? obj.tension_alerts.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];

  return {
    stance,
    stance_label:
      typeof obj.stance_label === 'string' && obj.stance_label.trim()
        ? obj.stance_label.trim()
        : stanceMeta.label,
    stance_summary:
      typeof obj.stance_summary === 'string' && obj.stance_summary.trim()
        ? obj.stance_summary.trim()
        : stanceMeta.description,
    elements_detected,
    elements_missing_suggestion:
      typeof obj.elements_missing_suggestion === 'string' && obj.elements_missing_suggestion.trim()
        ? obj.elements_missing_suggestion.trim()
        : '建議於課程情境中自然融入 1–2 項生態智慧元素（如平等、關連或共生）。',
    grade_axis_fit:
      typeof obj.grade_axis_fit === 'string' && obj.grade_axis_fit.trim()
        ? obj.grade_axis_fit.trim()
        : `對應參考軸線：${getDeepEcologyGradeAxis(grade).title}`,
    inquiry_to_action:
      typeof obj.inquiry_to_action === 'string' && obj.inquiry_to_action.trim()
        ? obj.inquiry_to_action.trim()
        : '可於體驗後加入「質疑追問」引導孩子思考與日常生活的連結。',
    tension_alerts,
  };
}
