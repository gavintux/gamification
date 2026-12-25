import { useMemo, useState } from 'react';
import {
  OCTALYSIS_RUBRIC,
  SCHOOL_PROFILE_PRESETS,
  validateCourseParams,
  type GamificationThemeId,
  type GeneratedCoursePlan,
  type SchoolProfilePreset,
} from '@octalysis/shared';
import {
  AlertTriangle,
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Loader2,
  Printer,
  SearchCheck,
  Sparkles,
} from 'lucide-react';
import {
  downloadTextFile,
  generateCourseApi,
  openInObsidian,
  type AccessCredentials,
} from '../lib/api.js';
import { OctalysisRadar } from './OctalysisRadar.js';

interface Props {
  credentials: AccessCredentials;
  onRequireAuth: () => void;
  plan: GeneratedCoursePlan | null;
  onPlan: (plan: GeneratedCoursePlan) => void;
  onSendToAnalyzer: (title: string, markdown: string) => void;
}

const UPPER_SUBJECTS = ['自然', '社會', '國語', '數學', '藝術', '綜合', '健體', '英語', '資訊'];
const LOWER_SUBJECTS = ['生活', '國語', '數學', '健體', '資訊'];

const QUICK_INSPIRATIONS = [
  { title: '憲明森呼吸・小小生態偵探', periods: 20, grade: 5, theme: 'expedition' as GamificationThemeId },
  { title: '天送埤時光解謎小隊', periods: 20, grade: 4, theme: 'mystery' as GamificationThemeId },
  { title: '校園大樹好朋友探險記', periods: 20, grade: 2, theme: 'expedition' as GamificationThemeId },
  { title: '三星蔥田小小策展師', periods: 20, grade: 6, theme: 'community' as GamificationThemeId },
];

