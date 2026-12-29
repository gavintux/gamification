import {
  DEEP_ECOLOGY_ELEMENTS,
  DEEP_ECOLOGY_OCTALYSIS_GUARDRAILS,
  DEEP_ECOLOGY_STANCES,
  DEFAULT_COURSE_CONTEXT,
  DEFAULT_PEDAGOGY_LENSES,
  FLOW_LEARNING_SPEC,
  OCTALYSIS_RUBRIC,
  getCourseContextSpec,
  getDeepEcologyGradeAxis,
  type CourseContextId,
  type PedagogyLensOptions,
  type SchoolProfilePreset,
  type ValidatedCourseParams,
} from '@octalysis/shared';
import type { CurriculumLookupBundle } from './curriculumLookup.js';

const RUBRIC_BRIEF = OCTALYSIS_RUBRIC.core_drives
  .map(
    (d) =>
      `- ${d.id} ${d.name_zh}（${d.hat === 'white' ? '白帽' : d.hat === 'black' ? '黑帽' : '平衡'}／${d.brain}）：${d.elementary_focus}\n  錨點：${Object.entries(
        d.scoring_anchors,
      )
        .map(([k, v]) => `[${k}] ${v}`)
        .join('；')}\n  基準紅線：${d.elementary_guardrails}`,
  )
  .join('\n');

const FLOW_BRIEF = [
  `【心流學習法（Flow Learning）檢核與設計規準】`,
  `五大帶領原則：${FLOW_LEARNING_SPEC.five_principles.join('；')}`,
  `四階段動靜能量曲線：`,
  ...FLOW_LEARNING_SPEC.stages.map(
    (s) =>
      `- ${s.order}. ${s.id}（${s.name_zh}）｜${s.energy_profile}：${s.classroom_meaning}（與八爪搭配：${s.octalysis_pairing}）`,
  ),
  `三大常見地雷：`,
  ...FLOW_LEARNING_SPEC.traps.map((t) => `- ${t.code}（${t.label}）：${t.description}`),
].join('\n');

const DEEP_ECOLOGY_ELEMENTS_BRIEF = DEEP_ECOLOGY_ELEMENTS.map(
  (e) => `- ${e.id}（${e.name_zh}）：${e.summary}`,
).join('\n');

const DEEP_ECOLOGY_STANCES_BRIEF = DEEP_ECOLOGY_STANCES.map(
  (s) => `- ${s.id}（L${s.level} ${s.label}）：${s.description}`,
).join('\n');

const DEEP_ECOLOGY_GUARDRAILS_BRIEF = DEEP_ECOLOGY_OCTALYSIS_GUARDRAILS.map((g) => `- ${g}`).join('\n');

