import { getCourseContextSpec } from './courseContexts.js';
import { getDeepEcologyElementMeta } from './pedagogy.js';
import type { AnalyzeCourseResult, CourseContextId, GeneratedCoursePlan } from './types.js';

function quoteYaml(val: string): string {
  return `"${String(val).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function yamlList(items: string[], indent = '  '): string {
  if (!items || items.length === 0) return '[]';
  return '\n' + items.map((i) => `${indent}- ${quoteYaml(i)}`).join('\n');
}

export interface ParsedObsidianDoc {
  title?: string;
  grade?: number;
  periods?: number;
  body: string;
  rawFrontmatter?: Record<string, string>;
}

/**
 * Lightweight browser & node safe Obsidian YAML parser so users can drag & drop `.md` files.
 */
export function parseObsidianMarkdown(raw: string): ParsedObsidianDoc {
  const normalized = raw.replace(/\r\n/g, '\n').trim();
  if (!normalized.startsWith('---\n')) {
    const h1 = normalized.match(/^#\s+(.+)$/m);
    return {
      title: h1 ? h1[1].trim() : undefined,
      body: normalized,
    };
  }

  const endIdx = normalized.indexOf('\n---', 4);
  if (endIdx === -1) {
    return { body: normalized };
  }

  const fmText = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 4).trim();
  const rawFrontmatter: Record<string, string> = {};

  for (const line of fmText.split('\n')) {
    const m = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.+)$/);
    if (m) {
      rawFrontmatter[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
  }

  const h1 = body.match(/^#\s+(.+)$/m);
  const gradeNum = rawFrontmatter.grade ? Number(rawFrontmatter.grade) : undefined;
  const periodsNum = rawFrontmatter.periods
    ? Number(rawFrontmatter.periods)
    : rawFrontmatter.semester_periods
      ? Number(rawFrontmatter.semester_periods)
      : undefined;

  return {
    title: rawFrontmatter.unit || (h1 ? h1[1].trim() : undefined),
    grade: Number.isFinite(gradeNum) ? gradeNum : undefined,
    periods: Number.isFinite(periodsNum) ? periodsNum : undefined,
    body,
    rawFrontmatter,
  };
}

function getCourseDocMeta(courseType: CourseContextId, isOpenClass: boolean): {
  titlePrefix: string;
  categories: string[];
  types: string[];
  modeTag: string;
  curriculumHeading: string;
  curriculumColTitle: string;
  scheduleHeading: string;
  scheduleTimeCol: string;
} {
  switch (courseType) {
    case 'mandated':
      return {
        titlePrefix: isOpenClass ? '【部定領域公開觀課教案】' : '【部定領域遊戲化單元教案】',
        categories: ['[[Campus]]', '[[Lessons]]'],
        types: isOpenClass
          ? ['[[部定課程]]', '[[公開觀課]]', '[[遊戲化課程]]']
          : ['[[部定課程]]', '[[遊戲化課程]]'],
        modeTag: 'campus/mandated',
        curriculumHeading: '三、核心素養、領域學習重點與議題融入（108課綱）',
        curriculumColTitle: '具體內容（查證自教育部 108 課綱原文）',
        scheduleHeading: isOpenClass
          ? '五、單節公開觀課教學流程總表（40 分鐘精準配時）'
          : '五、單元節次進度總表（玩家旅程 × 概念探究任務）',
        scheduleTimeCol: isOpenClass ? '時段' : '節次',
      };
    case 'club':
      return {
        titlePrefix: '【遊戲化社團課程】',
        categories: ['[[Campus]]', '[[Lessons]]'],
        types: ['[[社團課程]]', '[[遊戲化課程]]'],
        modeTag: 'campus/club',
        curriculumHeading: '三、社團核心能力、分階技法與融入價值',
        curriculumColTitle: '社團實務能力指標',
        scheduleHeading: '五、社團期程進度總表（段位升級 × 任務關卡）',
        scheduleTimeCol: '週次／階段',
      };
    case 'teacher_workshop':
      return {
        titlePrefix: '【遊戲化教師研習工作坊】',
        categories: ['[[Workshops]]', '[[TeacherPD]]'],
        types: ['[[教師研習]]', '[[遊戲化工作坊]]'],
        modeTag: 'workshop/teacher',
        curriculumHeading: '三、研習增能目標、實作產出與現場痛點對接',
        curriculumColTitle: '成人工作坊專業目標',
        scheduleHeading: '五、研習議程與實作共創流程總表',
        scheduleTimeCol: '時段／場次',
      };
    case 'senior_learning':
      return {
        titlePrefix: '【樂齡友善遊戲化課程】',
        categories: ['[[SeniorLearning]]', '[[Community]]'],
        types: ['[[樂齡課程]]', '[[遊戲化活動]]'],
        modeTag: 'senior/learning',
        curriculumHeading: '三、樂齡身心社互動目標、主題內涵與生活連結',
        curriculumColTitle: '樂齡高齡友善目標',
        scheduleHeading: '五、樂齡慢活活動流程總表',
        scheduleTimeCol: '時段／場次',
      };
    default:
      return {
        titlePrefix: '【遊戲化校訂課程】',
        categories: ['[[Campus]]', '[[Lessons]]'],
        types: ['[[校訂課程]]', '[[遊戲化課程]]'],
        modeTag: 'campus/school-based',
        curriculumHeading: '三、核心素養、跨領域學習重點與議題融入（108課綱）',
        curriculumColTitle: '具體內容（查證自教育部 108 課綱原文）',
        scheduleHeading: '五、學期課程進度總表（玩家旅程 × 任務關卡規劃）',
        scheduleTimeCol: '週次',
      };
  }
}

/**
 * Build Obsidian Markdown for a generated Gamified Course across all 5 modes
 * (100% campus-compatible for school_based, mandated, and club).
 */
export function buildCampusCourseMarkdown(plan: Omit<GeneratedCoursePlan, 'markdown'>): string {
  const today = plan.generated_at.slice(0, 10);
  const { params, self_check: sc } = plan;
  const ctx = getCourseContextSpec(params.course_type);
  const meta = getCourseDocMeta(params.course_type, params.is_open_class);

  const scheduleRows = plan.weekly_schedule
    .map((row) => {
      const parts = [row.activities.replace(/\n/g, '<br>')];
      if (row.teacher_script) {
        parts.push(`**老師可以這樣說**：「${row.teacher_script.replace(/\n/g, '<br>')}」`);
      }
      if (row.classroom_tip) {
        parts.push(`**現場小提示**：${row.classroom_tip.replace(/\n/g, '<br>')}`);
      }
      if (row.flow_micro_rhythm) {
        parts.push(`**心流微節奏**：${row.flow_micro_rhythm.replace(/\n/g, '<br>')}`);
      }
      const activityCell = parts.join('<br>');
      return `| ${row.weeks_label} | ${row.journey_phase} | ${row.mission_title} | ${activityCell} | ${row.drive_tags.map((d) => `\`[${d}]\``).join(' ')} | ${row.venue_resources} | ${row.assessment_output} | |`;
    })
    .join('\n');

  const rubricRows = plan.rubrics
    .map((r) => `| **${r.dimension}** | ${r.gold} | ${r.silver} | ${r.bronze} |`)
    .join('\n');

  const ecoElementNames = (plan.deep_ecology_blueprint?.selected_elements ?? []).map(
    (id) => getDeepEcologyElementMeta(id).name_zh,
  );
  const referenceUrls = (plan.reference_sources ?? [])
    .filter((s) => s.kind === 'url' && s.url)
    .map((s) => s.url as string);

  const referenceSection =
    plan.reference_sources && plan.reference_sources.length > 0
      ? `\n- **參考教材與來源連結**：\n${plan.reference_sources
          .map((s) =>
            s.kind === 'url' && s.url
              ? `  - 🌐 [${s.label}](${s.url})`
              : s.kind === 'file'
                ? `  - 📎 教材檔案：${s.label}`
                : `  - 📝 ${s.label}`,
          )
          .join('\n')}`
      : '';

  const extraTags = [
    params.lenses?.flow_learning ? '  - campus/flow-learning' : '',
    params.lenses?.deep_ecology ? '  - campus/deep-ecology' : '',
  ]
    .filter(Boolean)
    .join('\n');

  const flowSection = plan.flow_blueprint
    ? `

### 3. 心流學習法四階段微節奏藍圖（Flow Learning）
- **動靜能量策略**：${plan.flow_blueprint.rhythm_strategy}
- **五大原則護欄（先觀察體驗、再說話）**：${plan.flow_blueprint.five_principles_guardrail}
- **四階段轉場設計（喚醒→專注→體驗→分享）**：${plan.flow_blueprint.stage_transitions}`
    : '';

  const deepEcologySection = plan.deep_ecology_blueprint
    ? `

### ${plan.flow_blueprint ? '4' : '3'}. 深層生態學價值底層藍圖（Deep Ecology · Ecosophy T）
- **實踐軸線**：${plan.deep_ecology_blueprint.grade_axis_stage}
- **融入生態智慧元素**：${ecoElementNames.length > 0 ? ecoElementNames.join('、') : '—'}
- **完形視角轉向（你—我夥伴關係）**：${plan.deep_ecology_blueprint.worldview_shift}
- **質疑追問（生態智慧生成）**：${plan.deep_ecology_blueprint.inquiry_prompt}
- **圍裙圖生活實踐**：${plan.deep_ecology_blueprint.apron_action}
- **簡單方法・富裕目的（低耗材護欄）**：${plan.deep_ecology_blueprint.simple_means_note}`
    : '';

  const checklistBlock =
    params.course_type === 'school_based'
      ? `- **校訂 3 項防雷檢核**：
  - [x] 不變相補習／趕進度，具備跨領域統整與校本探究特色
  - [x] 108 課綱指標皆經查證原文並精簡對準教學與評量
  - [x] 符合 ${params.grade} 年級 108 總綱表 4 節數（${params.statutory_elastic_range}）${params.force_life_domain ? '與低年級《生活課程》規範' : ''}`
      : params.course_type === 'mandated'
        ? `- **部定課程 3 項檢核**：
  - [x] 108 領域領綱指標皆經查證原文，遊戲化機制緊扣核心概念
  - [x] 時間配比精準符合 ${params.time_summary}${params.is_open_class ? '（適合公開觀課演示）' : ''}
  - [x] 兼顧扶助生與延伸挑戰，無懲罰式扣分或零和排名`
        : params.course_type === 'teacher_workshop'
          ? `- **成人教師研習 3 項檢核**：
  - [x] 拒絕幼稚化集點與強迫破冰，尊重教師專業經驗
  - [x] 保留充分實作共創時間，帶走「明天回教室就能用」的教案或工具
  - [x] 具備同儕專業對話與低負擔回校微行動設計`
          : params.course_type === 'senior_learning'
            ? `- **樂齡友善 3 項檢核**：
  - [x] 零搶答倒數與公開答錯壓力（CD6/CD8 保持低壓溫和）
  - [x] 肯定長輩生命經驗與傳承尊嚴，強化陪伴與懷舊連結
  - [x] 具備防跌動線、坐姿替代與大字體感官友善安全備忘`
            : `- **社團課程 3 項檢核**：
  - [x] 具備清晰技能進階段位與混齡師徒互助機制
  - [x] 每位成員皆有歸屬載體與期末成果展現舞台
  - [x] 零淘汰排擠，重視合作共好與安全規範`;

  const rowLabels = params.uses_moe_108
    ? ['總綱核心素養', '領域核心素養呼應', '學習表現', '學習內容', '議題融入實質內涵']
    : ['核心理念／價值', '關鍵能力向度', '具體表現／產出', '主題與活動內涵', '融入議題／生活連結'];

  const subjectYaml =
    params.course_type === 'school_based'
      ? '"[[彈性學習課程]]"'
      : params.course_type === 'mandated'
        ? quoteYaml(`[[${params.subjects[0] || '部定領域'}]]`)
        : quoteYaml(`[[${ctx.short_zh}]]`);

  return `---
categories:${yamlList(meta.categories)}
type:${yamlList(meta.types)}
created: ${today}
updated: ${today}
course_type: ${quoteYaml(params.course_type)}
school_year: "115-1"
subject: ${subjectYaml}
elastic_category: ${quoteYaml(params.elastic_category)}
course_axis: ""
grade: ${params.grade ?? ''}
target_audience: ${quoteYaml(params.audience)}
semester: ${quoteYaml(params.semester)}
publisher: ${quoteYaml(params.publisher || '自編設計')}
unit: ${quoteYaml(params.title)}
weeks: ${params.weeks}
weekly_periods: ${params.weekly_periods}
semester_periods: ${params.semester_periods}
periods: ${params.periods}
sessions: ${params.sessions}
duration_hours: ${params.duration_hours}
duration_minutes: ${params.duration_minutes}
is_open_class: ${params.is_open_class}
author: ""
school: ${quoteYaml(plan.school_name)}
school_vision:${yamlList(plan.school_vision)}
cross_domains:${yamlList(params.subjects)}
core_competencies:${yamlList([...plan.curriculum.general_core, ...plan.curriculum.subject_core])}
learning_performance:${yamlList(plan.curriculum.learning_performance)}
learning_content:${yamlList(plan.curriculum.learning_content)}
integrated_issues:${yamlList(plan.curriculum.integrated_issues)}
assessment_methods:
  - "實作評量"
  - "同儕互評"
  - "表現任務（GRASPS）"
gamification_theme: ${quoteYaml(params.gamification_theme.id)}
flow_learning_enabled: ${Boolean(params.lenses?.flow_learning)}
deep_ecology_enabled: ${Boolean(params.lenses?.deep_ecology)}
deep_ecology_elements:${yamlList(ecoElementNames)}
reference_urls:${yamlList(referenceUrls)}
octalysis_score: ${sc.octalysis_score}
octalysis_score_100: ${sc.score_100}
octalysis_tier: ${quoteYaml(`${sc.tier.grade}｜${sc.tier.label}`)}
octalysis_white_hat_ratio: ${sc.white_hat_ratio}
octalysis_intrinsic_ratio: ${sc.intrinsic_ratio}
octalysis_health: ${quoteYaml(sc.health_badge)}
octalysis_reviewed_at: ${quoteYaml(today)}
octalysis_cd1: ${sc.scores.CD1}
octalysis_cd2: ${sc.scores.CD2}
octalysis_cd3: ${sc.scores.CD3}
octalysis_cd4: ${sc.scores.CD4}
octalysis_cd5: ${sc.scores.CD5}
octalysis_cd6: ${sc.scores.CD6}
octalysis_cd7: ${sc.scores.CD7}
octalysis_cd8: ${sc.scores.CD8}
status: "🌱"
needs_revision: false
last_taught: ""
topics: []
related: []
description: ${quoteYaml(plan.ubd.big_idea)}
tags:
  - campus/lesson
  - ${meta.modeTag}
  - campus/gamification${extraTags ? `\n${extraTags}` : ''}
---

# ${meta.titlePrefix}${params.title} 課程設計

> 由 **我愛玩・遊戲化課程設計室** 依【${ctx.name_zh}】規範與 Octalysis 八角框架共創。

## 一、基本資料

- **課程模式**：${ctx.icon} ${ctx.name_zh}
- **課程名稱**：${params.title}${params.publisher ? `（版本：${params.publisher}）` : ''}
- **實施對象**：${params.audience}${params.grade ? `（國小 ${params.grade} 年級，${params.stage}）` : ''}
- **時間與期程**：${params.time_summary}${params.course_type === 'school_based' ? `（108 總綱表 4 彈性範圍：${params.statutory_elastic_range}）` : ''}
- **主辦單位與願景**：${plan.school_name}｜${plan.school_vision.join('、')}
- **領域／主題軸**：${params.subjects.join('、')}
- **遊戲化主線風格**：${params.gamification_theme.name_zh}

---

## 二、課程設計理念、脈絡與遊戲化世界觀

1. **設計理念與場域特色**：${plan.design_rationale}
2. **受眾需求與先備分析**：${plan.student_analysis}
3. **遊戲化世界觀與故事設定（CD1 × CD4）**：
   - **啟動情境與邀請**：${plan.worldview.story_hook}
   - **參與者角色定位（CD1）**：${plan.worldview.hero_role}
   - **專屬載體／作品／守護任務（CD4）**：${plan.worldview.signature_artifact}

---

## ${meta.curriculumHeading}

| 項目 | ${meta.curriculumColTitle} |
| :--- | :--- |
| **${rowLabels[0]}** | ${plan.curriculum.general_core.join('<br>')} |
| **${rowLabels[1]}** | ${plan.curriculum.subject_core.join('<br>')} |
| **${rowLabels[2]}** | ${plan.curriculum.learning_performance.join('<br>')} |
| **${rowLabels[3]}** | ${plan.curriculum.learning_content.join('<br>')} |
| **${rowLabels[4]}** | ${plan.curriculum.integrated_issues.join('<br>')} |

---

## 四、課程目標、UbD 核心架構與八爪動機藍圖

### 1. UbD 核心架構
- **核心大概念（Big Idea）**：${plan.ubd.big_idea}
- **探究核心問題（Essential Questions）**：
${plan.ubd.essential_questions.map((q, i) => `  ${i + 1}. ${q}`).join('\n')}
- **課程學習目標**：
  1. **認知**：${plan.ubd.objectives.cognitive}
  2. **技能**：${plan.ubd.objectives.skills}
  3. **情意與實踐**：${plan.ubd.objectives.affective}

### 2. 八爪核心動機佈局（白帽為主 × 好奇心提味）
- **白帽主引擎（CD1 使命／CD2 成就／CD3 創造）**：${plan.octalysis_blueprint.white_hat_engine}
- **連結與歸屬（CD4 所有權／CD5 合作同理）**：${plan.octalysis_blueprint.ownership_social}
- **正向張力與彩蛋（CD6 階段解鎖／CD7 未知好奇／CD8 低壓安全護欄）**：${plan.octalysis_blueprint.curiosity_guardrail}${flowSection}${deepEcologySection}

---

## ${meta.scheduleHeading}

| ${meta.scheduleTimeCol} | 玩家旅程階段 | 關卡／單元名稱 | 教學重點與遊戲化任務 | 驅動標籤 | 場域／資源 | 階段產出與評量 | 備註／連結 |
| :---: | :---: | :--- | :--- | :---: | :--- | :--- | :--- |
${scheduleRows}

---

## 六、真實情境表現任務（GRASPS）與評量規準

### 1. 共創表現任務（GRASPS）
- **目標（Goal）**：${plan.grasps.goal}
- **角色（Role）**：${plan.grasps.role}
- **真實觀眾（Audience）**：${plan.grasps.audience}
- **真實情境（Situation）**：${plan.grasps.situation}
- **成品／展現（Product / Performance）**：${plan.grasps.product}
- **成功標準（Standards）**：${plan.grasps.standards}

### 2. 成長型評量規準（Rubrics）

| 評量向度 | 高階表現（3 分） | 核心達標（2 分） | 起步支持（1 分） |
| :--- | :--- | :--- | :--- |
${rubricRows}

---

## 七、教學資源、極簡道具、安全與差異化備忘
- **低負擔道具清單**：
${plan.minimal_props.map((p) => `  - ${p}`).join('\n')}${referenceSection}
- **資源協力與安全／觀課備忘**：${plan.safety_and_resources}
- **差異化鷹架提醒**：${plan.differentiation_note}

---

## 八、八爪設計自檢摘要與實施復盤紀錄

### 1. 自動八爪體檢與情境防雷檢核
- **八角總分**：\`${sc.octalysis_score}/800\`（加權百分制 **${sc.score_100} 分** · \`${sc.tier.grade} 級｜${sc.tier.label}\`）
- **動機比例**：白帽 \`${sc.white_hat_ratio}%\` ／ 黑帽 \`${sc.black_hat_ratio}%\`（${sc.health_badge}）｜內在 \`${sc.intrinsic_ratio}%\` ／ 外在 \`${sc.extrinsic_ratio}%\`
- **八爪分布**：\`CD1=${sc.scores.CD1}\` · \`CD2=${sc.scores.CD2}\` · \`CD3=${sc.scores.CD3}\` · \`CD4=${sc.scores.CD4}\` · \`CD5=${sc.scores.CD5}\` · \`CD6=${sc.scores.CD6}\` · \`CD7=${sc.scores.CD7}\` · \`CD8=${sc.scores.CD8}\`
${checklistBlock}

### 2. 實施復盤與滾動修正紀錄（只追加、不覆寫）
- **${today}**：
  - **參與者眼神最亮的橋段**：
  - **規則理解／時間／場域卡關點**：
  - **下次實施滾動修正建議**：
`;
}