export function GeneratorTab({
  credentials,
  onRequireAuth,
  plan,
  onPlan,
  onSendToAnalyzer,
}: Props) {
  const [title, setTitle] = useState('');
  const [periods, setPeriods] = useState<number>(20);
  const [weeks, setWeeks] = useState<number>(20);
  const [grade, setGrade] = useState<number>(5);
  const [semester, setSemester] = useState<string>('上');
  const [theme, setTheme] = useState<GamificationThemeId>('expedition');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [elasticCategory, setElasticCategory] = useState('統整性主題/專題/議題探究');
  const [issues, setIssues] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [presetId, setPresetId] = useState<string>(SCHOOL_PROFILE_PRESETS[0].id);
  const [schoolProfile, setSchoolProfile] = useState<SchoolProfilePreset>(SCHOOL_PROFILE_PRESETS[0]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const liveCheck = useMemo(() => {
    try {
      return validateCourseParams({
        title: title || '範例課程',
        grade,
        periods,
        weeks,
        semester,
        subjects: selectedSubjects,
        elastic_category: elasticCategory,
        theme,
      });
    } catch {
      return null;
    }
  }, [title, grade, periods, weeks, semester, selectedSubjects, elasticCategory, theme]);

  const subjectChoices = grade <= 2 ? LOWER_SUBJECTS : UPPER_SUBJECTS;

  const handleSelectPreset = (id: string) => {
    setPresetId(id);
    const found = SCHOOL_PROFILE_PRESETS.find((p) => p.id === id);
    if (found) setSchoolProfile({ ...found });
  };

  const toggleSubject = (s: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s],
    );
  };

  const handleGenerate = async () => {
    if (title.trim().length < 2) {
      setError('請先輸入課程名稱（或點選上方靈感按鈕快速試跑）。');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const generated = await generateCourseApi(credentials, {
        title: title.trim(),
        grade,
        periods,
        weeks,
        semester,
        subjects: selectedSubjects.length > 0 ? selectedSubjects : undefined,
        elastic_category: elasticCategory,
        theme,
        issues: issues.trim() || undefined,
        school_profile: schoolProfile,
      });
      onPlan(generated);
    } catch (err) {
      const e = err as Error & { code?: string; status?: number };
      if (e.status === 401 || e.code === 'AUTH_REQUIRED') onRequireAuth();
      setError(e.message || '校訂課程生成失敗');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-8">
      {/* 3-Parameter Primary Form */}
      <section className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 sm:p-8 no-print">
        <div className="mb-5">
          <h2 className="text-xl font-bold text-emerald-950">
            02｜輸入 3 個核心參數，生成「108 校訂合規 × 八爪遊戲化」課程計畫
          </h2>
          <p className="text-sm text-stone-500 mt-1">
            後端直接檢索教育部 108 國小精煉課綱 JSON（零幻覺不杜撰編碼），自動依年段檢核表 4 節數與低年級《生活課程》規範。
          </p>
        </div>

        {/* Quick Inspiration Chips */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <span className="text-xs font-bold text-stone-400">快速試跑靈感：</span>
          {QUICK_INSPIRATIONS.map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => {
                setTitle(item.title);
                setPeriods(item.periods);
                setGrade(item.grade);
                setTheme(item.theme);
                setSelectedSubjects([]);
                setError(null);
              }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/80 hover:bg-emerald-100 transition-colors cursor-pointer"
            >
              {item.title}（{item.grade}年級・{item.periods}節）
            </button>
          ))}
        </div>

        {/* Primary 3 Fields */}
        <div className="grid md:grid-cols-12 gap-4">
          <div className="md:col-span-6">
            <label className="block text-sm font-bold text-stone-700 mb-1.5">
              ① 課程名稱 <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：憲明森呼吸・小小生態偵探"
              className="w-full rounded-2xl border border-stone-300 px-4 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-sm font-bold text-stone-700 mb-1.5">
              ② 總節數 <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                type="number"
                min={2}
                max={120}
                value={periods}
                onChange={(e) => setPeriods(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-2xl border border-stone-300 px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <span className="absolute right-3.5 top-3 text-xs font-semibold text-stone-400">
                節（{periods * 40} 分鐘）
              </span>
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="block text-sm font-bold text-stone-700 mb-1.5">
              ③ 實施年級 <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-6 gap-1">
              {[1, 2, 3, 4, 5, 6].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setGrade(g);
                    setSelectedSubjects([]);
                  }}
                  className={`py-2.5 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
                    grade === g
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live MOE 108 Table 4 Feedback Strip */}
        {liveCheck && (
          <div
            className={`mt-4 rounded-2xl px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
              liveCheck.passed
                ? 'bg-emerald-50/80 border border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border border-amber-300 text-amber-900'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 font-medium">
              <BookOpenCheck size={15} className="shrink-0" />
              <span>
                {liveCheck.stage}（108 總綱表 4 彈性法定範圍：<strong>{liveCheck.statutory_elastic_range}</strong>）
              </span>
              <span>·</span>
              <span>
                換算每週 <strong>{liveCheck.weekly_periods}</strong> 節 × {liveCheck.weeks} 週
              </span>
              {liveCheck.force_life_domain && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-200/70 text-emerald-950 font-bold">
                  低年級已鎖定對應《生活課程》
                </span>
              )}
            </div>
            {liveCheck.warnings.map((w, i) => (
              <span key={i} className="text-amber-800 font-semibold">
                ⚠️ {w}
              </span>
            ))}
          </div>
        )}

        {/* Expandable Advanced Options */}
        <div className="mt-5 border-t border-stone-100 pt-4">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-600 hover:text-emerald-800 cursor-pointer"
          >
            {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            進階設定（學校願景與擁有者習氣、遊戲化風格、跨領域科目）
            <span className="text-xs font-normal text-stone-400">
              目前預設：{schoolProfile.school_name} ／ {OCTALYSIS_RUBRIC.gamification_themes.find((t) => t.id === theme)?.name_zh}
            </span>
          </button>

          {showAdvanced && (
            <div className="mt-4 space-y-5 rounded-2xl bg-stone-50/80 border border-stone-200/80 p-5">
              {/* Gamification Theme Cards */}
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-2">遊戲化主線風格</label>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {OCTALYSIS_RUBRIC.gamification_themes.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      className={`text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                        theme === t.id
                          ? 'bg-emerald-50 border-emerald-500 shadow-xs'
                          : 'bg-white border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <div className="font-bold text-xs text-stone-900">{t.name_zh}</div>
                      <p className="text-[11px] text-stone-500 mt-1 leading-snug">{t.tagline}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Subjects, Weeks, Semester, Category */}
              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1.5">
                    跨領域科目（留空自動推薦）
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {subjectChoices.map((s) => {
                      const active = selectedSubjects.includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => toggleSubject(s)}
                          className={`px-2.5 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? 'bg-emerald-700 text-white'
                              : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
                          }`}
                        >
                          {s}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">實施週數</label>
                    <input
                      type="number"
                      min={1}
                      max={40}
                      value={weeks}
                      onChange={(e) => setWeeks(Math.max(1, Number(e.target.value) || 20))}
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">學期</label>
                    <select
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="上">上學期</option>
                      <option value="下">下學期</option>
                      <option value="全學年">全學年</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    彈性學習類別與融入議題
                  </label>
                  <select
                    value={elasticCategory}
                    onChange={(e) => setElasticCategory(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs mb-2"
                  >
                    <option value="統整性主題/專題/議題探究">統整性主題／專題／議題探究</option>
                    <option value="社團活動與技藝">社團活動與技藝</option>
                    <option value="特殊需求領域">特殊需求領域</option>
                    <option value="其他類">其他類</option>
                  </select>
                  <input
                    type="text"
                    value={issues}
                    onChange={(e) => setIssues(e.target.value)}
                    placeholder="選填融入議題，如：戶外、環境、閱讀"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              {/* School Profile & Owner Style */}
              <div className="space-y-3 pt-2 border-t border-stone-200/80">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-stone-700">
                    學校願景與擁有者教育習氣（外校研習老師可自由切換或修改）
                  </label>
                  <select
                    value={presetId}
                    onChange={(e) => handleSelectPreset(e.target.value)}
                    className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold"
                  >
                    {SCHOOL_PROFILE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={schoolProfile.school_name}
                    onChange={(e) =>
                      setSchoolProfile((p) => ({ ...p, school_name: e.target.value }))
                    }
                    placeholder="學校名稱"
                    className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={schoolProfile.school_vision.join('、')}
                    onChange={(e) =>
                      setSchoolProfile((p) => ({
                        ...p,
                        school_vision: e.target.value
                          .split(/[、,，\s]+/)
                          .map((s) => s.trim())
                          .filter(Boolean),
                      }))
                    }
                    placeholder="學校願景關鍵詞（以頓號分隔）"
                    className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  value={schoolProfile.local_resources}
                  onChange={(e) =>
                    setSchoolProfile((p) => ({ ...p, local_resources: e.target.value }))
                  }
                  placeholder="在地社區與校園特色資源"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                />
                <textarea
                  rows={2}
                  value={schoolProfile.philosophy_note}
                  onChange={(e) =>
                    setSchoolProfile((p) => ({ ...p, philosophy_note: e.target.value }))
                  }
                  placeholder="擁有者教學理念與語氣風格"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 flex items-start gap-2">
            <AlertTriangle size={17} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-emerald-700 text-white font-bold text-sm hover:bg-emerald-800 disabled:opacity-50 shadow-md shadow-emerald-700/20 transition-all cursor-pointer"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
            {loading ? '正檢索 108 課綱並編寫遊戲化校訂課程（約 15–30 秒）…' : '生成遊戲化校訂課程計畫'}
          </button>
        </div>
      </section>

      {/* Generated Course Plan Display */}
      {plan && (
        <div className="space-y-6">
          {/* Hero Header + Export Actions */}
          <section className="bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white rounded-3xl p-6 sm:p-8 shadow-lg">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-emerald-100 text-xs font-bold mb-2">
                  <span>國小 {plan.params.grade} 年級（{plan.params.semester}）</span>
                  <span>·</span>
                  <span>
                    {plan.params.periods} 節（{plan.params.duration_minutes} 分鐘）
                  </span>
                  <span>·</span>
                  <span>{plan.params.gamification_theme.name_zh}</span>
                  <span>·</span>
                  <span>✅ 108 課綱零幻覺查證</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold">{plan.params.title}</h2>
                <p className="text-emerald-100/90 text-sm mt-2 max-w-3xl leading-relaxed">
                  <strong>核心大概念（Big Idea）：</strong>
                  {plan.ubd.big_idea}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 no-print">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `${plan.params.grade}年級_${plan.params.title}_遊戲化校訂課程.md`,
                      plan.markdown,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-emerald-950 font-bold text-xs hover:bg-emerald-50 cursor-pointer"
                >
                  <Download size={14} />
                  下載 Campus .md
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openInObsidian(
                      `${plan.params.grade}年級_${plan.params.title}_遊戲化校訂課程`,
                      plan.markdown,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 text-white font-bold text-xs hover:bg-white/25 cursor-pointer"
                >
                  🟣 傳送至 Obsidian
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(plan.markdown)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 text-white font-bold text-xs hover:bg-white/25 cursor-pointer"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? '已複製' : '複製 MD'}
                </button>
                <button
                  type="button"
                  onClick={() => onSendToAnalyzer(plan.params.title, plan.markdown)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400/25 text-amber-100 font-bold text-xs hover:bg-amber-400/35 cursor-pointer"
                >
                  <SearchCheck size={14} />
                  送去 01 深度體檢
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 text-white font-bold text-xs hover:bg-white/25 cursor-pointer"
                >
                  <Printer size={14} />
                  列印
                </button>
              </div>
            </div>
          </section>

          {/* Worldview + Auto Self-Check Octalysis Radar */}
          <section className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-4">
                <h3 className="text-lg font-bold text-emerald-950">🎮 遊戲化世界觀與校本理念</h3>
                <p className="text-sm text-stone-700 leading-relaxed">{plan.design_rationale}</p>
                <div className="grid gap-3">
                  <div className="rounded-2xl bg-emerald-50/70 p-3.5 text-sm">
                    <span className="text-xs font-bold text-emerald-800 block mb-0.5">
                      🚀 啟動事件（Story Hook）
                    </span>
                    <p className="text-emerald-950">{plan.worldview.story_hook}</p>
                  </div>
                  <div className="rounded-2xl bg-amber-50/70 p-3.5 text-sm">
                    <span className="text-xs font-bold text-amber-800 block mb-0.5">
                      🦸 學生英雄角色（CD1）
                    </span>
                    <p className="text-amber-950">{plan.worldview.hero_role}</p>
                  </div>
                  <div className="rounded-2xl bg-sky-50/70 p-3.5 text-sm">
                    <span className="text-xs font-bold text-sky-800 block mb-0.5">
                      🎒 貫穿專屬載體（CD4）
                    </span>
                    <p className="text-sky-950">{plan.worldview.signature_artifact}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-3">
                <h3 className="text-base font-bold text-emerald-950">🐙 八爪動機佈局藍圖</h3>
                <p className="text-xs text-stone-700 leading-relaxed">
                  <strong>白帽主引擎（CD1/2/3）：</strong>
                  {plan.octalysis_blueprint.white_hat_engine}
                </p>
                <p className="text-xs text-stone-700 leading-relaxed">
                  <strong>所有權與合作（CD4/5）：</strong>
                  {plan.octalysis_blueprint.ownership_social}
                </p>
                <p className="text-xs text-stone-700 leading-relaxed">
                  <strong>好奇彩蛋與守護防線（CD6/7/8）：</strong>
                  {plan.octalysis_blueprint.curiosity_guardrail}
                </p>
              </div>
            </div>

            <div className="lg:col-span-6">
              <OctalysisRadar
                evaluation={plan.self_check}
                title={`${plan.params.title}｜自動八爪自檢`}
              />
            </div>
          </section>

          {/* MOE 108 Verified Curriculum */}
          <section className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6">
            <h3 className="text-lg font-bold text-emerald-950 mb-4">
              📚 108 課綱核心素養、學習重點與議題融入（已查證原文）
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <tbody className="divide-y divide-stone-100">
                  <tr>
                    <td className="py-3 pr-4 font-bold text-stone-700 w-40 align-top">總綱核心素養</td>
                    <td className="py-3 text-stone-700 space-y-1">
                      {plan.curriculum.general_core.map((c, i) => (
                        <div key={i}>• {c}</div>
                      ))}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold text-stone-700 align-top">跨領域核心素養</td>
                    <td className="py-3 text-stone-700 space-y-1">
                      {plan.curriculum.subject_core.map((c, i) => (
                        <div key={i}>• {c}</div>
                      ))}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold text-stone-700 align-top">學習表現</td>
                    <td className="py-3 text-stone-700 space-y-1">
                      {plan.curriculum.learning_performance.map((c, i) => (
                        <div key={i}>• {c}</div>
                      ))}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold text-stone-700 align-top">學習內容</td>
                    <td className="py-3 text-stone-700 space-y-1">
                      {plan.curriculum.learning_content.map((c, i) => (
                        <div key={i}>• {c}</div>
                      ))}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold text-stone-700 align-top">議題融入實質內涵</td>
                    <td className="py-3 text-stone-700 space-y-1">
                      {plan.curriculum.integrated_issues.map((c, i) => (
                        <div key={i}>• {c}</div>
                      ))}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Weekly Mission Schedule */}
          <section className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6">
            <h3 className="text-lg font-bold text-emerald-950 mb-4">
              🗺️ 學期任務關卡進度總表（共 {plan.params.weeks} 週・{plan.params.periods} 節）
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-emerald-50 text-emerald-900">
                    <th className="p-3 text-left rounded-tl-xl">週次／階段</th>
                    <th className="p-3 text-left">關卡任務與活動</th>
                    <th className="p-3 text-left">八爪標籤</th>
                    <th className="p-3 text-left">場域資源</th>
                    <th className="p-3 text-left rounded-tr-xl">階段產出與評量</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {plan.weekly_schedule.map((row, idx) => (
                    <tr key={idx} className="hover:bg-stone-50/70">
                      <td className="p-3 align-top whitespace-nowrap">
                        <div className="font-bold text-stone-900">{row.weeks_label}</div>
                        <div className="text-xs text-emerald-700">{row.journey_phase}</div>
                      </td>
                      <td className="p-3 align-top">
                        <div className="font-bold text-stone-900 mb-1">{row.mission_title}</div>
                        <p className="text-stone-600 leading-relaxed">{row.activities}</p>
                      </td>
                      <td className="p-3 align-top whitespace-nowrap">
                        <div className="flex flex-wrap gap-1">
                          {row.drive_tags.map((d) => (
                            <span
                              key={d}
                              className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold"
                            >
                              {d}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-3 align-top text-stone-600">{row.venue_resources}</td>
                      <td className="p-3 align-top text-stone-700 font-medium">{row.assessment_output}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* GRASPS & Rubrics & Low-prep Props */}
          <section className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-3">
              <h3 className="text-lg font-bold text-emerald-950">🏆 終極共創任務（GRASPS）</h3>
              <dl className="text-sm space-y-2">
                <div>
                  <dt className="text-xs font-bold text-stone-400">目標（Goal）</dt>
                  <dd className="text-stone-700">{plan.grasps.goal}</dd>
                </div>
                <div>
                  <dt className="text-xs font-bold text-stone-400">角色（Role）× 真實觀眾（Audience）</dt>
                  <dd className="text-stone-700">
                    {plan.grasps.role} → 對象：{plan.grasps.audience}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-bold text-stone-400">真實情境（Situation）</dt>
                  <dd className="text-stone-700">{plan.grasps.situation}</dd>
                </div>
                <div>
                  <dt className="text-xs font-bold text-stone-400">成品展現（Product）</dt>
                  <dd className="text-stone-700">{plan.grasps.product}</dd>
                </div>
                <div>
                  <dt className="text-xs font-bold text-stone-400">成功標準（Standards）</dt>
                  <dd className="text-stone-700">{plan.grasps.standards}</dd>
                </div>
              </dl>

              <div className="pt-3 border-t border-stone-100 space-y-2 text-xs text-stone-600">
                <div className="font-bold text-stone-800">🧰 極簡低負擔遊戲道具</div>
                <div className="flex flex-wrap gap-1.5">
                  {plan.minimal_props.map((p, i) => (
                    <span key={i} className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 font-medium">
                      {p}
                    </span>
                  ))}
                </div>
                <p>
                  <strong>安全與資源：</strong>
                  {plan.safety_and_resources}
                </p>
                <p>
                  <strong>差異化鷹架：</strong>
                  {plan.differentiation_note}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6">
              <h3 className="text-lg font-bold text-emerald-950 mb-4">🎖️ 成長型評量規準（Rubrics）</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-amber-50 text-amber-950">
                      <th className="p-3 text-left rounded-tl-xl">評量向度</th>
                      <th className="p-3 text-left">🥇 金牌（3 分）</th>
                      <th className="p-3 text-left">🥈 銀牌（2 分）</th>
                      <th className="p-3 text-left rounded-tr-xl">🥉 銅牌（1 分）</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {plan.rubrics.map((r, i) => (
                      <tr key={i}>
                        <td className="p-3 font-bold text-stone-800 align-top">{r.dimension}</td>
                        <td className="p-3 text-stone-700 align-top">{r.gold}</td>
                        <td className="p-3 text-stone-600 align-top">{r.silver}</td>
                        <td className="p-3 text-stone-500 align-top">{r.bronze}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
