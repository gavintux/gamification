import { useEffect, useState } from 'react';
import {
  OCTALYSIS_RUBRIC,
  getCourseContextSpec,
  type AnalyzeCourseResult,
  type CourseContextId,
  type GeneratedCoursePlan,
} from '@octalysis/shared';
import {
  Clock,
  ExternalLink,
  KeyRound,
  Leaf,
  SearchCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AccessModal } from './components/AccessModal.js';
import { AnalyzerTab } from './components/AnalyzerTab.js';
import { GeneratorTab } from './components/GeneratorTab.js';
import {
  fetchHealth,
  loadCredentials,
  type AccessCredentials,
  type HealthResponse,
} from './lib/api.js';

interface HistoryEntry {
  id: string;
  kind: 'analyze' | 'generate';
  title: string;
  score100: number;
  savedAt: string;
  analyzeData?: AnalyzeCourseResult;
  generateData?: GeneratedCoursePlan;
}

const HISTORY_KEY = 'octalysis_studio_history_v1';

function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

function saveHistory(list: HistoryEntry[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 15)));
  } catch {
    // ignore quota errors
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'analyze' | 'generate'>('analyze');
  const [credentials, setCredentials] = useState<AccessCredentials>(() => loadCredentials());
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());

  const [analyzeResult, setAnalyzeResult] = useState<AnalyzeCourseResult | null>(null);
  const [generatedPlan, setGeneratedPlan] = useState<GeneratedCoursePlan | null>(null);
  const [prefillAnalyze, setPrefillAnalyze] = useState<{
    title: string;
    text: string;
    courseType: CourseContextId;
    key: number;
  }>({
    title: '',
    text: '',
    courseType: 'school_based',
    key: 0,
  });

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  const pushHistory = (entry: HistoryEntry) => {
    setHistory((prev) => {
      const next = [entry, ...prev.filter((x) => x.id !== entry.id)].slice(0, 15);
      saveHistory(next);
      return next;
    });
  };

  const handleAnalyzeResult = (res: AnalyzeCourseResult) => {
    setAnalyzeResult(res);
    pushHistory({
      id: `a-${Date.now()}`,
      kind: 'analyze',
      title: res.course_title,
      score100: res.evaluation.score_100,
      savedAt: res.analyzed_at,
      analyzeData: res,
    });
  };

  const handleGeneratedPlan = (plan: GeneratedCoursePlan) => {
    setGeneratedPlan(plan);
    const ctx = getCourseContextSpec(plan.params.course_type);
    const prefix = plan.params.grade ? `${plan.params.grade}年級` : ctx.short_zh;
    pushHistory({
      id: `g-${Date.now()}`,
      kind: 'generate',
      title: `${prefix}｜${plan.params.title}`,
      score100: plan.self_check.score_100,
      savedAt: plan.generated_at,
      generateData: plan,
    });
  };

  const authBadgeText =
    credentials.mode === 'byok' && credentials.apiKey
      ? '外校 BYOK 已就緒'
      : credentials.passcode
        ? '校內通關碼已設定'
        : health?.auth.hasServerKey && !health.auth.passcodeRequired
          ? '本機引擎已連線'
          : '設定通關碼 / Key';

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFCF8]">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#FDFCF8]/90 backdrop-blur-md border-b border-stone-200/80 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-700 to-emerald-900 flex items-center justify-center text-xl shadow-sm shrink-0">
              🐙
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-base sm:text-lg text-emerald-950 truncate">
                {OCTALYSIS_RUBRIC.brand}
              </h1>
              <p className="text-[11px] text-stone-500 hidden sm:block truncate">
                校訂・部定・社團・教師研習・樂齡 × 八爪動機 × 心流節奏 × 深層生態（Web ＋ Obsidian）
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-stone-100 text-stone-700 hover:bg-stone-200 transition-colors cursor-pointer"
            >
              <Clock size={14} />
              <span className="hidden sm:inline">紀錄</span>
              {history.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-700 text-white text-[10px]">
                  {history.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                credentials.apiKey || credentials.passcode || (health?.auth.hasServerKey && !health.auth.passcodeRequired)
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
              }`}
            >
              <KeyRound size={14} />
              <span>{authBadgeText}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Dual Core Mode Switcher */}
        <div className="grid grid-cols-2 gap-3 max-w-2xl mx-auto mb-8 no-print">
          <button
            type="button"
            onClick={() => setActiveTab('analyze')}
            className={`flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-2xl font-bold text-sm sm:text-base transition-all cursor-pointer ${
              activeTab === 'analyze'
                ? 'bg-emerald-800 text-white shadow-lg shadow-emerald-900/20'
                : 'bg-white text-stone-600 border border-stone-200 hover:border-emerald-300 hover:text-emerald-900'
            }`}
          >
            <SearchCheck size={20} />
            <span>01 八爪課程診斷</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('generate')}
            className={`flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-2xl font-bold text-sm sm:text-base transition-all cursor-pointer ${
              activeTab === 'generate'
                ? 'bg-emerald-800 text-white shadow-lg shadow-emerald-900/20'
                : 'bg-white text-stone-600 border border-stone-200 hover:border-emerald-300 hover:text-emerald-900'
            }`}
          >
            <Sparkles size={20} />
            <span>02 遊戲化課程生成</span>
          </button>
        </div>

        {activeTab === 'analyze' ? (
          <AnalyzerTab
            key={prefillAnalyze.key}
            credentials={credentials}
            onRequireAuth={() => setAuthModalOpen(true)}
            initialTitle={prefillAnalyze.title}
            initialText={prefillAnalyze.text}
            initialCourseType={prefillAnalyze.courseType}
            result={analyzeResult}
            onResult={handleAnalyzeResult}
          />
        ) : (
          <GeneratorTab
            credentials={credentials}
            onRequireAuth={() => setAuthModalOpen(true)}
            plan={generatedPlan}
            onPlan={handleGeneratedPlan}
            onSendToAnalyzer={(title, markdown, courseType) => {
              setPrefillAnalyze({ title, text: markdown, courseType, key: Date.now() });
              setActiveTab('analyze');
            }}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-stone-200/80 bg-white/60 py-6 px-4 text-center text-xs text-stone-500 no-print">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Leaf size={14} className="text-emerald-600" />
            <span>
              <strong>{OCTALYSIS_RUBRIC.brand}</strong> ｜ {OCTALYSIS_RUBRIC.philosophy}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span>Obsidian 同步：`campus-gamification` Skill</span>
            <a
              href="https://gavintux.github.io/yi/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
            >
              Zen&apos;s Portal
              <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </footer>

      {/* Access Settings Modal */}
      <AccessModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        credentials={credentials}
        onChange={setCredentials}
        health={health}
      />

      {/* Local History Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-stone-900/40 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
              <h3 className="font-bold text-emerald-950">本機近期紀錄（僅存於您的瀏覽器）</h3>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="p-1.5 rounded-full hover:bg-stone-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {history.length === 0 ? (
                <p className="text-sm text-stone-400 text-center py-12">尚無診斷或生成紀錄</p>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-stone-200 p-3.5 hover:border-emerald-300 transition-colors flex items-start justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (item.kind === 'analyze' && item.analyzeData) {
                          setAnalyzeResult(item.analyzeData);
                          setActiveTab('analyze');
                        } else if (item.kind === 'generate' && item.generateData) {
                          setGeneratedPlan(item.generateData);
                          setActiveTab('generate');
                        }
                        setHistoryOpen(false);
                      }}
                      className="text-left flex-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            item.kind === 'analyze'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {item.kind === 'analyze' ? '01 診斷' : '02 生成'}
                        </span>
                        <span className="text-xs font-extrabold text-emerald-800">
                          {item.score100} 分
                        </span>
                      </div>
                      <div className="font-bold text-sm text-stone-800">{item.title}</div>
                      <div className="text-[11px] text-stone-400 mt-0.5">
                        {new Date(item.savedAt).toLocaleString('zh-TW')}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = history.filter((x) => x.id !== item.id);
                        setHistory(next);
                        saveHistory(next);
                      }}
                      className="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