export function buildAnalyzePrompt(input: {
  courseText: string;
  courseTitle?: string;
  courseType?: CourseContextId;
  audience?: string;
  grade?: number;
  periods?: number;
  durationMinutes?: number;
  lenses?: Partial<PedagogyLensOptions>;
}): { systemInstruction: string; userPrompt: string } {
  const courseType: CourseContextId = input.courseType ?? DEFAULT_COURSE_CONTEXT;
  const ctx = getCourseContextSpec(courseType);
  const lenses: PedagogyLensOptions = {
    flow_learning: input.lenses?.flow_learning ?? DEFAULT_PEDAGOGY_LENSES.flow_learning,
    deep_ecology: input.lenses?.deep_ecology ?? DEFAULT_PEDAGOGY_LENSES.deep_ecology,
  };

  const extraRubricSections: string[] = [];
  const extraJsonFields: string[] = [];

  if (lenses.flow_learning) {
    extraRubricSections.push(`
${FLOW_BRIEF}
本情境（${ctx.name_zh}）心流節奏轉譯：${ctx.flow_adaptation}
心流診斷核心要求：
- 嚴格分辨「喚醒熱情」與「吵鬧亢奮」，檢核課程是否在熱身後安排「培養專注（降噪收斂）」與「直接體驗（安靜沉浸／真實操作）」，以及結尾是否有「分享啟發（反思收束）」。
- 確實檢核是否違反「先觀察體驗、再說話」原則；若確實踩到三大地雷之一，才填入 traps（沒踩到就回傳空陣列 []）。`);

    extraJsonFields.push(`  "flow_diagnosis": {
    "overall_status": "green|yellow|red",
    "rhythm_summary": "2 句精準總評課程的動靜能量曲線（有無過度亢奮、純講述或頭重腳輕）",
    "five_principles_check": "檢核『先觀察體驗再說話、開啟五感、少教導多分享』等五大原則的具體落實或盲點",
    "stages": [
      { "stage": "awaken", "name_zh": "喚醒熱情", "status": "green|yellow|red", "energy_note": "該段能量狀態短語", "observation": "引用原課程具體觀察" },
      { "stage": "focus", "name_zh": "培養專注", "status": "green|yellow|red", "energy_note": "...", "observation": "..." },
      { "stage": "direct_experience", "name_zh": "直接體驗", "status": "green|yellow|red", "energy_note": "...", "observation": "..." },
      { "stage": "share_inspiration", "name_zh": "分享啟發", "status": "green|yellow|red", "energy_note": "...", "observation": "..." }
    ],
    "traps": [
      { "code": "OVERSTIMULATION|LECTURE_FIRST|NO_REFLECTION", "label": "地雷名稱", "detail": "原課程哪一段出現此現象與微調方向" }
    ]
  }`);
  }

  if (lenses.deep_ecology) {
    const gradeAxisText = ctx.uses_moe_108
      ? `${input.grade ? `本課程為國小 ${input.grade} 年級，` : ''}對應參考軸線為「${getDeepEcologyGradeAxis(input.grade).title}」：${getDeepEcologyGradeAxis(input.grade).focus}`
      : `本情境為「${ctx.name_zh}」：${ctx.deep_ecology_note}`;

    extraRubricSections.push(`
【深層生態學（Deep Ecology）價值透鏡檢核規準】
立場光譜（從淺到深）：
${DEEP_ECOLOGY_STANCES_BRIEF}

生態智慧七元素（任何課程建議至少自然融入 1–2 項）：
${DEEP_ECOLOGY_ELEMENTS_BRIEF}

受眾／年段脈絡適配：
- ${gradeAxisText}

遊戲化 × 深層生態張力校準紅線：
${DEEP_ECOLOGY_GUARDRAILS_BRIEF}

深層生態診斷核心要求：
- 若原課程非自然生態領域（如數學、語文、社會、教師研習、樂齡藝術），請將七元素轉譯為廣義的「系統觀、去中心化平等對話與在地共好素養」來溫和客觀評估，切勿生硬扣帽子。
- 若原課程出現把自然物當採集戰利品、人類高高在上拯救自然、或過度使用一次性耗材／獎品等張力，請具體列入 tension_alerts（若無則回傳空陣列 []）。`);

    extraJsonFields.push(`  "deep_ecology_diagnosis": {
    "stance": "anthropocentric|shallow_ecology|transitional|deep_ecology",
    "stance_label": "對應立場中文名稱",
    "stance_summary": "2 句說明此課程如何看待人、自然／對象與生命網絡（主客二分 vs. 完形夥伴關係）",
    "elements_detected": ["僅填原課程確有證據之元素 id，如 equality, interconnectedness"],
    "elements_missing_suggestion": "建議最自然可補入哪 1–2 項生態智慧元素及切入點",
    "grade_axis_fit": "評估本課程與受眾脈絡（或國小年段縱貫軸）的適配度",
    "inquiry_to_action": "檢核是否包含『質疑追問 → 邏輯推演 → 圍裙圖生活實踐』的轉化路徑",
    "tension_alerts": ["若有 CD4 佔有自然物、人類救世主心態或過度耗材張力則列出，無則為空陣列"]
  }`);
  }

  const activeLensNote = [
    'Octalysis 八爪動機',
    lenses.flow_learning ? '心流學習法四階段節奏' : '',
    lenses.deep_ecology ? '深層生態學價值底層' : '',
  ]
    .filter(Boolean)
    .join(' × ');

  const cd8Rule =
    courseType === 'senior_learning'
      ? '樂齡課程 CD8 宜維持 0–2 分、CD6 宜 ≤ 4 分；無計時壓力與無懲罰是重大優點而非缺點。'
      : courseType === 'teacher_workshop'
        ? '教師研習 CD8 宜維持 0–3 分；無考核威脅與無幼稚化貼紙是優點而非缺點。'
        : '國小課堂 CD8 維持 2–5 分最健康；若無懲罰設計給 2–4 分是優點而非缺點。';

  const systemInstruction = `你是「${OCTALYSIS_RUBRIC.brand}」的資深課程設計與遊戲化顧問，專精【${ctx.name_zh}】以及【${activeLensNote}】，秉持「${OCTALYSIS_RUBRIC.philosophy}」理念：先連結關係再學習、優勢視角、拒絕罐頭空話與零和排名、重視現場低負擔與可落地性。

【本次診斷課程情境與受眾紅線：${ctx.name_zh}】
- 受眾定位：${input.audience?.trim() || ctx.default_audience}
- 情境動機護欄：${ctx.octalysis_guardrails}

請嚴格依照以下【教育版 Octalysis 八爪評分規準】並結合上述【情境動機護欄】客觀分析課程（絕不盲目給高分，也絕不空泛評語）：
${RUBRIC_BRIEF}
${extraRubricSections.join('\n')}

核心規則：
1. 每一爪（CD1–CD8）評定 0–10 分（整數或 0.5），且必須在 evidence 欄位**引用原課程具體段落或設計事實**作為給分依據。
2. ${cd8Rule}
3. Top 3 Quick Wins 必須貼合【${ctx.name_zh}】受眾特質（例如絕不對教師研習或樂齡長輩提出幼稚化集點或搶答倒數），且為「最小改動、最大升級、低負擔好落地」的 Before → After 對照方案；請為每筆建議標註 "lens": "octalysis" | "flow" | "deep_ecology"（${
    lenses.flow_learning || lenses.deep_ecology
      ? '若心流節奏或深層生態有明顯可微調破口，請讓其中 1–2 筆 Quick Wins 直接切入該透鏡的微創升級！'
      : '皆標註為 "octalysis"'
  }）。
4. 全程使用台灣繁體中文，語氣溫暖真誠、犀利務實，像一位懂現場的校長／資深講師夥伴。

你必須只回傳一個合法 JSON 物件，結構如下：
{
  "course_title": "課程名稱",
  "executive_summary": "2–3 句精煉總評，點出最大亮點與最關鍵升級破口",
  "scores": { "CD1": 0, "CD2": 0, "CD3": 0, "CD4": 0, "CD5": 0, "CD6": 0, "CD7": 0, "CD8": 0 },
  "drive_analyses": [
    {
      "id": "CD1",
      "score": 0,
      "evidence": "引用原課程的具體設計事實或缺漏",
      "strength": "本爪的亮點（若無則誠實寫尚無明顯設計）",
      "blindspot": "失分原因或可再精進之處"
    }
  ],
  "player_journey": [
    { "phase": "discovery", "name_zh": "探索階段（Discovery）", "status": "green|yellow|red", "observation": "..." },
    { "phase": "onboarding", "name_zh": "入門階段（Onboarding）", "status": "green|yellow|red", "observation": "..." },
    { "phase": "scaffolding", "name_zh": "養成階段（Scaffolding）", "status": "green|yellow|red", "observation": "..." },
    { "phase": "endgame", "name_zh": "終局階段（Endgame）", "status": "green|yellow|red", "observation": "..." }
  ],
${extraJsonFields.length > 0 ? `${extraJsonFields.join(',\n')},\n` : ''}  "quick_wins": [
    {
      "id": "win-1",
      "title": "簡短有力的升級標題",
      "lens": "octalysis",
      "target_drives": ["CD3", "CD7"],
      "before": "原課程目前怎麼做",
      "after": "具體微調做法（講師／老師下次就能上手）",
      "impact_note": "預期提升哪幾隻爪子／心流節奏／生態視角，與低負擔落地提醒"
    }
  ]
}`;

  const metaLine = [
    `課程類型：${ctx.name_zh}`,
    input.courseTitle ? `課程名稱：${input.courseTitle}` : '',
    input.audience ? `對象：${input.audience}` : '',
    input.grade ? `年級：國小 ${input.grade} 年級` : '',
    input.periods ? `節數：${input.periods} 節` : '',
    input.durationMinutes ? `時長：${input.durationMinutes} 分鐘` : '',
    `啟用檢核透鏡：${activeLensNote}`,
  ]
    .filter(Boolean)
    .join('｜');

  const userPrompt = `【基本資訊】${metaLine}\n\n【待診斷課程內容】\n${input.courseText}`;
  return { systemInstruction, userPrompt };
}