/**
 * Build campus-compatible Obsidian Markdown for an Octalysis Diagnostic Report.
 */
export function buildAnalysisMarkdown(result: Omit<AnalyzeCourseResult, 'markdown_report'>): string {
  const today = result.analyzed_at.slice(0, 10);
  const ev = result.evaluation;
  const ctx = getCourseContextSpec(result.course_type);

  const driveRows = ev.drives
    .map((d) => {
      const detail = result.drive_analyses.find((x) => x.id === d.id);
      const hatLabel = d.hat === 'white' ? '白帽' : d.hat === 'black' ? '黑帽' : '平衡';
      const content = detail
        ? `**證據**：${detail.evidence}<br>**亮點**：${detail.strength}<br>**盲點**：${detail.blindspot}`
        : '—';
      return `| **${d.id} ${d.name_zh}** | ${hatLabel} | **${d.score} / 10** | ${content} |`;
    })
    .join('\n');

  const journeyRows = result.player_journey
    .map((j) => {
      const icon = j.status === 'green' ? '🟢' : j.status === 'yellow' ? '🟡' : '🔴';
      return `| **${j.name_zh}** | ${icon} | ${j.observation} |`;
    })
    .join('\n');

  const quickWinsSection = result.quick_wins
    .map((w, idx) => {
      const lensTag =
        w.lens === 'flow' ? ' · `心流節奏`' : w.lens === 'deep_ecology' ? ' · `深層生態`' : '';
      return `### 建議 ${idx + 1}｜強化 ${w.target_drives.map((d) => `\`[${d}]\``).join(' ')}${lensTag}：${w.title}
- **Before（原課程設計）**：${w.before}
- **After（微調方案）**：${w.after}
- **預期效果與低負擔落地提醒**：${w.impact_note}`;
    })
    .join('\n\n');

  const flowSection = result.flow_diagnosis
    ? `

---

## 五、心流學習法四階段節奏診斷（Flow Learning）

- **能量曲線總評**：${result.flow_diagnosis.rhythm_summary}
- **五大帶領原則檢核**：${result.flow_diagnosis.five_principles_check}

| 階段 | 狀態 | 能量特徵 | 原課程觀察 |
| :--- | :---: | :--- | :--- |
${result.flow_diagnosis.stages
  .map((s) => {
    const icon = s.status === 'green' ? '🟢' : s.status === 'yellow' ? '🟡' : '🔴';
    return `| **${s.name_zh}** | ${icon} | ${s.energy_note} | ${s.observation} |`;
  })
  .join('\n')}
${
  result.flow_diagnosis.traps.length > 0
    ? `\n**節奏地雷警示**：\n${result.flow_diagnosis.traps.map((t) => `- ⚠️ **${t.label}**：${t.detail}`).join('\n')}`
    : '\n- ✅ 未偵測到亢奮過頭、先說教後體驗或玩完就散地雷'
}`
    : '';

  const detectedEcoNames = (result.deep_ecology_diagnosis?.elements_detected ?? []).map(
    (id) => getDeepEcologyElementMeta(id).name_zh,
  );
  const deepEcologySection = result.deep_ecology_diagnosis
    ? `

---

## ${result.flow_diagnosis ? '六' : '五'}、深層生態學價值透鏡診斷（Deep Ecology）

- **世界觀定位**：\`${result.deep_ecology_diagnosis.stance_label}\` — ${result.deep_ecology_diagnosis.stance_summary}
- **已融入生態智慧元素**：${detectedEcoNames.length > 0 ? detectedEcoNames.join('、') : '尚無明顯元素'}
- **元素延伸建議**：${result.deep_ecology_diagnosis.elements_missing_suggestion}
- **受眾／年段脈絡適配度**：${result.deep_ecology_diagnosis.grade_axis_fit}
- **質疑追問 → 圍裙圖生活實踐**：${result.deep_ecology_diagnosis.inquiry_to_action}
${
  result.deep_ecology_diagnosis.tension_alerts.length > 0
    ? result.deep_ecology_diagnosis.tension_alerts.map((msg) => `- ⚠️ **張力提醒**：${msg}`).join('\n')
    : '- ✅ 與深層生態核心原則（CD4 歸屬守護、平等共好、簡單方法富裕目的）無明顯張力'
}`
    : '';

  const analysisExtraFm = [
    result.flow_diagnosis ? `flow_rhythm_status: ${quoteYaml(result.flow_diagnosis.overall_status)}` : '',
    result.deep_ecology_diagnosis
      ? `deep_ecology_stance: ${quoteYaml(result.deep_ecology_diagnosis.stance)}`
      : '',
    result.deep_ecology_diagnosis
      ? `deep_ecology_elements:${yamlList(detectedEcoNames)}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  return `---
categories:
  - "[[Campus]]"
  - "[[Gamification]]"
type:
  - "[[八爪課程診斷]]"
created: ${today}
updated: ${today}
course_type: ${quoteYaml(ctx.id)}
target_course: ${quoteYaml(result.course_title)}
target_audience: ${quoteYaml(result.audience || ctx.default_audience)}
grade: ${result.grade ?? ''}
periods: ${result.periods ?? ''}
duration_minutes: ${result.duration_minutes ?? ''}
octalysis_score: ${ev.octalysis_score}
octalysis_score_100: ${ev.score_100}
octalysis_tier: ${quoteYaml(`${ev.tier.grade}｜${ev.tier.label}`)}
octalysis_white_hat_ratio: ${ev.white_hat_ratio}
octalysis_intrinsic_ratio: ${ev.intrinsic_ratio}
octalysis_health: ${quoteYaml(ev.health_badge)}
octalysis_cd1: ${ev.scores.CD1}
octalysis_cd2: ${ev.scores.CD2}
octalysis_cd3: ${ev.scores.CD3}
octalysis_cd4: ${ev.scores.CD4}
octalysis_cd5: ${ev.scores.CD5}
octalysis_cd6: ${ev.scores.CD6}
octalysis_cd7: ${ev.scores.CD7}
octalysis_cd8: ${ev.scores.CD8}${analysisExtraFm ? `\n${analysisExtraFm}` : ''}
description: ${quoteYaml(result.executive_summary)}
tags:
  - campus/gamification
  - campus/octalysis-review
---

# 【八爪診斷報告】${result.course_title}

> 分析引擎：**我愛玩・遊戲化課程設計室**（${ctx.icon} ${ctx.name_zh} × Octalysis 八角框架）

## 一、總體體檢儀表板

- **課程情境**：${ctx.icon} ${ctx.name_zh}（對象：${result.audience || ctx.default_audience}）
- **八角總分**：\`${ev.octalysis_score} / 800\`（加權百分制 **${ev.score_100} / 100 分** · \`${ev.tier.grade} 級｜${ev.tier.label}\`）
- **白帽 vs. 黑帽**：白帽 \`${ev.white_hat_ratio}%\` ／ 黑帽 \`${ev.black_hat_ratio}%\`（${ev.health_badge}）
- **內在（右腦）vs. 外在（左腦）**：內在 \`${ev.intrinsic_ratio}%\` ／ 外在 \`${ev.extrinsic_ratio}%\`
- **總評摘要**：${result.executive_summary}
${ev.alerts.length > 0 ? ev.alerts.map((a) => `- ⚠️ ${a.message}`).join('\n') : '- ✅ 動機結構健康，無黑帽過重、淺層 PBL 或情境壓力警示'}

---

## 二、八大核心驅動力逐項評分與課文證據

| 核心驅動力 | 屬性 | 分數 | 原課程佐證與亮點／盲點評析 |
| :--- | :---: | :---: | :--- |
${driveRows}

---

## 三、玩家旅程四階段檢核

| 階段 | 狀態 | 觀察與斷層診斷 |
| :--- | :---: | :--- |
${journeyRows}

---

## 四、「最小改動、最大升級」Top 3 行動建議（Quick Wins）

${quickWinsSection}${flowSection}${deepEcologySection}
`;
}

function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generate a Word-compatible (.doc) UTF-8 HTML document that opens cleanly in Microsoft Word & Google Docs
 * with zero extra server or browser dependencies.
 */
export function buildWordHtmlDocument(
  plan: GeneratedCoursePlan,
  view: 'teaching' | 'full' = 'full',
): string {
  const { params } = plan;
  const ctx = getCourseContextSpec(params.course_type);
  const meta = getCourseDocMeta(params.course_type, params.is_open_class);

  const stepsHtml = plan.weekly_schedule
    .map(
      (row) => `
      <div class="step-card">
        <div class="step-header">
          <span class="badge">${escapeHtml(row.weeks_label)}</span>
          ${row.flow_plain_badge ? `<span class="badge-soft">${escapeHtml(row.flow_plain_badge)}</span>` : ''}
          <strong>${escapeHtml(row.mission_title)}</strong>
        </div>
        ${
          row.teacher_script
            ? `<div class="script-box"><strong>🗣️ 老師可以這樣說：</strong>「${escapeHtml(row.teacher_script)}」</div>`
            : ''
        }
        <p><strong>🧒 課堂活動流程：</strong>${escapeHtml(row.activities).replace(/\n/g, '<br>')}</p>
        <p class="meta-line"><strong>📍 場域與資源：</strong>${escapeHtml(row.venue_resources)} ｜ <strong>✅ 觀察／產出：</strong>${escapeHtml(row.assessment_output)}</p>
        ${
          row.classroom_tip
            ? `<p class="tip-line"><strong>🛟 現場小提示：</strong>${escapeHtml(row.classroom_tip)}</p>`
            : ''
        }
      </div>`,
    )
    .join('\n');

  const fullProfessionalSection =
    view === 'full'
      ? `
    <h2>四、${params.uses_moe_108 ? '108 課綱核心素養與學習重點（已查證原文）' : '核心學習目標與能力向度'}</h2>
    <table>
      <tr><th style="width:24%">總綱／核心理念</th><td>${plan.curriculum.general_core.map(escapeHtml).join('<br>')}</td></tr>
      <tr><th>領域素養／關鍵能力</th><td>${plan.curriculum.subject_core.map(escapeHtml).join('<br>')}</td></tr>
      <tr><th>學習表現／具體產出</th><td>${plan.curriculum.learning_performance.map(escapeHtml).join('<br>')}</td></tr>
      <tr><th>學習內容／主題內涵</th><td>${plan.curriculum.learning_content.map(escapeHtml).join('<br>')}</td></tr>
      <tr><th>議題融入／生活連結</th><td>${plan.curriculum.integrated_issues.map(escapeHtml).join('<br>')}</td></tr>
    </table>

    <h2>五、學習評量規準（Rubrics）</h2>
    <table>
      <tr><th>評量向度</th><th>高階表現（3分）</th><th>核心達標（2分）</th><th>起步支持（1分）</th></tr>
      ${plan.rubrics
        .map(
          (r) =>
            `<tr><td><strong>${escapeHtml(r.dimension)}</strong></td><td>${escapeHtml(r.gold)}</td><td>${escapeHtml(r.silver)}</td><td>${escapeHtml(r.bronze)}</td></tr>`,
        )
        .join('')}
    </table>`
      : '';

  const refsHtml =
    plan.reference_sources && plan.reference_sources.length > 0
      ? `<p><strong>📖 參考教材與來源：</strong>${plan.reference_sources
          .map((s) => (s.url ? `${escapeHtml(s.label)}（${escapeHtml(s.url)}）` : escapeHtml(s.label)))
          .join('、')}</p>`
      : '';

  return `\ufeff<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(params.title)}</title>
  <style>
    body { font-family: "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif; color: #1f2937; line-height: 1.65; font-size: 11pt; margin: 24px; }
    h1 { color: #064e3b; font-size: 18pt; border-bottom: 2px solid #047857; padding-bottom: 6px; margin-bottom: 10px; }
    h2 { color: #065f46; font-size: 13.5pt; margin-top: 20px; margin-bottom: 8px; }
    .meta { background: #ecfdf5; border: 1px solid #a7f3d0; padding: 10px 14px; border-radius: 6px; font-size: 10pt; margin-bottom: 14px; }
    .box { background: #f9fafb; border: 1px solid #e5e7eb; padding: 10px 14px; margin-bottom: 12px; }
    .step-card { border: 1px solid #d1d5db; padding: 10px 14px; margin-bottom: 10px; page-break-inside: avoid; }
    .step-header { margin-bottom: 6px; font-size: 11.5pt; }
    .badge { display: inline-block; background: #065f46; color: #fff; padding: 1px 8px; font-size: 9.5pt; margin-right: 6px; }
    .badge-soft { display: inline-block; background: #fef3c7; color: #92400e; padding: 1px 8px; font-size: 9.5pt; margin-right: 6px; }
    .script-box { background: #fffbeb; border-left: 3px solid #d97706; padding: 6px 10px; margin: 6px 0; }
    .meta-line { font-size: 9.5pt; color: #4b5563; margin: 4px 0; }
    .tip-line { font-size: 9.5pt; color: #065f46; margin: 4px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 10pt; }
    th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #ecfdf5; color: #064e3b; }
  </style>
</head>
<body>
  <h1>${escapeHtml(meta.titlePrefix)}${escapeHtml(params.title)}</h1>
  <div class="meta">
    <strong>課程類型：</strong>${escapeHtml(ctx.name_zh)}${params.publisher ? ` ｜ <strong>版本：</strong>${escapeHtml(params.publisher)}` : ''}<br/>
    <strong>學校／單位：</strong>${escapeHtml(plan.school_name)} ｜ <strong>對象：</strong>${escapeHtml(params.audience)}${params.grade ? `（國小 ${params.grade} 年級）` : ''}<br/>
    <strong>時間期程：</strong>${escapeHtml(params.time_summary)} ｜ <strong>領域／主題：</strong>${escapeHtml(params.subjects.join('、'))}
  </div>

  <h2>一、一分鐘備課重點</h2>
  <div class="box">
    <p><strong>🎯 這堂課想讓學生帶走的一句話：</strong>${escapeHtml(plan.ubd.big_idea)}</p>
    <p><strong>✨ 為什麼這堂課會好玩：</strong>${escapeHtml(plan.plain_summary?.why_kids_love_it || plan.design_rationale)}</p>
    <p><strong>🚀 開場情境與角色邀請：</strong>${escapeHtml(plan.plain_summary?.opening_hook_plain || `${plan.worldview.story_hook}（角色：${plan.worldview.hero_role}；載體：${plan.worldview.signature_artifact}）`)}</p>
    <p><strong>🧰 課前準備道具：</strong>${plan.minimal_props.map(escapeHtml).join('、')}</p>
    ${refsHtml}
  </div>

  <h2>二、上課步驟與引導腳本</h2>
  ${stepsHtml}

  <h2>三、差異化照顧與安全／觀課提醒</h2>
  <div class="box">
    <p><strong>🤝 不同程度學生怎麼帶：</strong>${escapeHtml(plan.differentiation_note)}</p>
    <p><strong>🛡️ 安全、資源與觀課提醒：</strong>${escapeHtml(plan.safety_and_resources)}</p>
  </div>
  ${fullProfessionalSection}
</body>
</html>`;
}
