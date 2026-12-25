import type { AnalyzeCourseResult, GeneratedCoursePlan } from './types.js';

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

/**
 * Build 100% campus-compatible Obsidian Markdown for a generated Gamified School-Based Course.
 */
export function buildCampusCourseMarkdown(plan: Omit<GeneratedCoursePlan, 'markdown'>): string {
  const today = plan.generated_at.slice(0, 10);
  const { params, self_check: sc } = plan;

  const scheduleRows = plan.weekly_schedule
    .map(
      (row) =>
        `| ${row.weeks_label} | ${row.journey_phase} | ${row.mission_title} | ${row.activities.replace(/\n/g, '<br>')} | ${row.drive_tags.map((d) => `\`[${d}]\``).join(' ')} | ${row.venue_resources} | ${row.assessment_output} | |`,
    )
    .join('\n');

  const rubricRows = plan.rubrics
    .map((r) => `| **${r.dimension}** | ${r.gold} | ${r.silver} | ${r.bronze} |`)
    .join('\n');

  return `---
categories:
  - "[[Campus]]"
  - "[[Lessons]]"
type:
  - "[[校訂課程]]"
  - "[[遊戲化課程]]"
created: ${today}
updated: ${today}
school_year: "115-1"
subject: "[[彈性學習課程]]"
elastic_category: ${quoteYaml(params.elastic_category)}
course_axis: ""
grade: ${params.grade}
semester: ${quoteYaml(params.semester)}
publisher: "校本自編"
unit: ${quoteYaml(params.title)}
weeks: ${params.weeks}
weekly_periods: ${params.weekly_periods}
semester_periods: ${params.semester_periods}
periods: ${params.periods}
duration_minutes: ${params.duration_minutes}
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
  - campus/school-based
  - campus/gamification
---

# 【遊戲化校訂課程】${params.title} 課程計畫

> 由 **我愛玩・遊戲化課程設計室** 依 108 課綱校訂規範與 Octalysis 八角框架共創。

## 一、基本資料

- **課程名稱**：${params.title}
- **彈性學習類別**：${params.elastic_category}
- **實施年級與學期**：國小 ${params.grade} 年級（${params.semester}學期，${params.stage}）
- **實施週數與節數**：共 ${params.weeks} 週，每週 ${params.weekly_periods} 節，共 ${params.periods} 節（${params.duration_minutes} 分鐘；108 總綱表 4 彈性範圍：${params.statutory_elastic_range}）
- **服務學校與願景**：${plan.school_name}｜${plan.school_vision.join('、')}
- **跨領域統整**：${params.subjects.join('、')}
- **遊戲化主線風格**：${params.gamification_theme.name_zh}

---

## 二、課程設計理念、校本脈絡與遊戲化世界觀

1. **設計理念與校本特色**：${plan.design_rationale}
2. **學生需求與先備分析**：${plan.student_analysis}
3. **遊戲化世界觀與故事設定（CD1 × CD4）**：
   - **故事背景與啟動事件**：${plan.worldview.story_hook}
   - **學生扮演之英雄角色（CD1）**：${plan.worldview.hero_role}
   - **貫穿全學期之專屬載體（CD4）**：${plan.worldview.signature_artifact}

---

## 三、核心素養、跨領域學習重點與議題融入（108課綱）

| 項目 | 具體內容（查證自教育部 108 課綱原文） |
| :--- | :--- |
| **總綱核心素養** | ${plan.curriculum.general_core.join('<br>')} |
| **跨領域核心素養呼應** | ${plan.curriculum.subject_core.join('<br>')} |
| **跨領域學習表現** | ${plan.curriculum.learning_performance.join('<br>')} |
| **跨領域學習內容** | ${plan.curriculum.learning_content.join('<br>')} |
| **議題融入實質內涵** | ${plan.curriculum.integrated_issues.join('<br>')} |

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
- **正向張力與彩蛋（CD6 階段解鎖／CD7 未知好奇／CD8 低風險守護）**：${plan.octalysis_blueprint.curiosity_guardrail}

---

## 五、學期課程進度總表（玩家旅程 × 任務關卡規劃）

| 週次 | 玩家旅程階段 | 關卡／單元名稱 | 教學重點與遊戲化任務 | 驅動標籤 | 場域／資源 | 階段產出與評量 | 單節教案連結 |
| :---: | :---: | :--- | :--- | :---: | :--- | :--- | :--- |
${scheduleRows}

---

## 六、真實情境表現任務（GRASPS 終極任務）與評量規準

### 1. 終極共創任務（GRASPS）
- **目標（Goal）**：${plan.grasps.goal}
- **角色（Role）**：${plan.grasps.role}
- **真實觀眾（Audience）**：${plan.grasps.audience}
- **真實情境（Situation）**：${plan.grasps.situation}
- **成品／展現（Product / Performance）**：${plan.grasps.product}
- **成功標準（Standards）**：${plan.grasps.standards}

