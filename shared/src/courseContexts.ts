import rubricData from './octalysis-rubric.json' with { type: 'json' };
import type {
  CourseContextId,
  CourseContextSpec,
  GamificationThemeId,
  GamificationThemeSpec,
  HealthAlert,
  OctalysisScores,
} from './types.js';

export const DEFAULT_COURSE_CONTEXT: CourseContextId = 'school_based';

export const EXTENDED_GAMIFICATION_THEMES: GamificationThemeSpec[] = [
  {
    id: 'contemplative',
    name_zh: '🌿 五感靜心／自然共感',
    tagline: '放慢步調開啟五感覺察、靜心沉浸與溫暖分享，極低時間壓迫感，適合自然療癒、美感、生命與樂齡課程',
    target_drives: ['CD1', 'CD4', 'CD5', 'CD7'],
    typical_props: ['五感觀察小卡', '在地自然素材或香草', '圓圈分享話語杖', '安靜計時沙漏'],
  },
  {
    id: 'storytelling',
    name_zh: '📖 故事劇場／繪本扮演',
    tagline: '進入故事情境扮演角色、幫主角做決定或續寫結局，零負擔點燃共鳴，適合語文、低年級與樂齡生命故事',
    target_drives: ['CD1', 'CD3', 'CD5', 'CD7'],
    typical_props: ['情境故事卡', '角色立場名牌', '結局選擇票卡', '繪本頁或老照片'],
  },
  {
    id: 'coop_challenge',
    name_zh: '🤝 全班共鬥／趣味合作挑戰',
    tagline: '用「全班一起累積合作能量破關」取代小組互相扣分競爭，節奏明快零淘汰，適合數學、英語、健體與 1 節公開觀課',
    target_drives: ['CD2', 'CD5', 'CD6', 'CD1'],
    typical_props: ['全班合作能量條', '分層挑戰任務卡', '夥伴互助求助券', '達標解鎖慶典卡'],
  },
  {
    id: 'salon',
    name_zh: '💬 對話沙龍／思辨議會',
    tagline: '採世界咖啡館、立場換位與案例會診進行深度對話，尊重專業與多元觀點，適合高年級議題思辨與成人教師研習',
    target_drives: ['CD1', 'CD3', 'CD5', 'CD4'],
    typical_props: ['議題立場卡', '世界咖啡館海報紙', '兩顆星一願望便利貼', '回校微行動承諾卡'],
  },
];

const BASE_RUBRIC_THEMES = (rubricData as unknown as { gamification_themes: GamificationThemeSpec[] })
  .gamification_themes;

export const ALL_GAMIFICATION_THEMES: GamificationThemeSpec[] = [
  ...BASE_RUBRIC_THEMES,
  ...EXTENDED_GAMIFICATION_THEMES,
];

export function getGamificationThemeSpec(id?: GamificationThemeId): GamificationThemeSpec {
  return ALL_GAMIFICATION_THEMES.find((t) => t.id === id) ?? ALL_GAMIFICATION_THEMES[0];
}