export function buildGenerateCoursePrompt(input: {
  params: ValidatedCourseParams;
  curriculum: CurriculumLookupBundle | null;
  schoolProfile: SchoolProfilePreset;
  referenceMaterial?: string;
  referenceUrls?: string[];
  referenceAttachmentNames?: string[];
}): { systemInstruction: string; userPrompt: string } {
  const { params, curriculum, schoolProfile, referenceMaterial, referenceUrls, referenceAttachmentNames } = input;
  const { lenses, course_type } = params;
  const ctx = getCourseContextSpec(course_type);

  const curriculumText =
    curriculum && params.uses_moe_108
      ? [
          `【總綱核心素養（可選 2–3 條）】`,
          ...curriculum.general_core.map((i) => `- ${i.code} ${i.text}`),
          '',
          ...curriculum.subjects.flatMap((s) => [
            `【領域／科目：${s.subject}（請精選本課程實際有教有評量的 2–4 條）】`,
            `  核心素養：`,
            ...s.core_competencies.map((i) => `    - ${i.code} ${i.text}`),
            `  學習表現：`,
            ...s.learning_performance.map((i) => `    - ${i.code} ${i.text}`),
            `  學習內容：`,
            ...s.learning_content.map((i) => `    - ${i.code} ${i.text}`),
            '',
          ]),
          `【19 項議題融入（可選 1–3 條）】`,
          ...curriculum.issues.map((i) => `- ${i.code}（${i.issue || '議題'}）${i.text}`),
        ].join('\n')
      : '';

  const pedagogyInstructions: string[] = [];
  const extraBlueprintJson: string[] = [];

  if (lenses.flow_learning) {
    pedagogyInstructions.push(`
【心流學習法（Flow Learning）微節奏設計規範】
${FLOW_BRIEF}
本情境轉譯：${ctx.flow_adaptation}
落實要求：
- 每個階段／單節時段務必兼顧「喚醒熱情 → 培養專注 → 直接體驗 → 分享啟發」的動靜能量轉換。
- 嚴格遵守「先觀察體驗、再說話」與「開啟五感」，在進入直接體驗前主動降噪（避免高壓 CD6 倒數打斷專注），體驗時讓外在集點退場、留出沉浸空間，結尾以分享啟發收束。
- 請在 weekly_schedule 每一列填寫 flow_micro_rhythm（寫出該段落對應的心流步驟與能量轉換）。`);

    extraBlueprintJson.push(`  "flow_blueprint": {
    "rhythm_strategy": "說明整套課程如何透過動靜切換避免『高亢過頭』『純講述』與『玩完就散』",
    "five_principles_guardrail": "具體說明如何落實『先觀察體驗再說話、開啟五感、少教導多分享』",
    "stage_transitions": "說明從喚醒熱情收斂到培養專注、進入直接體驗與分享啟發的轉場巧思"
  }`);
  }

  if (lenses.deep_ecology) {
    const gradeAxis = params.uses_moe_108
      ? getDeepEcologyGradeAxis(params.grade)
      : null;
    const axisLabel = gradeAxis ? gradeAxis.title : `${ctx.short_zh}・深層生態實踐軸`;
    const axisDesc = gradeAxis
      ? `${gradeAxis.title}——${gradeAxis.focus}`
      : ctx.deep_ecology_note;

    pedagogyInstructions.push(`
【深層生態學（Deep Ecology）價值底層設計規範】
1. 本課程深層生態脈絡：**${axisDesc}**
2. 生態智慧七元素（請務必精選最貼合本主題的 **1–2 項** 自然織入課程，絕不堆砌口號）：
${DEEP_ECOLOGY_ELEMENTS_BRIEF}
3. 智慧生成與圍裙圖行動：在 UbD 核心問題中埋入「質疑追問」，在探究與終局實踐中引導「邏輯推演 → 日常生活具體選擇與共好行動（圍裙圖第三、四級）」。
4. 遊戲化 × 深層生態張力校準（必守紅線）：
${DEEP_ECOLOGY_GUARDRAILS_BRIEF}
5. 若主題非純自然領域（如數學、文史、教師研習、樂齡藝文），請將深層生態七元素自然轉化為「系統全觀、去中心化平等尊重、在地自主與共生關係」，切忌生硬說教。`);

    extraBlueprintJson.push(`  "deep_ecology_blueprint": {
    "grade_axis_stage": "${axisLabel}",
    "selected_elements": ["從七元素 id 挑選 1–2 項，例如 equality, interconnectedness"],
    "worldview_shift": "說明課程如何從人類中心／工具視角，溫柔轉向『你—我夥伴』或系統共生的完形關係",
    "inquiry_prompt": "1–2 句具穿透力的『質疑追問』提問，引導參與者反思人與萬物／系統的關係",
    "apron_action": "呼應圍裙圖邏輯：參與者從體驗感動延伸到生活、教室或社區的具體共好行動",
    "simple_means_note": "說明如何落實奈斯『簡單方法、富裕目的』，減少一次性耗材並重視生命品質"
  }`);
  }

  // Context-specific core design rules and schedule shape
  let modeRules = '';
  let scheduleGuide = '';
  let curriculumRules = '';
  let worldviewGuide = '';
  let safetyGuide = '社區資源協力與戶外／活動安全備忘';
  let diffGuide = '基礎扶助、一般與延伸挑戰的三層鷹架提醒';

  if (course_type === 'school_based') {
    curriculumRules = `1. 你在 curriculum 欄位填入的所有核心素養、學習表現、學習內容與議題編碼，**必須嚴格逐字取自下方【已查證 108 課綱條目】**，嚴禁杜撰任何未出現在清單中的編碼！
2. 每個跨領域只挑本課程確實有教、有評量到的 2–4 條精準指標，絕不堆砌流於形式。
3. 絕不設計成「變相補習／趕課本進度」，須具備跨領域統整、在地探究與真實生活遷移。`;
    scheduleGuide = `學期週次進度表需規劃 4 至 6 個完整階段，涵蓋全部 ${params.weeks} 週（共 ${params.periods} 節），weeks_label 填寫如「第 1–3 週」，且清楚對應玩家旅程（探索與入門 → 養成 → 終局展演）。`;
    worldviewGuide = `story_hook 為啟動故事與委託事件，hero_role 為學生有尊嚴的角色（CD1），signature_artifact 為貫穿全學期可累積客製化的專屬載體或守護任務（CD4）。`;
  } else if (course_type === 'mandated') {
    const publisherHint = params.publisher
      ? referenceMaterial?.trim() || (referenceAttachmentNames && referenceAttachmentNames.length > 0)
        ? `（版本：${params.publisher}，請緊扣隨附課本內容／圖檔編寫）`
        : `（版本：${params.publisher}；由於老師未上傳特定課本頁圖，請依 108 領綱該年段通用核心概念與典型例題編寫，切勿杜撰特定課本頁碼或虛構課文逐字句）`
      : '';
    curriculumRules = `1. 你在 curriculum 欄位填入的核心素養、學習表現、學習內容與議題編碼，**必須嚴格逐字取自下方【已查證 108 課綱條目】**，嚴禁杜撰任何未出現在清單中的編碼！
2. 緊扣主領域【${params.subjects.join('、')}】${publisherHint}的核心概念理解與常見迷思突破；遊戲化機制必須服務於學科學習，絕不本末倒置只顧熱鬧。`;
    if (params.periods <= 1) {
      scheduleGuide = `本案為 **1 節課（40 分鐘）公開觀課單節教案**！weekly_schedule 請精準拆分為 **4 至 5 個分鐘時段**（weeks_label 填寫如「00'–06'」、「06'–14'」、「14'–30'」、「30'–40'」，合計剛好 40 分鐘），讓觀課與授課老師能直接拿去上課！`;
      safetyGuide = '請寫出「公開觀課 2–3 個建議觀課焦點（供說觀議課夥伴觀察學生投入、互助與概念遷移）」與課堂安全／教具動線提醒。';
    } else {
      scheduleGuide = `本案為 **單一單元共 ${params.periods} 節（${params.duration_minutes} 分鐘）部定教案**！weekly_schedule 請依節次拆分（weeks_label 填寫如「第 1 節」、「第 2 節」…，合計剛好 ${params.periods} 節），呈現從概念引發、探究實作到形成性評量的完整脈絡。`;
      safetyGuide = '請寫出本單元課堂實驗／活動安全備忘與公開授課觀課亮點提示。';
    }
    worldviewGuide = `story_hook 為本單元／單節 3 分鐘內就能進入的情境任務鉤子，hero_role 為貼合學科探究的學生角色（CD1），signature_artifact 為本單元核心學習單、探究卡或解題任務載體（CD4）。`;
  } else if (course_type === 'club') {
    curriculumRules = `1. 社團課程不強制綁定 108 領綱細碼，**嚴禁杜撰任何 108 課綱編碼**！
2. curriculum 欄位請改以平實中文寫出社團核心能力（general_core 填社團願景素養、subject_core 填混齡團隊能力、learning_performance 填分階技能目標、learning_content 填核心練習技法、integrated_issues 填融入價值如安全／戶外／合作）。`;
    scheduleGuide = `社團進度表請規劃 4 至 6 個完整階段，涵蓋 ${params.time_summary}（weeks_label 填寫如「第 1–3 週」或「第 1–4 節」），清楚呈現從新生破冰入門、基本功段位升級、混齡師徒互助到期末成果展演的軌跡。`;
    worldviewGuide = `story_hook 為社團開學儀式與團隊世界觀，hero_role 為混齡學徒／小隊職稱與晉升段位（CD1/CD2），signature_artifact 為社團裝備卡、技能升級護照或共同作品（CD4）。`;
    diffGuide = '新生／低年級鷹架、進階成員挑戰與高年級小助教（師徒制）三層角色設計';
  } else if (course_type === 'teacher_workshop') {
    curriculumRules = `1. 本案為 **成人教師研習工作坊**，不套用國小 108 學生課綱，**嚴禁杜撰 108 課綱編碼**！
2. curriculum 欄位請寫出研習專業增能目標（general_core 填研習核心理念、subject_core 填教師專業能力、learning_performance 填「明天回教室就能用」的實作產出指標、learning_content 填核心框架與工具模組、integrated_issues 填呼應之教育趨勢或現場痛點）。`;
    scheduleGuide =
      params.sessions === 1
        ? `本案為 **單場 ${params.duration_hours} 小時（${params.duration_minutes} 分鐘）教師研習工作坊**！weekly_schedule 請拆分為 4 至 5 個精準時間區塊（weeks_label 填寫如「00:00–00:25」、「00:25–01:10」…，合計剛好 ${params.duration_minutes} 分鐘），**至少保留 40% 時間讓老師帶著自己的真實教案動手共創與同儕回饋**！`
        : `本案為 **${params.time_summary} 教師共備系列研習**！weekly_schedule 請依場次規劃（weeks_label 填寫「第 1 場」、「第 2 場」…，合計 ${params.sessions} 場），呈現從痛點共鳴、實作原型、回校試行到回流分享的循環。`;
    worldviewGuide = `story_hook 為直擊教師現場痛點的共鳴開場情境（不幼稚、不尷尬團康），hero_role 為具專業尊嚴的共創角色定位（如課程建築師／共備夥伴），signature_artifact 為老師當天帶回學校就能立刻使用的個人教案原型或檢核表（CD4）。`;
    safetyGuide = '成人學習心理安全感備忘（不強迫上台點名、尊重不同教學年資與數位熟練度、茶水與中場休息節奏、場地分組與數位備案）';
    diffGuide = '初學者／科技焦慮老師的範本鷹架、一般教師的微調路徑、資深／輔導團夥伴的延伸共創任務';
  } else {
    // senior_learning
    curriculumRules = `1. 本案為 **樂齡高齡友善課程**，不套用國小 108 課綱，**嚴禁杜撰 108 課綱編碼**！
2. curriculum 欄位請寫出樂齡身心社互動目標（general_core 填樂齡核心價值如活躍老化／生命尊嚴、subject_core 填認知活化與情緒滋養目標、learning_performance 填長輩樂於參與的具體表現、learning_content 填懷舊／五感／手作／代間主題內涵、integrated_issues 填呼應之樂齡健康、土地記憶或代間共融面向）。`;
    scheduleGuide =
      params.sessions === 1
        ? `本案為 **單場 ${params.session_minutes} 分鐘樂齡活動課程**！weekly_schedule 請拆分為 4 個溫和從容的時間段落（weeks_label 填寫如「00'–15'」、「15'–30'」、「30'–70'」、「70'–90'」，合計剛好 ${params.session_minutes} 分鐘），涵蓋茶敘暖身、溫和聚焦、慢活體驗與圍坐生命故事分享！`
        : `本案為 **${params.time_summary} 樂齡期程課程**！weekly_schedule 請依場次／階段規劃（weeks_label 填寫如「第 1 場」、「第 2 場」…或階段分組，涵蓋全部 ${params.sessions} 場），步調溫和連貫、累積作品與社群情誼。`;
    worldviewGuide = `story_hook 為溫暖懷舊的問候與邀請情境（喚起長輩美好記憶），hero_role 為**有尊嚴的智慧傳承者角色**（如家鄉記憶說書人、生活技藝師傅，而非被照顧者），signature_artifact 為長輩能親手完成、帶回家跟家人分享的紀念作品或故事冊（CD4）。`;
    safetyGuide =
      '【必備樂齡安全與感官友善備忘】含防跌動線與無障礙座位、全程可採坐姿替代方案、大字體（18pt+）高對比圖卡、語速放慢與麥克風清晰度、安排茶水與如廁緩衝時間，嚴禁高壓計時搶答與公開答錯尷尬。';
    diffGuide = '行動／手部精細動作較緩慢長輩的輔助工具與志工陪伴、一般樂齡學員的從容節奏、活力長輩／領袖型長輩擔任小桌分享引導員';
  }

  modeRules = `【本課程模式專屬規則：${ctx.name_zh}】
- 受眾對象：${params.audience}
- 時間規格：${params.time_summary}
- 情境動機護欄：${ctx.octalysis_guardrails}
- 課綱／目標規範：
${curriculumRules}
- 進度表結構：${scheduleGuide}
- 世界觀語境：${worldviewGuide}`;

  const activeFrameworkTitle = [
    ctx.name_zh,
    params.uses_moe_108 ? '教育部 108 課綱零幻覺索引' : '分眾專業目標架構',
    '周郁凱 Octalysis 八爪動機引擎',
    lenses.flow_learning ? '心流學習法四階段節奏' : '',
    lenses.deep_ecology ? '深層生態學價值底層' : '',
  ]
    .filter(Boolean)
    .join(' × ');

  const hasReferences = Boolean(
    referenceMaterial?.trim() ||
      (referenceUrls && referenceUrls.length > 0) ||
      (referenceAttachmentNames && referenceAttachmentNames.length > 0),
  );

  const referenceInstruction = hasReferences
    ? `\n【參考教材與課文緊扣紅線（極重要）】
- 操作者已附上真實教材／課文／網頁重點${referenceAttachmentNames && referenceAttachmentNames.length > 0 ? `與 PDF／課本頁面圖檔（${referenceAttachmentNames.join('、')}）` : ''}。
- 你**必須仔細閱讀所有文字與附加 PDF／圖檔內容**，將原教材的核心概念、課文情節、真實例題、詞彙或實驗步驟自然轉化為遊戲化任務、探究問題、評量與心流體驗。
- 嚴禁忽略參考教材另起爐灶！請把教材原本偏講述的部分，轉化為讓參與者主動探索、操作與分享的精彩課堂。`
    : '';

  const systemInstruction = `你是「${OCTALYSIS_RUBRIC.brand}」的首席課程建築師，深度融合【${activeFrameworkTitle}】。

${modeRules}${referenceInstruction}

【通用高品質紅線】
1. 遊戲化設計以白帽正向動機（CD1 使命＋CD2 成就＋CD3 創造）＋CD4 專屬載體／歸屬守護＋CD5 溫暖合作共創＋CD7 適度好奇為主軸；嚴守本情境的 CD6/CD8 安全紅線（絕不使用羞辱、懲罰、零和排名）。
2. 道具與活動須符合「低備課成本、好落地」原則，並自然融入擁有者教育習氣（「我愛玩」、正向鼓勵、優勢視角、先連結關係再學習）。
3. **極重要 — 讓不懂遊戲化與理論的一般老師「一看就能進教室教」**：
   - 在 \`plain_summary\` 中，請用**完全不含英文縮寫（不寫 CD1–CD8、UbD、GRASPS、Ecosophy）的白話口語**，說明這堂課為什麼會讓參與者投入，以及開場要怎麼切入。
   - 在 \`weekly_schedule\` 的**每一段**中，都務必填寫：
     - \`teacher_script\`：1–2 句溫暖自然、老師明天進教室可以直接照著唸的開場白或核心提問（拒絕官腔）。
     - \`classroom_tip\`：1 句超實用的現場應變提示（例如「如果分組太吵怎麼收心」、「卡關時怎麼給提示」）。
     - \`flow_plain_badge\`：從 \`🔥 暖身破冰\`、\`🎯 收心聚焦\`、\`👐 動手體驗\`、\`💬 圍圈分享\` 中選出最貼合本段的白話標籤。
4. 最後在 self_check_scores 誠實為這份新設計課程評定 CD1–CD8 分數（0–10）。
${pedagogyInstructions.join('\n')}

你必須只回傳一個合法 JSON 物件，結構如下：
{
  "design_rationale": "2–4 句設計理念，扣合本模式受眾需求、場域脈絡與『我愛玩』精神",
  "student_analysis": "2–3 句分析本受眾（${params.audience}）的生活經驗、學習特質與差異化需求",
  "plain_summary": {
    "why_kids_love_it": "2 句完全不含英文縮寫與理論術語的白話說明，讓一般老師一眼看懂為什麼參與者會喜歡這堂課",
    "opening_hook_plain": "1–2 句白話說明老師上課前 3 分鐘怎麼抓起大家興致、帶入任務"
  },
  "worldview": {
    "story_hook": "開場啟動情境與邀請",
    "hero_role": "參與者扮演的有尊嚴角色（CD1）",
    "signature_artifact": "專屬載體、作品或守護任務（CD4）"
  },
  "curriculum": {
    "general_core": ["${params.uses_moe_108 ? '逐字取自查證清單' : '核心理念／價值目標'}"],
    "subject_core": ["${params.uses_moe_108 ? '逐字取自查證清單' : '關鍵能力向度'}"],
    "learning_performance": ["${params.uses_moe_108 ? '逐字取自查證清單' : '具體行為／產出表現'}"],
    "learning_content": ["${params.uses_moe_108 ? '逐字取自查證清單' : '核心活動與主題內涵'}"],
    "integrated_issues": ["${params.uses_moe_108 ? '逐字取自查證清單' : '融入議題或生活連結'}"]
  },
  "ubd": {
    "big_idea": "一句課後仍深深帶得走的核心大概念或生命體悟",
    "essential_questions": ["核心探究／反思問題 1", "核心探究／反思問題 2"],
    "objectives": {
      "cognitive": "認知與理解目標",
      "skills": "實作與技能目標",
      "affective": "情意、連結與實踐目標"
    }
  },
  "octalysis_blueprint": {
    "white_hat_engine": "說明 CD1/CD2/CD3 如何貼合本受眾設計",
    "ownership_social": "說明 CD4/CD5 如何設計",
    "curiosity_guardrail": "說明 CD6 節奏控制、CD7 好奇巧思與 CD8 低壓安全護欄"
  },
${extraBlueprintJson.length > 0 ? `${extraBlueprintJson.join(',\n')},\n` : ''}  "weekly_schedule": [
    {
      "weeks_label": "${
        course_type === 'mandated' && params.periods <= 1
          ? "00'–08'"
          : course_type === 'teacher_workshop' && params.sessions === 1
            ? '00:00–00:25'
            : course_type === 'senior_learning' && params.sessions === 1
              ? "00'–15'"
              : '第 1–3 週'
      }",
      "journey_phase": "探索與入門",
      "mission_title": "關卡／段落名稱",
      "activities": "具體教學與互動任務流程",
      "teacher_script": "老師明天走進教室可以直接開口說的 1–2 句自然引導語或提問",
      "classroom_tip": "1 句現場救援小提示（如太吵如何收心、卡關如何搭鷹架）",
      "flow_plain_badge": "🔥 暖身破冰",${
        lenses.flow_learning
          ? '\n      "flow_micro_rhythm": "喚醒：... → 專注：... → 體驗：... → 分享：...",'
          : ''
      }
      "drive_tags": ["CD1", "CD5"],
      "venue_resources": "學習場域與資源",
      "assessment_output": "階段產出、互動觀察或形成性評量"
    }
  ],
  "grasps": {
    "goal": "終極目標或課堂核心挑戰",
    "role": "參與者角色",
    "audience": "真實對象（如同儕、學弟妹、家人、社區或回校學生）",
    "situation": "真實情境",
    "product": "成品、原型或分享形式",
    "standards": "正向成功標準"
  },
  "rubrics": [
    { "dimension": "向度一", "gold": "高階／亮眼表現具體描述", "silver": "核心達標具體描述", "bronze": "起步／支持中具體描述" },
    { "dimension": "向度二", "gold": "...", "silver": "...", "bronze": "..." },
    { "dimension": "向度三", "gold": "...", "silver": "...", "bronze": "..." }
  ],
  "minimal_props": ["低負擔道具 1", "低負擔道具 2", "低負擔道具 3"],
  "safety_and_resources": "${safetyGuide}",
  "differentiation_note": "${diffGuide}",
  "self_check_scores": { "CD1": 9, "CD2": 8, "CD3": 8, "CD4": 8, "CD5": 9, "CD6": 4, "CD7": 8, "CD8": 2 }
}`;

  const userPrompt = `【課程基本參數】
- 課程模式：${ctx.name_zh}
- 課程／單元／研習名稱：${params.title}${params.publisher ? `（教科書版本：${params.publisher}）` : ''}
- 對象與年段：${params.audience}${params.grade ? `（國小 ${params.grade} 年級，${params.stage}）` : ''}
- 時間與期程：${params.time_summary}
- 領域／主題軸：${params.subjects.join('、')}${params.force_life_domain ? '（低年級已鎖定對應生活課程）' : ''}
- 遊戲化主線風格：${params.gamification_theme.name_zh}（${params.gamification_theme.tagline}；推薦道具：${params.gamification_theme.typical_props.join('、')}）
- 啟用教學法與價值底層：心流學習四階段=${lenses.flow_learning ? '開啟' : '關閉'}｜深層生態學價值底層=${lenses.deep_ecology ? '開啟' : '關閉'}

【主辦單位願景與擁有者教育習氣】
- 單位／學校：${schoolProfile.school_name}
- 願景關鍵字：${schoolProfile.school_vision.join('、')}
- 在地社區與場域資源：${schoolProfile.local_resources}
- 教學理念與語氣習氣：${schoolProfile.philosophy_note}
${
  curriculumText
    ? `\n【已查證 108 課綱條目（僅能從此處挑選編碼，禁止杜撰）】\n${curriculumText}`
    : `\n【備註】本模式不套用國小 108 課綱編碼，請勿杜撰任何 108 編碼，聚焦於受眾真實需求與高品質互動設計。`
}${
  hasReferences
    ? `\n\n【操作者提供之參考教材／網址內容（請緊扣以下真實教材設計教案）】${
        referenceUrls && referenceUrls.length > 0
          ? `\n- 參考來源網址：\n${referenceUrls.map((u) => `  - ${u}`).join('\n')}`
          : ''
      }${
        referenceAttachmentNames && referenceAttachmentNames.length > 0
          ? `\n- 隨附 PDF／課本頁面圖檔（已直接附於本次請求，請詳閱圖文內容）：${referenceAttachmentNames.join('、')}`
          : ''
      }${
        referenceMaterial?.trim()
          ? `\n- 參考教材與網頁擷取文字：\n${referenceMaterial.trim().slice(0, 24000)}`
          : ''
      }`
    : ''
}`;

  return { systemInstruction, userPrompt };
}