### 2. 成長型評量規準（Rubrics ＝ 段位能力認證）

| 評量向度 | 金牌探險家（3 分・優良） | 銀牌實踐家（2 分・達標） | 銅牌見習生（1 分・再加油） |
| :--- | :--- | :--- | :--- |
${rubricRows}

---

## 七、教學資源、極簡遊戲道具與安全備忘
- **低負擔遊戲道具清單**：
${plan.minimal_props.map((p) => `  - ${p}`).join('\n')}
- **社區資源與安全提醒**：${plan.safety_and_resources}
- **差異化鷹架提醒**：${plan.differentiation_note}

---

## 八、八爪設計自檢摘要與歷年滾動修正紀錄

### 1. 自動八爪體檢與課發會送審防雷檢核
- **八角總分**：\`${sc.octalysis_score}/800\`（國小加權 **${sc.score_100} 分** · \`${sc.tier.grade} 級｜${sc.tier.label}\`）
- **動機比例**：白帽 \`${sc.white_hat_ratio}%\` ／ 黑帽 \`${sc.black_hat_ratio}%\`（${sc.health_badge}）｜內在 \`${sc.intrinsic_ratio}%\` ／ 外在 \`${sc.extrinsic_ratio}%\`
- **八爪分布**：\`CD1=${sc.scores.CD1}\` · \`CD2=${sc.scores.CD2}\` · \`CD3=${sc.scores.CD3}\` · \`CD4=${sc.scores.CD4}\` · \`CD5=${sc.scores.CD5}\` · \`CD6=${sc.scores.CD6}\` · \`CD7=${sc.scores.CD7}\` · \`CD8=${sc.scores.CD8}\`
- **校訂 3 項防雷檢核**：
  - [x] 不變相補習／趕進度，具備跨領域統整與校本探究特色
  - [x] 108 課綱指標皆經查證原文並精簡對準教學與評量
  - [x] 符合 ${params.grade} 年級 108 總綱表 4 節數（${params.statutory_elastic_range}）${params.force_life_domain ? '與低年級《生活課程》規範' : ''}

### 2. 歷年實施復盤與課發會滾動修正紀錄（只追加、不覆寫）
- **${today}（115-1）**：
  - **孩子眼神最亮的關卡活動**：
  - **規則理解／時間／場域卡關點**：
  - **下學年度滾動修正建議**：
`;
}

/**
 * Build campus-compatible Obsidian Markdown for an Octalysis Diagnostic Report.
 */
export function buildAnalysisMarkdown(result: Omit<AnalyzeCourseResult, 'markdown_report'>): string {
  const today = result.analyzed_at.slice(0, 10);
  const ev = result.evaluation;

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
    .map(
      (w, idx) => `### 建議 ${idx + 1}｜強化 ${w.target_drives.map((d) => `\`[${d}]\``).join(' ')}：${w.title}
- **Before（原課程設計）**：${w.before}
- **After（遊戲化微調方案）**：${w.after}
- **預期效果與低負擔落地提醒**：${w.impact_note}`,
    )
    .join('\n\n');

  return `---
categories:
  - "[[Campus]]"
  - "[[Gamification]]"
type:
  - "[[八爪課程診斷]]"
created: ${today}
updated: ${today}
target_course: ${quoteYaml(result.course_title)}
grade: ${result.grade ?? ''}
periods: ${result.periods ?? ''}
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
octalysis_cd8: ${ev.scores.CD8}
description: ${quoteYaml(result.executive_summary)}
tags:
  - campus/gamification
  - campus/octalysis-review
---

# 【八爪診斷報告】${result.course_title}

> 分析引擎：**我愛玩・遊戲化課程設計室**（周郁凱 Octalysis 八角框架 × 國小教育版校準）

## 一、總體體檢儀表板

- **八角總分**：\`${ev.octalysis_score} / 800\`（國小加權 **${ev.score_100} / 100 分** · \`${ev.tier.grade} 級｜${ev.tier.label}\`）
- **白帽 vs. 黑帽**：白帽 \`${ev.white_hat_ratio}%\` ／ 黑帽 \`${ev.black_hat_ratio}%\`（${ev.health_badge}）
- **內在（右腦）vs. 外在（左腦）**：內在 \`${ev.intrinsic_ratio}%\` ／ 外在 \`${ev.extrinsic_ratio}%\`
- **總評摘要**：${result.executive_summary}
${ev.alerts.length > 0 ? ev.alerts.map((a) => `- ⚠️ ${a.message}`).join('\n') : '- ✅ 動機結構健康，無黑帽過重或淺層 PBL 陷阱警示'}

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

${quickWinsSection}
`;
}