export const COURSE_CONTEXT_LIST: CourseContextSpec[] = [
  {
    id: 'school_based',
    name_zh: '校訂課程（彈性學習）',
    short_zh: '校訂課程',
    icon: '🏫',
    tagline: '跨領域專題與校本特色課程，自動查證 108 課綱原文並檢核總綱表 4 節數',
    uses_moe_108: true,
    enforces_table4: true,
    time_unit: 'periods',
    default_audience: '國小學童',
    default_periods: 20,
    default_weeks: 20,
    default_sessions: 1,
    default_duration_hours: 13.3,
    default_session_minutes: 40,
    octalysis_guardrails:
      '國小白帽正向動機為主（白帽 ≥ 55%）、CD8 維持 2–5 分低風險守護；嚴禁懲罰扣分、剝奪下課、公開零和排名或變相補習趕進度；重視低備課負擔與差異化鷹架。',
    flow_adaptation:
      '宏觀走學期玩家旅程，微觀每週次／關鍵活動落實「喚醒熱情→培養專注→直接體驗→分享啟發」，遵守先觀察體驗、再說話。',
    deep_ecology_note:
      '依國小低（感官朋友）／中（關係系統）／高（價值選擇與圍裙行動）年段縱貫軸，自然融入 1–2 項生態智慧七元素，並以 CD4 歸屬守護取代佔有。',
    recommended_themes: ['expedition', 'community', 'maker'],
    quick_inspirations: [
      { title: '憲明森呼吸・小小生態偵探', grade: 5, periods: 20, theme: 'expedition' },
      { title: '天送埤時光解謎小隊', grade: 4, periods: 20, theme: 'mystery' },
      { title: '校園大樹好朋友探險記', grade: 2, periods: 20, theme: 'expedition' },
    ],
  },
  {
    id: 'mandated',
    name_zh: '部定課程（領域單元／公開觀課）',
    short_zh: '部定課程',
    icon: '📘',
    tagline: '國、數、自、社等一般學科備課：可寫 2–6 節單元教案，或 1 節 40 分鐘公開觀課教案（直連 108 領綱）',
    uses_moe_108: true,
    enforces_table4: false,
    time_unit: 'periods',
    default_audience: '國小學童',
    default_periods: 1,
    default_weeks: 1,
    default_sessions: 1,
    default_duration_hours: 0.7,
    default_session_minutes: 40,
    octalysis_guardrails:
      '遊戲化機制必須「服務於核心學科概念理解與迷思突破」，絕不為了玩而稀釋學科學習重點；1 節公開觀課須精準掌控 40 分鐘配時、顧及扶助生參與感與觀課亮點，CD8 維持 2–5 分。',
    flow_adaptation:
      '單節 40 分鐘或短單元節奏：前段懸念／生活迷思（喚醒熱情）→ 聚焦核心規則與觀察目標（培養專注）→ 動手操作／分組探究解題（直接體驗）→ 概念歸納與互相分享（分享啟發）。',
    deep_ecology_note:
      '若啟用，將七大生態智慧元素（如全觀、關連、平等、多樣）自然織入該領域概念與生活提問，絕不生硬說教。',
    recommended_themes: ['coop_challenge', 'mystery', 'storytelling'],
    quick_inspirations: [
      { title: '分數的秘密派對（1節公開觀課）', grade: 4, periods: 1, subjects: ['數學'], theme: 'coop_challenge' },
      { title: '植物的奇妙旅程（1節公開觀課）', grade: 3, periods: 1, subjects: ['自然'], theme: 'expedition' },
      { title: '家鄉老街調查局（3節單元）', grade: 4, periods: 3, subjects: ['社會'], theme: 'mystery' },
    ],
  },
  {
    id: 'club',
    name_zh: '社團課程（才藝／童軍／混齡）',
    short_zh: '社團課程',
    icon: '🎪',
    tagline: '支援混齡編隊、技能段位樹、師徒互助與期末展演舞台，不強制綁定 108 課綱編碼',
    uses_moe_108: false,
    enforces_table4: false,
    time_unit: 'periods',
    default_audience: '國小 3–6 年級混齡社團學生',
    default_periods: 16,
    default_weeks: 16,
    default_sessions: 1,
    default_duration_hours: 10.7,
    default_session_minutes: 40,
    octalysis_guardrails:
      '善用 CD2 技能進階段位（新手→學徒→小助教）、CD5 混齡學長姐師徒互助與小隊歸屬、CD4 個人裝備／作品集與期末成果舞台；避免高壓淘汰制或只讓少數高手獨占舞台。',
    flow_adaptation:
      '每次社團課皆依「暖身默契（喚醒）→ 技巧示範與安全聚焦（專注）→ 分組實戰演練與創作（直接體驗）→ 互評肯定與收尾儀式（分享啟發）」安排。',
    deep_ecology_note:
      '若啟用，強調與場域、器材、夥伴及自然環境的尊重共生（如 LNT 無痕、珍惜素材、去中心化平等共學）。',
    recommended_themes: ['expedition', 'coop_challenge', 'maker'],
    quick_inspirations: [
      { title: '校園童軍與戶外繩結探險隊', periods: 16, audience: '國小 3–6 年級混齡社團', theme: 'expedition' },
      { title: '憲明陶笛與民俗音樂小樂團', periods: 16, audience: '國小 2–6 年級混齡社團', theme: 'maker' },
      { title: '小小創客桌遊設計社', periods: 12, audience: '國小 4–6 年級混齡社團', theme: 'maker' },
    ],
  },
  {
    id: 'teacher_workshop',
    name_zh: '教師研習（成人工作坊／共備）',
    short_zh: '教師研習',
    icon: '👩‍🏫',
    tagline: '專為成人教育者設計：拒絕幼稚化集點，重視真實教案實作共創與「明天回教室就能用」',
    uses_moe_108: false,
    enforces_table4: false,
    time_unit: 'hours',
    default_audience: '國小在職教師與跨校共備社群夥伴',
    default_periods: 3,
    default_weeks: 1,
    default_sessions: 1,
    default_duration_hours: 3,
    default_session_minutes: 180,
    octalysis_guardrails:
      '【成人學習紅線】嚴禁把老師當小學生集點貼紙、強迫尷尬團康或單向照本宣科 3 小時！重點檢核是否切中現場真實痛點（CD1）、保留足夠動手共創與帶走自己的教案原型（CD3/CD4）、創造安全尊重的同儕專業對話（CD5）；CD8 宜維持 0–3 分。',
    flow_adaptation:
      '成人工作坊心流曲線：現場教學痛點共鳴破冰（喚醒熱情）→ 精煉拆解 1 個核心框架不冗長說教（培養專注）→ 帶自己的真實教案動手實作與試玩（直接體驗）→ 畫廊漫步回饋與回校 1 件微行動承諾（分享啟發）。',
    deep_ecology_note:
      '若啟用，引導教師反思「我們如何看待土地、學生與教學關係」，從教師自身世界觀轉化走向課堂設計轉化。',
    recommended_themes: ['salon', 'maker', 'mystery'],
    quick_inspirations: [
      { title: '用八爪與心流幫舊教案微創升級', duration_hours: 3, sessions: 1, audience: '跨校國小教師共備工作坊', theme: 'maker' },
      { title: 'AI 輔助 108 校訂課程遊戲化設計實作', duration_hours: 3, sessions: 1, audience: '縣市輔導團與校內教師', theme: 'salon' },
      { title: '深層生態學與戶外體驗課程共備坊', duration_hours: 6, sessions: 1, audience: '偏鄉小校校長與教師社群', theme: 'contemplative' },
    ],
  },
  {
    id: 'senior_learning',
    name_zh: '樂齡課程（高齡學習／青銀共學）',
    short_zh: '樂齡課程',
    icon: '🌻',
    tagline: '高齡友善與青銀代間設計：零搶答壓力、重視生命故事傳承、溫暖陪伴與慢活五感體驗',
    uses_moe_108: false,
    enforces_table4: false,
    time_unit: 'minutes',
    default_audience: '55+／65+ 社區樂齡長輩（或青銀代間共學）',
    default_periods: 1,
    default_weeks: 1,
    default_sessions: 1,
    default_duration_hours: 1.5,
    default_session_minutes: 90,
    octalysis_guardrails:
      '【樂齡友善紅線】嚴禁高壓計時搶答（CD6 宜 ≤ 4 分）、嚴禁公開答錯尷尬與排名淘汰（CD8 宜維持 0–2 分）、避免細小字體與高門檻數位操作！核心放大 CD1（長輩是生命智慧與家鄉技藝傳承者，而非單向被照顧者）、CD5（溫暖陪伴、懷舊共鳴、代間互動）、CD4（可帶回家展示的紀念手作）與 CD3（慢活優雅創作）；必備防跌、坐姿替代與感官友善備忘。',
    flow_adaptation:
      '樂齡慢活心流曲線：溫暖問候與懷舊五感茶敘（喚醒熱情）→ 溫和舒緩聚焦、呼吸沉澱與清楚慢速示範（培養專注）→ 步調從容的實作、自然療癒或青銀共創（直接體驗）→ 圍坐茶話分享生命故事與彼此祝福（分享啟發）。',
    deep_ecology_note:
      '若啟用，連結長輩深厚的土地記憶、節氣農耕智慧、在地植物情感與自然療癒，讓萬物共生與世代傳承自然交會。',
    recommended_themes: ['contemplative', 'storytelling', 'maker'],
    quick_inspirations: [
      { title: '三星阿公阿嬤的植物記憶茶會', session_minutes: 90, sessions: 1, audience: '65+ 社區樂齡長輩', theme: 'contemplative' },
      { title: '青銀共創：老照片裡的家鄉故事書', session_minutes: 120, sessions: 4, audience: '樂齡長輩 × 國小高年級代間共學', theme: 'storytelling' },
      { title: '大樹下的五感自然療癒與香草手作', session_minutes: 90, sessions: 1, audience: '55+ 樂齡學習中心學員', theme: 'contemplative' },
    ],
  },
];