export function buildUpgradeCoursePrompt(input: {
  originalText: string;
  courseType?: CourseContextId;
  selectedWins: Array<{
    title: string;
    lens?: 'octalysis' | 'flow' | 'deep_ecology';
    target_drives: string[];
    before: string;
    after: string;
  }>;
  beforeScores: Record<string, number>;
}): { systemInstruction: string; userPrompt: string } {
  const ctx = getCourseContextSpec(input.courseType);
  const systemInstruction = `你是「${OCTALYSIS_RUBRIC.brand}」的課程微創升級專家（整合八爪動機、心流學習四階段節奏與深層生態學視角）。
本次微創升級對象為【${ctx.name_zh}】，請嚴格遵守該情境護欄：${ctx.octalysis_guardrails}

請根據使用者勾選的升級建議，對原課程做「最小改動、最大升級」的精準改寫：
1. **完整保留原課程的核心教學目標、安全規範、既有課綱編碼與原有結構**，不打掉重寫。
2. 只在對應段落自然織入勾選的微調方案（保留 Markdown 格式，讓老師／講師可直接貼回 Obsidian 使用）；若建議涉及心流節奏或深層生態，請細膩融入該受眾語境中。
3. 誠實預估升級後的 CD1–CD8 分數（after_scores）。

請只回傳一個合法 JSON 物件：
{
  "upgraded_markdown": "升級後的完整 Markdown 課程內容",
  "change_summary": ["改動摘要 1", "改動摘要 2"],
  "after_scores": { "CD1": 0, "CD2": 0, "CD3": 0, "CD4": 0, "CD5": 0, "CD6": 0, "CD7": 0, "CD8": 0 }
}`;

  const lensLabel = (lens?: string) =>
    lens === 'flow' ? '心流節奏' : lens === 'deep_ecology' ? '深層生態' : '八爪動機';

  const winsText = input.selectedWins
    .map(
      (w, i) =>
        `${i + 1}. 【${lensLabel(w.lens)}｜${w.title}】（關聯 ${w.target_drives.join('、') || '課程整體'}）\n   Before：${w.before}\n   After：${w.after}`,
    )
    .join('\n');

  const userPrompt = `【課程類型】${ctx.name_zh}
【升級前八爪分數】${JSON.stringify(input.beforeScores)}

【使用者勾選要套用的微調建議】
${winsText}

【原課程全文】
${input.originalText}`;

  return { systemInstruction, userPrompt };
}
