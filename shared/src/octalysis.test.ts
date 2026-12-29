import { describe, expect, it } from 'vitest';
import {
  SCHOOL_PROFILE_PRESETS,
  buildAnalysisMarkdown,
  buildCampusCourseMarkdown,
  buildOdtBytes,
  buildPlainTextCourse,
  buildPrintableHtmlDocument,
  buildWordHtmlDocument,
  evaluateContextAlerts,
  evaluateOctalysis,
  getDeepEcologyGradeAxis,
  normalizeDeepEcologyDiagnosis,
  normalizeFlowDiagnosis,
  parseObsidianMarkdown,
  validateCourseParams,
} from './index.js';

describe('Octalysis Shared Engine (parity with Python octalysis_tool.py)', () => {
  it('computes A-tier balanced white-hat course accurately', () => {
    const res = evaluateOctalysis({
      CD1: 8,
      CD2: 8,
      CD3: 7,
      CD4: 7,
      CD5: 8,
      CD6: 5,
      CD7: 8,
      CD8: 3,
    });
    expect(res.octalysis_score).toBe(388);
    expect(res.score_100).toBe(77.4);
    expect(res.tier.grade).toBe('A');
    expect(res.white_hat_ratio).toBe(59);
    expect(res.alerts).toHaveLength(0);
  });

  it('computes S-tier exemplary course accurately', () => {
    const res = evaluateOctalysis({
      CD1: 9,
      CD2: 9,
      CD3: 8,
      CD4: 8,
      CD5: 9,
      CD6: 6,
      CD7: 9,
      CD8: 3,
    });
    expect(res.octalysis_score).toBe(497);
    expect(res.score_100).toBe(87.2);
    expect(res.tier.grade).toBe('S');
    expect(res.health_badge).toContain('🟢');
  });

  it('flags black-hat heavy, CD8 high, extrinsic heavy, and PBL trap', () => {
    const res = evaluateOctalysis({
      CD1: 2,
      CD2: 8,
      CD3: 2,
      CD4: 3,
      CD5: 2,
      CD6: 7,
      CD7: 3,
      CD8: 8,
    });
    expect(res.octalysis_score).toBe(207);
    expect(res.score_100).toBe(36.8);
    expect(res.health_badge).toContain('🔴');
    const codes = res.alerts.map((a) => a.code);
    expect(codes).toContain('BLACK_HAT_HEAVY');
    expect(codes).toContain('CD8_HIGH');
    expect(codes).toContain('PBL_TRAP');
    expect(codes).toContain('EXTRINSIC_HEAVY');
  });

  it('enforces Grade 1-2 Life domain mapping and Table 4 statutory limits', () => {
    const ok = validateCourseParams({
      title: '校園植物小偵探',
      grade: 2,
      periods: 20,
      subjects: ['自然', '社會', '國語'],
    });
    expect(ok.subjects).toEqual(['生活', '國語']);
    expect(ok.force_life_domain).toBe(true);
    expect(ok.passed).toBe(true);
    expect(ok.duration_minutes).toBe(800);

    const overflow = validateCourseParams({
      title: '超載課程',
      grade: 2,
      weekly_periods: 5,
    });
    expect(overflow.passed).toBe(false);
  });

  it('parses Obsidian YAML frontmatter and generates campus-compatible markdown', () => {
    const parsed = parseObsidianMarkdown('---\nunit: 測試單元\ngrade: 5\nperiods: 20\n---\n# 標題\n內容');
    expect(parsed.title).toBe('測試單元');
    expect(parsed.grade).toBe(5);
    expect(parsed.periods).toBe(20);

    const params = validateCourseParams({ title: '憲明森呼吸', grade: 5, periods: 20 });
    const sc = evaluateOctalysis({ CD1: 9, CD2: 8, CD3: 8, CD4: 8, CD5: 9, CD6: 5, CD7: 8, CD8: 3 });
    const md = buildCampusCourseMarkdown({
      params,
      school_name: '宜蘭縣憲明國小',
      school_vision: ['活力憲明'],
      design_rationale: '結合在地森林資源',
      student_analysis: '五年級學生具備觀察力',
      worldview: { story_hook: '委託信', hero_role: '森林偵探', signature_artifact: '探險護照' },
      curriculum: {
        general_core: ['A2 系統思考與解決問題'],
        subject_core: ['自-E-A2'],
        learning_performance: ['ti-Ⅲ-1'],
        learning_content: ['INb-Ⅲ-1'],
        integrated_issues: ['戶E2'],
      },
      ubd: {
        big_idea: '生態是共生的網路',
        essential_questions: ['樹木如何養活整個校園？'],
        objectives: { cognitive: '認識生態', skills: '記錄觀察', affective: '尊重自然' },
      },
      octalysis_blueprint: {
        white_hat_engine: '真實守護使命',
        ownership_social: '小隊基地與護照',
        curiosity_guardrail: '神秘線索卡',
      },
      weekly_schedule: [
        {
          weeks_label: '第 1–4 週',
          journey_phase: '探索與入門',
          mission_title: '收到大樹委託信',
          activities: '校園踏查與分組命名',
          drive_tags: ['CD1', 'CD7'],
          venue_resources: '校園大樹區',
          assessment_output: '護照封面',
        },
      ],
      grasps: {
        goal: '完成校園生態導覽',
        role: '生態解說員',
        audience: '低年級學弟妹',
        situation: '校園生態日',
        product: '立體導覽地圖',
        standards: '準確且生動',
      },
      rubrics: [{ dimension: '探究深度', gold: '深入觀察', silver: '完成觀察', bronze: '需協助' }],
      minimal_props: ['探險護照'],
      safety_and_resources: '注意防蚊與樹下安全',
      differentiation_note: '提供觀察鷹架卡',
      self_check: sc,
      generated_at: '2026-12-25T12:00:00+08:00',
    });
    expect(md).toContain('octalysis_score: 452');
    expect(md).toContain('campus/school-based');
    expect(md).toContain('【遊戲化校訂課程】憲明森呼吸');
  });

  it('normalizes Flow Learning and Deep Ecology lenses and exports them to Markdown', () => {
    expect(getDeepEcologyGradeAxis(2).band).toBe('lower');
    expect(getDeepEcologyGradeAxis(4).band).toBe('middle');
    expect(getDeepEcologyGradeAxis(6).band).toBe('upper');

    const xianmingPreset = SCHOOL_PROFILE_PRESETS.find((p) => p.id === 'xianming')!;
    const params = validateCourseParams({
      title: '攀樹初體驗',
      grade: 4,
      periods: 2,
      weeks: 1,
      lenses: { flow_learning: true, deep_ecology: true },
      school_profile: xianmingPreset,
    });
    expect(params.lenses).toEqual({ flow_learning: true, deep_ecology: true });

    // Default lenses across modes: flow_learning=true, deep_ecology=false (user opts in by topic)
    const defaultLensParams = validateCourseParams({
      title: '數學分數探險',
      course_type: 'mandated',
      grade: 4,
      publisher: '康軒',
      periods: 1,
      subjects: ['數學'],
    });
    expect(defaultLensParams.lenses).toEqual({ flow_learning: true, deep_ecology: false });
    expect(defaultLensParams.publisher).toBe('康軒');
    expect(defaultLensParams.is_open_class).toBe(true);
    expect(defaultLensParams.uses_moe_108).toBe(true);
    expect(defaultLensParams.duration_minutes).toBe(40);
    expect(defaultLensParams.passed).toBe(true);

    const flow = normalizeFlowDiagnosis({
      overall_status: 'green',
      rhythm_summary: '動靜切換流暢，具備 30 秒靜心沉浸。',
      five_principles_check: '落實五感問候與先體驗再分享。',
      stages: [
        { stage: 'awaken', status: 'green', energy_note: '五感問候開啟好奇', observation: '摸樹皮聞泥土' },
        { stage: 'focus', status: 'green', energy_note: '裝備互檢收斂專注', observation: 'Buddy 檢查' },
        { stage: 'direct_experience', status: 'green', energy_note: '樹上 30 秒靜心', observation: '安靜感受風聲' },
        { stage: 'share_inspiration', status: 'green', energy_note: '樹下圓圈分享', observation: '雙手貼樹道謝' },
      ],
      traps: [{ code: 'INVALID_CODE', label: 'ignored', detail: 'ignored' }],
    });
    expect(flow?.stages).toHaveLength(4);
    expect(flow?.traps).toHaveLength(0);

    const eco = normalizeDeepEcologyDiagnosis(
      {
        stance: 'deep_ecology',
        elements_detected: ['equality', 'symbiosis', 'unknown_key'],
        tension_alerts: [],
      },
      4,
    );
    expect(eco?.stance).toBe('deep_ecology');
    expect(eco?.elements_detected).toEqual(['equality', 'symbiosis']);

    const ev = evaluateOctalysis({ CD1: 9, CD2: 8, CD3: 8, CD4: 7, CD5: 9, CD6: 5, CD7: 8, CD8: 3 });
    const reportMd = buildAnalysisMarkdown({
      course_title: '攀樹初體驗',
      grade: 4,
      periods: 2,
      lenses: { flow_learning: true, deep_ecology: true },
      executive_summary: '三軸並進的典範課程',
      evaluation: ev,
      drive_analyses: [],
      player_journey: [],
      flow_diagnosis: flow,
      deep_ecology_diagnosis: eco,
      quick_wins: [
        {
          id: 'win-1',
          title: '延長樹下靜心留白',
          lens: 'flow',
          target_drives: ['CD1'],
          before: '下樹後立即收拾',
          after: '下樹後靜默 15 秒再分享',
          impact_note: '強化直接體驗沉澱',
        },
      ],
      analyzed_at: '2026-12-28T11:30:00+08:00',
    });
    expect(reportMd).toContain('flow_rhythm_status: "green"');
    expect(reportMd).toContain('deep_ecology_stance: "deep_ecology"');
    expect(reportMd).toContain('心流學習法四階段節奏診斷');
    expect(reportMd).toContain('深層生態學價值透鏡診斷');
    expect(reportMd).toContain('`心流節奏`');
  });

  it('supports club, teacher_workshop, and senior_learning modes with tailored guardrails and markdown', () => {
    const club = validateCourseParams({
      title: '校園童軍探險社',
      course_type: 'club',
      periods: 16,
      audience: '國小 3–6 年級混齡',
    });
    expect(club.uses_moe_108).toBe(false);
    expect(club.lenses).toEqual({ flow_learning: true, deep_ecology: false });
    expect(club.duration_minutes).toBe(640);

    const workshop = validateCourseParams({
      title: 'AI 與遊戲化共備工作坊',
      course_type: 'teacher_workshop',
      duration_hours: 3,
      sessions: 1,
      theme: 'salon',
    });
    expect(workshop.uses_moe_108).toBe(false);
    expect(workshop.duration_minutes).toBe(180);
    expect(workshop.gamification_theme.id).toBe('salon');
    expect(workshop.time_summary).toContain('3 小時');

    const senior = validateCourseParams({
      title: '三星阿公阿嬤的植物記憶茶會',
      course_type: 'senior_learning',
      session_minutes: 90,
      sessions: 1,
      theme: 'contemplative',
      lenses: { deep_ecology: true },
    });
    expect(senior.uses_moe_108).toBe(false);
    expect(senior.duration_minutes).toBe(90);
    expect(senior.gamification_theme.id).toBe('contemplative');
    expect(senior.lenses).toEqual({ flow_learning: true, deep_ecology: true });

    const seniorAlerts = evaluateContextAlerts(
      { CD1: 8, CD2: 5, CD3: 6, CD4: 7, CD5: 8, CD6: 7, CD7: 5, CD8: 5 },
      'senior_learning',
    );
    expect(seniorAlerts.length).toBe(2);
    expect(seniorAlerts[0].code).toBe('SENIOR_PRESSURE');

    const workshopAlerts = evaluateContextAlerts(
      { CD1: 6, CD2: 8, CD3: 3, CD4: 5, CD5: 6, CD6: 4, CD7: 5, CD8: 5 },
      'teacher_workshop',
    );
    expect(workshopAlerts.length).toBe(2);
    expect(workshopAlerts[0].code).toBe('ADULT_INFANTILIZATION');

    const sc = evaluateOctalysis({ CD1: 9, CD2: 6, CD3: 8, CD4: 8, CD5: 9, CD6: 2, CD7: 6, CD8: 1 });
    const seniorMd = buildCampusCourseMarkdown({
      params: senior,
      school_name: '三星樂齡學習中心',
      school_vision: ['活躍老化', '世代共融'],
      design_rationale: '連結在地植物記憶',
      student_analysis: '社區長輩擁有豐富農耕與生活智慧',
      worldview: { story_hook: '懷舊茶會', hero_role: '植物記憶說書人', signature_artifact: '植物故事小卡' },
      curriculum: {
        general_core: ['活躍老化與生命尊嚴'],
        subject_core: ['感官活化與記憶連結'],
        learning_performance: ['樂於分享在地植物故事'],
        learning_content: ['三星香草與老樹記憶'],
        integrated_issues: ['自然療癒與代間共融'],
      },
      ubd: {
        big_idea: '每一株植物都藏著人與土地的記憶',
        essential_questions: ['哪一種植物最像您年輕時的家？'],
        objectives: { cognitive: '喚起植物記憶', skills: '手作香草茶包', affective: '感受陪伴與尊嚴' },
      },
      octalysis_blueprint: {
        white_hat_engine: '生命故事傳承與優雅創作',
        ownership_social: '帶回家的紀念茶包與茶敘圍坐',
        curiosity_guardrail: '零計時壓力、零答錯尷尬',
      },
      weekly_schedule: [
        {
          weeks_label: "00'–15'",
          journey_phase: '探索與入門',
          mission_title: '聞香識老友',
          activities: '端茶問候、聞香猜植物',
          flow_micro_rhythm: '喚醒熱情：溫暖茶敘五感問候',
          drive_tags: ['CD5', 'CD7'],
          venue_resources: '社區活動中心（無障礙座位）',
          assessment_output: '微笑互動與故事開啟',
        },
      ],
      grasps: {
        goal: '完成一包送給家人的記憶香草茶',
        role: '家鄉植物說書人',
        audience: '同桌夥伴與家人',
        situation: '三星植物記憶茶會',
        product: '手作香草茶與故事小卡',
        standards: '從容愉快並樂於分享',
      },
      rubrics: [{ dimension: '參與與分享', gold: '自在分享故事', silver: '愉快互動', bronze: '安靜聆聽陪伴' }],
      minimal_props: ['大字體植物圖卡', '新鮮香草與棉布茶包'],
      safety_and_resources: '全程坐姿可操作、防跌動線、備妥溫開水',
      differentiation_note: '志工協助手部精細動作',
      reference_sources: [
        { kind: 'file', label: '康軒四年級自然課本_第2單元.pdf' },
        { kind: 'url', label: '教育部教學資源網', url: 'https://example.edu.tw/lesson' },
      ],
      self_check: sc,
      generated_at: '2026-12-28T12:15:00+08:00',
    });
    expect(seniorMd).toContain('【樂齡友善遊戲化課程】三星阿公阿嬤的植物記憶茶會');
    expect(seniorMd).toContain('senior/learning');
    expect(seniorMd).toContain('樂齡友善 3 項檢核');
    expect(seniorMd).toContain('reference_urls:');
    expect(seniorMd).toContain('https://example.edu.tw/lesson');
    expect(seniorMd).toContain('康軒四年級自然課本_第2單元.pdf');

    const samplePlan = {
      params: senior,
      school_name: '三星樂齡學習中心',
      school_vision: ['活躍老化'],
      design_rationale: '連結在地植物記憶',
      student_analysis: '社區長輩擁有豐富農耕智慧',
      plain_summary: {
        why_kids_love_it: '從熟悉的香草味道出發，邊泡茶邊聊年輕時的故事，輕鬆又溫暖。',
        opening_hook_plain: '先聞聞看桌上的香草，猜猜它是哪一種老朋友。',
      },
      worldview: { story_hook: '懷舊茶會', hero_role: '植物記憶說書人', signature_artifact: '植物故事小卡' },
      curriculum: {
        general_core: ['活躍老化與生命尊嚴'],
        subject_core: ['感官活化'],
        learning_performance: ['樂於分享'],
        learning_content: ['香草記憶'],
        integrated_issues: ['自然療癒'],
      },
      ubd: {
        big_idea: '每一株植物都藏著人與土地的記憶',
        essential_questions: ['哪一種植物最像您年輕時的家？'],
        objectives: { cognitive: '喚起記憶', skills: '手作茶包', affective: '感受陪伴' },
      },
      octalysis_blueprint: {
        white_hat_engine: '生命故事傳承',
        ownership_social: '茶敘圍坐',
        curiosity_guardrail: '零計時壓力',
      },
      weekly_schedule: [
        {
          weeks_label: "00'–15'",
          journey_phase: '探索與入門',
          mission_title: '聞香識老友',
          activities: '端茶問候、聞香猜植物',
          teacher_script: '各位大哥大姐，先別急著看答案，閉上眼睛聞聞看這個味道讓您想到誰？',
          classroom_tip: '若長輩較害羞，先請志工示範分享一個小故事暖場。',
          flow_plain_badge: '🔥 暖身破冰',
          drive_tags: ['CD5' as const, 'CD7' as const],
          venue_resources: '社區活動中心',
          assessment_output: '微笑互動',
        },
      ],
      grasps: {
        goal: '完成香草茶包',
        role: '說書人',
        audience: '家人',
        situation: '茶會',
        product: '香草茶',
        standards: '愉快分享',
      },
      rubrics: [{ dimension: '參與', gold: '自在分享', silver: '愉快互動', bronze: '安靜聆聽' }],
      minimal_props: ['大字體圖卡'],
      safety_and_resources: '全程坐姿可操作',
      differentiation_note: '志工協助',
      self_check: sc,
      markdown: seniorMd,
      generated_at: '2026-12-28T12:15:00+08:00',
    };

    const wordDoc = buildWordHtmlDocument(samplePlan, 'teaching');
    expect(wordDoc).toContain('urn:schemas-microsoft-com:office:word');
    expect(wordDoc).toContain('老師可以這樣說');
    expect(wordDoc).toContain('現場小提示');

    const printableHtml = buildPrintableHtmlDocument(samplePlan, 'full');
    expect(printableHtml).toContain('@page { size: A4;');
    expect(printableHtml).toContain('聞香識老友');

    const plainText = buildPlainTextCourse(samplePlan, 'full');
    expect(plainText).toContain('老師可以這樣說');

    const odtBytes = buildOdtBytes(samplePlan, 'full');
    // Standard ZIP signature PK\x03\x04 and first uncompressed entry = mimetype
    expect(odtBytes[0]).toBe(0x50);
    expect(odtBytes[1]).toBe(0x4b);
    expect(odtBytes[2]).toBe(0x03);
    expect(odtBytes[3]).toBe(0x04);
    const odtAscii = new TextDecoder().decode(odtBytes);
    expect(odtAscii).toContain('mimetypeapplication/vnd.oasis.opendocument.text');
    expect(odtAscii).toContain('META-INF/manifest.xml');
    expect(odtAscii).toContain('styles.xml');
    expect(odtAscii).toContain('content.xml');
    expect(odtAscii).toContain('三星阿公阿嬤的植物記憶茶會');
  });
});
