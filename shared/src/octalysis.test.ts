import { describe, expect, it } from 'vitest';
import {
  buildCampusCourseMarkdown,
  evaluateOctalysis,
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
});