export const COURSE_CONTEXTS_BY_ID: Record<CourseContextId, CourseContextSpec> = Object.fromEntries(
  COURSE_CONTEXT_LIST.map((c) => [c.id, c]),
) as Record<CourseContextId, CourseContextSpec>;

export function getCourseContextSpec(id?: CourseContextId): CourseContextSpec {
  return COURSE_CONTEXTS_BY_ID[id ?? DEFAULT_COURSE_CONTEXT] ?? COURSE_CONTEXTS_BY_ID.school_based;
}

/**
 * Audience-specific additional health alerts that complement the deterministic Octalysis evaluator
 * without altering the core 0–800 / 0–100 scoring math.
 */
export function evaluateContextAlerts(
  scores: OctalysisScores,
  courseType: CourseContextId = DEFAULT_COURSE_CONTEXT,
): HealthAlert[] {
  const extra: HealthAlert[] = [];

  if (courseType === 'senior_learning') {
    if (scores.CD6 >= 6) {
      extra.push({
        level: 'warning',
        code: 'SENIOR_PRESSURE',
        message: `【樂齡友善提醒】CD6（稀缺／急迫感）為 ${scores.CD6} 分偏高：樂齡長輩不宜承受倒數計時或限時搶答壓力，建議改為溫和從容的步調與期待感（維持 1–4 分）。`,
      });
    }
    if (scores.CD8 >= 4) {
      extra.push({
        level: 'warning',
        code: 'SENIOR_PRESSURE',
        message: `【樂齡友善提醒】CD8（損失與避免）為 ${scores.CD8} 分：樂齡課程應避免任何公開答錯尷尬、扣分或淘汰機制，建議維持 0–2 分以確保心理安全與尊嚴。`,
      });
    }
  } else if (courseType === 'teacher_workshop') {
    if (scores.CD2 >= 7 && scores.CD3 <= 4) {
      extra.push({
        level: 'caution',
        code: 'ADULT_INFANTILIZATION',
        message:
          '【成人研習提醒】CD2 外在成就偏高但 CD3（創造與實作回饋）偏低：教師研習容易流於形式化點數或純聽講，建議保留至少 40% 時間讓老師帶自己的教案動手共創。',
      });
    }
    if (scores.CD8 >= 5) {
      extra.push({
        level: 'caution',
        code: 'ADULT_INFANTILIZATION',
        message: `【成人研習提醒】CD8（損失與避免）為 ${scores.CD8} 分偏高：成人專業社群宜以自主共創與同儕對話取代考核壓力（建議維持 0–3 分）。`,
      });
    }
  }

  return extra;
}
