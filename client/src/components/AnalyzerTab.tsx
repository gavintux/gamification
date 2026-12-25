import { useRef, useState } from 'react';
import {
  OCTALYSIS_RUBRIC,
  SAMPLE_LESSON_TEXT,
  type AnalyzeCourseResult,
  type CoreDriveId,
  type UpgradeCourseResult,
} from '@octalysis/shared';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileUp,
  Loader2,
  Printer,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  analyzeCourseApi,
  downloadTextFile,
  openInObsidian,
  upgradeCourseApi,
  uploadAndParseFile,
  type AccessCredentials,
} from '../lib/api.js';
import { OctalysisRadar } from './OctalysisRadar.js';

interface Props {
  credentials: AccessCredentials;
  onRequireAuth: () => void;
  initialText?: string;
  initialTitle?: string;
  result: AnalyzeCourseResult | null;
  onResult: (res: AnalyzeCourseResult) => void;
}

const DRIVES_META = Object.fromEntries(OCTALYSIS_RUBRIC.core_drives.map((d) => [d.id, d]));

export function AnalyzerTab({
  credentials,
  onRequireAuth,
  initialText = '',
  initialTitle = '',
  result,
  onResult,
}: Props) {
  const [courseTitle, setCourseTitle] = useState(initialTitle);
  const [courseText, setCourseText] = useState(initialText);
  const [grade, setGrade] = useState<string>('');
  const [periods, setPeriods] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDrive, setSelectedDrive] = useState<CoreDriveId>('CD1');
  const [checkedWinIds, setCheckedWinIds] = useState<string[]>([]);
  const [upgrading, setUpgrading] = useState(false);
  const [upgradeResult, setUpgradeResult] = useState<UpgradeCourseResult | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const parsed = await uploadAndParseFile(file);
      setCourseTitle(parsed.title || '');
      setCourseText(parsed.text || '');
      if (parsed.grade) setGrade(String(parsed.grade));
      if (parsed.periods) setPeriods(String(parsed.periods));
    } catch (err) {
      setError(err instanceof Error ? err.message : '檔案讀取失敗');
    } finally {
      setUploading(false);
    }
  };

  const handleLoadSample = () => {
    setCourseTitle('攀樹初體驗：換個高度看大樹');
    setGrade('4');
    setPeriods('2');
    setCourseText(SAMPLE_LESSON_TEXT);
    setError(null);
  };

  const handleAnalyze = async () => {
    if (courseText.trim().length < 20) {
      setError('請貼上課程／教案內容（至少 20 字），或直接點選「載入範例教案」體驗。');
      return;
    }
    setLoading(true);
    setError(null);
    setUpgradeResult(null);
    try {
      const res = await analyzeCourseApi(credentials, {
        courseText,
        courseTitle: courseTitle.trim() || undefined,
        grade: grade ? Number(grade) : undefined,
        periods: periods ? Number(periods) : undefined,
      });
      onResult(res);
      setSelectedDrive(res.evaluation.upgrade_priorities[0]?.id ?? 'CD1');
      setCheckedWinIds(res.quick_wins.map((w) => w.id));
    } catch (err) {
      const e = err as Error & { code?: string; status?: number };
      if (e.status === 401 || e.code === 'AUTH_REQUIRED') {
        onRequireAuth();
      }
      setError(e.message || '八爪診斷失敗');
    } finally {
      setLoading(false);
    }
  };

  const handleUpgrade = async () => {
    if (!result || checkedWinIds.length === 0) return;
    setUpgrading(true);
    setError(null);
    try {
      const selectedWins = result.quick_wins.filter((w) => checkedWinIds.includes(w.id));
      const up = await upgradeCourseApi(credentials, {
        originalText: courseText || result.markdown_report,
        beforeScores: result.evaluation.scores,
        selectedWins,
      });
      setUpgradeResult(up);
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) onRequireAuth();
      setError(e.message || '微創升級失敗');
    } finally {
      setUpgrading(false);
    }
  };

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const activeDriveDetail = result?.drive_analyses.find((d) => d.id === selectedDrive);
  const activeDriveMeta = DRIVES_META[selectedDrive];

  return (
    <div className="space-y-8">
      {/* Input Card */}
      <section className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 sm:p-8 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-xl font-bold text-emerald-950">01｜貼上或匯入既有課程，立刻做八爪體檢</h2>
            <p className="text-sm text-stone-500 mt-1">
              支援直接貼上文字，或拖曳／上傳 Obsidian <code className="bg-stone-100 px-1.5 py-0.5 rounded">.md</code>、Word{' '}
              <code className="bg-stone-100 px-1.5 py-0.5 rounded">.docx</code>、純文字檔。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleLoadSample}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
            >
              🌳 載入範例教案（四忠攀樹）
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-stone-100 text-stone-700 hover:bg-stone-200 transition-colors cursor-pointer"
            >
              <FileUp size={15} />
              {uploading ? '解析檔案中…' : '上傳 .md / .docx'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".md,.markdown,.txt,.docx"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 mb-4">
          <input
            type="text"
            value={courseTitle}
            onChange={(e) => setCourseTitle(e.target.value)}
            placeholder="課程名稱（選填，上傳 .md 會自動帶入）"
            className="sm:col-span-1 rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <select
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">實施年級（選填）</option>
            {[1, 2, 3, 4, 5, 6].map((g) => (
              <option key={g} value={g}>
                國小 {g} 年級
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={120}
            value={periods}
            onChange={(e) => setPeriods(e.target.value)}
            placeholder="總節數（選填，如 2 或 20）"
            className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <textarea
          rows={9}
          value={courseText}
          onChange={(e) => setCourseText(e.target.value)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileChange(e.dataTransfer.files?.[0]);
          }}
          placeholder="把您的教案、彈性學習課程計畫或教學活動設計貼在這裡，或直接將 .md / .docx 檔拖曳進來…"
          className="w-full rounded-2xl border border-stone-300 p-4 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50/40"
        />

        {error && (
          <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 flex items-start gap-2">
            <AlertTriangle size={17} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-stone-400">
            目前字數：{courseText.length.toLocaleString()} 字 ｜ 國小白帽健康基準：白帽 ≥ 55%、CD8 維持 2–5 分
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={handleAnalyze}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-700 text-white font-bold text-sm hover:bg-emerald-800 disabled:opacity-50 shadow-md shadow-emerald-700/20 transition-all cursor-pointer"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
            {loading ? '八爪診斷分析中（約 10–20 秒）…' : '開始八爪分析法診斷'}
          </button>
        </div>
      </section>

      {/* Diagnostic Report Output */}
      {result && (
        <div className="space-y-6">
          {/* Header KPI Strip */}
          <section className="bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 text-white rounded-3xl p-6 sm:p-8 shadow-lg">
            <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-emerald-100 text-xs font-bold mb-2">
                  <span>{result.evaluation.health_badge}</span>
                  <span>·</span>
                  <span>
                    {result.evaluation.tier.grade} 級｜{result.evaluation.tier.label}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  {result.course_title}
                </h2>
                <p className="text-emerald-100/90 text-sm mt-2 max-w-3xl leading-relaxed">
                  {result.executive_summary}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 no-print">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(`${result.course_title}_八爪診斷報告.md`, result.markdown_report)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-emerald-950 font-bold text-xs hover:bg-emerald-50 cursor-pointer"
                >
                  <Download size={14} />
                  下載 Obsidian .md
                </button>
                <button
                  type="button"
                  onClick={() => openInObsidian(`${result.course_title}_八爪診斷報告`, result.markdown_report)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 text-white font-bold text-xs hover:bg-white/25 cursor-pointer"
                >
                  🟣 傳送至 Obsidian
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(result.markdown_report)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 text-white font-bold text-xs hover:bg-white/25 cursor-pointer"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? '已複製' : '複製 MD'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 text-white font-bold text-xs hover:bg-white/25 cursor-pointer"
                >
                  <Printer size={14} />
                  列印 / PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white/10 rounded-2xl p-4">
                <div className="text-xs text-emerald-200">國小加權百分制</div>
                <div className="text-3xl font-extrabold mt-1">
                  {result.evaluation.score_100}
                  <span className="text-sm font-medium text-emerald-200 ml-1">/ 100</span>
                </div>
              </div>
              <div className="bg-white/10 rounded-2xl p-4">
                <div className="text-xs text-emerald-200">官方八角總分</div>
                <div className="text-3xl font-extrabold mt-1">
                  {result.evaluation.octalysis_score}
                  <span className="text-sm font-medium text-emerald-200 ml-1">/ 800</span>
                </div>
              </div>
              <div className="bg-white/10 rounded-2xl p-4">
                <div className="text-xs text-emerald-200">白帽 vs. 黑帽</div>
                <div className="text-2xl font-extrabold mt-1">
                  {result.evaluation.white_hat_ratio}%{' '}
                  <span className="text-sm font-normal text-amber-200">
                    / {result.evaluation.black_hat_ratio}%
                  </span>
                </div>
              </div>
              <div className="bg-white/10 rounded-2xl p-4">
                <div className="text-xs text-emerald-200">內在（右腦）vs. 外在</div>
                <div className="text-2xl font-extrabold mt-1">
                  {result.evaluation.intrinsic_ratio}%{' '}
                  <span className="text-sm font-normal text-emerald-200">
                    / {result.evaluation.extrinsic_ratio}%
                  </span>
                </div>
              </div>
            </div>

            {result.evaluation.alerts.length > 0 && (
              <div className="mt-4 space-y-2">
                {result.evaluation.alerts.map((a) => (
                  <div
                    key={a.code}
                    className="rounded-xl bg-amber-400/20 border border-amber-300/40 px-4 py-2.5 text-xs text-amber-50 flex items-start gap-2"
                  >
                    <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-300" />
                    <span>{a.message}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Radar + Interactive Drive Inspector */}
          <section className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7">
              <OctalysisRadar
                evaluation={result.evaluation}
                compareScores={upgradeResult?.after_evaluation.scores}
                title={result.course_title}
                selectedDrive={selectedDrive}
                onSelectDrive={setSelectedDrive}
              />
            </div>

            <div className="lg:col-span-5 bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {result.evaluation.drives.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDrive(d.id)}
                    className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      selectedDrive === d.id
                        ? 'bg-emerald-800 text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    {d.id} ({d.score})
                  </button>
                ))}
              </div>

              {activeDriveMeta && activeDriveDetail && (
                <div className="space-y-3 pt-2 border-t border-stone-100">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                        {activeDriveMeta.id} · {activeDriveMeta.hat === 'white' ? '白帽' : activeDriveMeta.hat === 'black' ? '黑帽' : '平衡'}
                      </span>
                      <h3 className="text-lg font-extrabold text-stone-900">
                        {activeDriveMeta.name_zh}
                      </h3>
                      <p className="text-xs text-stone-400">{activeDriveMeta.name_en}</p>
                    </div>
                    <div className="text-3xl font-black text-emerald-800">
                      {activeDriveDetail.score}
                      <span className="text-sm font-medium text-stone-400">/10</span>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-stone-50 p-3.5 text-sm">
                    <div className="text-xs font-bold text-stone-500 mb-1">📌 原課程證據摘錄</div>
                    <p className="text-stone-700 leading-relaxed">{activeDriveDetail.evidence}</p>
                  </div>
                  <div className="rounded-2xl bg-emerald-50/70 p-3.5 text-sm">
                    <div className="text-xs font-bold text-emerald-800 mb-1">✨ 亮點評析</div>
                    <p className="text-emerald-950 leading-relaxed">{activeDriveDetail.strength}</p>
                  </div>
                  <div className="rounded-2xl bg-amber-50/70 p-3.5 text-sm">
                    <div className="text-xs font-bold text-amber-800 mb-1">🔎 盲點與精進空間</div>
                    <p className="text-amber-950 leading-relaxed">{activeDriveDetail.blindspot}</p>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 4-Stage Player Journey */}
          {result.player_journey.length > 0 && (
            <section className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6">
              <h3 className="text-lg font-bold text-emerald-950 mb-4">玩家旅程四階段檢核</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {result.player_journey.map((j) => {
                  const badge =
                    j.status === 'green'
                      ? 'bg-emerald-100 text-emerald-800'
                      : j.status === 'yellow'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800';
                  const dot = j.status === 'green' ? '🟢 順暢' : j.status === 'yellow' ? '🟡 可強化' : '🔴 斷層';
                  return (
                    <div key={j.phase} className="rounded-2xl border border-stone-200/80 p-4 bg-stone-50/50">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-bold text-sm text-stone-800">{j.name_zh}</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${badge}`}>{dot}</span>
                      </div>
                      <p className="text-xs text-stone-600 leading-relaxed">{j.observation}</p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Top 3 Quick Wins + Mode C Micro-Upgrade */}
          <section className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-lg font-bold text-emerald-950">
                  「最小改動・最大升級」行動建議（勾選即可一鍵微創升級教案）
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  針對台灣國小現場設計的低負擔微調，不增加危險與高額教具成本
                </p>
              </div>
              <button
                type="button"
                disabled={upgrading || checkedWinIds.length === 0}
                onClick={handleUpgrade}
                className="no-print inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-amber-600 text-white font-bold text-sm hover:bg-amber-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {upgrading ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
                {upgrading ? '正在微創升級原教案…' : `一鍵套用已選 ${checkedWinIds.length} 項建議升級教案`}
              </button>
            </div>

            <div className="space-y-4">
              {result.quick_wins.map((w, idx) => {
                const checked = checkedWinIds.includes(w.id);
                return (
                  <label
                    key={w.id}
                    className={`block rounded-2xl border p-5 transition-all cursor-pointer ${
                      checked
                        ? 'border-emerald-400 bg-emerald-50/35 shadow-xs'
                        : 'border-stone-200 bg-stone-50/40 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setCheckedWinIds((prev) =>
                            e.target.checked ? [...prev, w.id] : prev.filter((x) => x !== w.id),
                          );
                        }}
                        className="mt-1 h-4 w-4 accent-emerald-700 no-print"
                      />
                      <div className="flex-1 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-stone-900">
                            建議 {idx + 1}｜{w.title}
                          </span>
                          {w.target_drives.map((d) => (
                            <span
                              key={d}
                              className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold"
                            >
                              {d}
                            </span>
                          ))}
                        </div>
                        <div className="grid md:grid-cols-2 gap-3 text-sm">
                          <div className="rounded-xl bg-white border border-stone-200/80 p-3">
                            <span className="text-xs font-bold text-stone-400 block mb-1">Before（原設計）</span>
                            <p className="text-stone-600 leading-relaxed">{w.before}</p>
                          </div>
                          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3">
                            <span className="text-xs font-bold text-emerald-700 block mb-1">
                              After（遊戲化微調）
                            </span>
                            <p className="text-emerald-950 leading-relaxed">{w.after}</p>
                          </div>
                        </div>
                        <p className="text-xs text-stone-500">💡 {w.impact_note}</p>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Upgraded Result Panel */}
            {upgradeResult && (
              <div className="mt-6 rounded-2xl border-2 border-sky-200 bg-sky-50/40 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-extrabold text-sky-950 text-base">
                      ✨ 微創升級完成！分數變化：{upgradeResult.before_evaluation.score_100} 分 →{' '}
                      <span className="text-emerald-700">{upgradeResult.after_evaluation.score_100} 分</span>（
                      {upgradeResult.after_evaluation.tier.grade} 級）
                    </h4>
                    <p className="text-xs text-sky-800 mt-0.5">
                      上方雷達圖已同步疊加藍色虛線呈現升級後輪廓！
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          `${result.course_title}_遊戲化升級版.md`,
                          upgradeResult.upgraded_markdown,
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold hover:bg-sky-800 cursor-pointer"
                    >
                      <Download size={14} />
                      下載升級版 .md
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(upgradeResult.upgraded_markdown)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-sky-300 text-sky-900 text-xs font-bold hover:bg-sky-100 cursor-pointer"
                    >
                      <Copy size={14} />
                      複製全文
                    </button>
                  </div>
                </div>
                {upgradeResult.change_summary.length > 0 && (
                  <ul className="text-xs text-stone-700 space-y-1 list-disc list-inside">
                    {upgradeResult.change_summary.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                )}
                <pre className="max-h-80 overflow-auto rounded-xl bg-white border border-stone-200 p-4 text-xs text-stone-700 whitespace-pre-wrap leading-relaxed">
                  {upgradeResult.upgraded_markdown}
                </pre>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
