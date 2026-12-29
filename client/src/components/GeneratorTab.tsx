import { useMemo, useRef, useState } from 'react';
import {
  COURSE_CONTEXT_LIST,
  DEEP_ECOLOGY_ELEMENTS,
  PLAIN_DRIVE_GLOSSARY,
  SCHOOL_PROFILE_PRESETS,
  TEXTBOOK_PUBLISHERS,
  buildOdtBytes,
  buildPlainTextCourse,
  buildPrintableHtmlDocument,
  buildWordHtmlDocument,
  getCourseContextSpec,
  getDeepEcologyGradeAxis,
  validateCourseParams,
  type CoreDriveId,
  type CourseContextId,
  type CourseContextInspiration,
  type GamificationThemeId,
  type GeneratedCoursePlan,
  type ReferenceAttachment,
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
  ExternalLink,
  FileDown,
  FileText,
  FileUp,
  Globe,
  GraduationCap,
  Leaf,
  Loader2,
  MessageCircle,
  Paperclip,
  Printer,
  School,
  SearchCheck,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import {
  downloadBinaryFile,
  downloadTextFile,
  exportPrintablePdf,
  exportToGoogleDocs,
  fetchReferenceUrlApi,
  generateCourseApi,
  openInObsidian,
  uploadAndParseFile,
  type AccessCredentials,
} from '../lib/api.js';
import { OctalysisRadar } from './OctalysisRadar.js';

interface Props {
  credentials: AccessCredentials;
  onRequireAuth: () => void;
  plan: GeneratedCoursePlan | null;
  onPlan: (plan: GeneratedCoursePlan) => void;
  onSendToAnalyzer: (title: string, markdown: string, courseType: CourseContextId) => void;
}

const UPPER_SUBJECTS = ['自然', '社會', '國語', '數學', '藝術', '綜合', '健體', '英語', '資訊'];
const LOWER_SUBJECTS = ['生活', '國語', '數學', '健體', '資訊'];

const MY_SCHOOL_STORAGE_KEY = 'octalysis_my_school_profile_v1';

const NEUTRAL_DEFAULT_PROFILE: SchoolProfilePreset =
  SCHOOL_PROFILE_PRESETS.find((p) => p.id === 'general-elementary') ?? SCHOOL_PROFILE_PRESETS[0];

const PLAIN_THEME_CARDS: Array<{ id: GamificationThemeId; title: string; subtitle: string }> = [
  { id: 'expedition', title: '🧭 闖關探險型', subtitle: '分站闖關・小隊解鎖任務' },
  { id: 'mystery', title: '🔍 偵探解謎型', subtitle: '找線索・推理破解謎題' },
  { id: 'community', title: '🏘️ 守護任務型', subtitle: '扮演角色・解決真實問題' },
  { id: 'maker', title: '🎨 動手創作型', subtitle: '做出作品・同學互相試玩' },
  { id: 'contemplative', title: '🌿 五感靜心型', subtitle: '慢活覺察・自然共感茶敘' },
  { id: 'storytelling', title: '📖 故事扮演型', subtitle: '繪本情境・角色戲劇說書' },
  { id: 'coop_challenge', title: '🤝 全班共鬥型', subtitle: '合作集氣・零淘汰解鎖' },
  { id: 'salon', title: '💬 對話沙龍型', subtitle: '議會思辨・世界咖啡館' },
];

const MULTIMODAL_MIME_MAP: Record<string, ReferenceAttachment['mime_type']> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

function loadSavedSchoolProfile(): { profile: SchoolProfilePreset; customized: boolean } {
  try {
    const raw = localStorage.getItem(MY_SCHOOL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SchoolProfilePreset;
      if (parsed && parsed.school_name) {
        return { profile: parsed, customized: true };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { profile: { ...NEUTRAL_DEFAULT_PROFILE }, customized: false };
}

function saveSchoolProfile(profile: SchoolProfilePreset): void {
  try {
    localStorage.setItem(MY_SCHOOL_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('讀取檔案失敗，請再試一次。'));
    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function GeneratorTab({
  credentials,
  onRequireAuth,
  plan,
  onPlan,
  onSendToAnalyzer,
}: Props) {
  const initialSchool = useMemo(() => loadSavedSchoolProfile(), []);

  const [courseType, setCourseType] = useState<CourseContextId>('mandated');
  const [title, setTitle] = useState('');
  const [periods, setPeriods] = useState<number>(1);
  const [weeks, setWeeks] = useState<number>(1);
  const [grade, setGrade] = useState<number>(4);
  const [publisher, setPublisher] = useState<string>('康軒');
  const [audience, setAudience] = useState<string>('');
  const [sessions, setSessions] = useState<number>(1);
  const [durationHours, setDurationHours] = useState<number>(3);
  const [sessionMinutes, setSessionMinutes] = useState<number>(90);
  const [isOpenClass, setIsOpenClass] = useState<boolean>(true);
  const [semester, setSemester] = useState<string>('上');
  const [theme, setTheme] = useState<GamificationThemeId>('coop_challenge');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(['自然']);
  const [elasticCategory, setElasticCategory] = useState('統整性主題/專題/議題探究');
  const [issues, setIssues] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  // My School Card (auto-saved in browser localStorage)
  const [showSchoolEditor, setShowSchoolEditor] = useState(false);
  const [presetId, setPresetId] = useState<string>(initialSchool.profile.id);
  const [schoolProfile, setSchoolProfile] = useState<SchoolProfilePreset>(initialSchool.profile);
  const [schoolSavedToast, setSchoolSavedToast] = useState(false);

  // Plain-language classroom feel toggles (Flow default ON, Deep Ecology default OFF)
  const [flowLens, setFlowLens] = useState<boolean>(true);
  const [deepEcologyLens, setDeepEcologyLens] = useState<boolean>(false);

  // Reference materials (files, URLs, pasted text) — expanded by default on mandated mode
  const [showReferences, setShowReferences] = useState<boolean>(true);
  const [referenceText, setReferenceText] = useState<string>('');
  const [referenceUrlInput, setReferenceUrlInput] = useState<string>('');
  const [referenceUrls, setReferenceUrls] = useState<Array<{ url: string; title: string }>>([]);
  const [referenceAttachments, setReferenceAttachments] = useState<ReferenceAttachment[]>([]);
  const [refLoading, setRefLoading] = useState<boolean>(false);
  const [refNotice, setRefNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const refFileInputRef = useRef<HTMLInputElement | null>(null);

  // Output view switcher: default to plain-language 'teaching' script view!
  const [outputView, setOutputView] = useState<'teaching' | 'professional'>('teaching');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);

  const currentCtx = useMemo(() => getCourseContextSpec(courseType), [courseType]);

  const updateAndPersistSchool = (updater: (prev: SchoolProfilePreset) => SchoolProfilePreset) => {
    setSchoolProfile((prev) => {
      const next = updater(prev);
      saveSchoolProfile(next);
      return next;
    });
    setSchoolSavedToast(true);
    setTimeout(() => setSchoolSavedToast(false), 1600);
  };

  const handleSelectPreset = (id: string) => {
    setPresetId(id);
    const found = SCHOOL_PROFILE_PRESETS.find((p) => p.id === id);
    if (found) {
      const copy = { ...found };
      setSchoolProfile(copy);
      saveSchoolProfile(copy);
      setSchoolSavedToast(true);
      setTimeout(() => setSchoolSavedToast(false), 1600);
    }
  };

  const handleSwitchCourseType = (nextType: CourseContextId) => {
    const spec = getCourseContextSpec(nextType);
    setCourseType(nextType);
    setPeriods(spec.default_periods);
    setWeeks(spec.default_weeks);
    setSessions(spec.default_sessions);
    setDurationHours(spec.default_duration_hours);
    setSessionMinutes(spec.default_session_minutes);
    setAudience(nextType === 'school_based' || nextType === 'mandated' ? '' : spec.default_audience);
    setIsOpenClass(nextType === 'mandated' && spec.default_periods === 1);
    setSelectedSubjects(nextType === 'mandated' ? [grade <= 2 ? '生活' : '自然'] : []);
    if (spec.recommended_themes.length > 0 && !spec.recommended_themes.includes(theme)) {
      setTheme(spec.recommended_themes[0]);
    }
    setShowReferences(
      nextType === 'mandated' ||
        referenceAttachments.length > 0 ||
        referenceUrls.length > 0 ||
        referenceText.trim().length > 0,
    );
    setError(null);
  };

  const handleApplyInspiration = (item: CourseContextInspiration) => {
    setTitle(item.title);
    setTheme(item.theme);
    if (item.grade) setGrade(item.grade);
    if (item.periods) {
      setPeriods(item.periods);
      setIsOpenClass(courseType === 'mandated' && item.periods === 1);
    }
    if (item.sessions) setSessions(item.sessions);
    if (item.duration_hours) setDurationHours(item.duration_hours);
    if (item.session_minutes) setSessionMinutes(item.session_minutes);
    if (item.audience) setAudience(item.audience);
    setSelectedSubjects(item.subjects ?? []);
    setError(null);
  };

  const handleReferenceFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setShowReferences(true);
    setRefLoading(true);
    setRefNotice(null);

    const files = Array.from(fileList);
    try {
      for (const file of files) {
        const lower = file.name.toLowerCase();
        const extMatch = Object.keys(MULTIMODAL_MIME_MAP).find((ext) => lower.endsWith(ext));

        if (extMatch) {
          if (file.size > 4.5 * 1024 * 1024) {
            setRefNotice({
              type: 'error',
              text: `「${file.name}」超過 4.5 MB 上限，建議壓縮圖片或拆分 PDF 頁面後再上傳。`,
            });
            continue;
          }
          const mimeType = MULTIMODAL_MIME_MAP[extMatch];
          const base64 = await readFileAsBase64(file);
          setReferenceAttachments((prev) => {
            if (prev.length >= 3) {
              setRefNotice({ type: 'error', text: '最多可同時附加 3 份 PDF／課本頁面圖檔。' });
              return prev;
            }
            const nextTotal =
              prev.reduce((sum, item) => sum + item.data_base64.length, 0) + base64.length;
            if (nextTotal > 13_500_000) {
              setRefNotice({ type: 'error', text: '附加的 PDF／圖檔總容量請控制在 10 MB 以內。' });
              return prev;
            }
            setRefNotice({
              type: 'info',
              text: `已附加「${file.name}」，生成教案時 AI 將直接閱讀圖文內容！`,
            });
            return [
              ...prev,
              {
                name: file.name,
                mime_type: mimeType,
                data_base64: base64,
                size_bytes: file.size,
              },
            ];
          });
        } else if (
          lower.endsWith('.docx') ||
          lower.endsWith('.md') ||
          lower.endsWith('.markdown') ||
          lower.endsWith('.txt')
        ) {
          const parsed = await uploadAndParseFile(file);
          const snippet = `【教材檔案：${parsed.filename}】\n${parsed.text.trim()}`;
          setReferenceText((prev) => (prev.trim() ? `${prev.trim()}\n\n${snippet}` : snippet));
          if (!title.trim() && parsed.title) setTitle(parsed.title);
          if (parsed.grade && (courseType === 'school_based' || courseType === 'mandated')) {
            setGrade(parsed.grade);
          }
          setRefNotice({
            type: 'info',
            text: `已解析「${parsed.filename}」（${parsed.text.length.toLocaleString()} 字）並匯入下方教材區！`,
          });
        } else {
          setRefNotice({
            type: 'error',
            text: `不支援的格式「${file.name}」，請上傳 .pdf、.png/.jpg/.webp、.docx、.md 或 .txt。`,
          });
        }
      }
    } catch (err) {
      setRefNotice({
        type: 'error',
        text: err instanceof Error ? err.message : '教材檔案讀取失敗，請改貼文字。',
      });
    } finally {
      setRefLoading(false);
      if (refFileInputRef.current) refFileInputRef.current.value = '';
    }
  };

  const handleFetchUrl = async () => {
    const raw = referenceUrlInput.trim();
    if (!raw) return;
    if (referenceUrls.length >= 6) {
      setRefNotice({ type: 'error', text: '最多可附加 6 個參考網址。' });
      return;
    }
    setRefLoading(true);
    setRefNotice(null);
    try {
      const fetched = await fetchReferenceUrlApi(raw);
      setReferenceUrls((prev) =>
        prev.some((x) => x.url === fetched.url)
          ? prev
          : [...prev, { url: fetched.url, title: fetched.title }],
      );
      const snippet = `【網頁來源：${fetched.title}（${fetched.url}）】\n${fetched.text}`;
      setReferenceText((prev) => (prev.trim() ? `${prev.trim()}\n\n${snippet}` : snippet));
      setReferenceUrlInput('');
      setRefNotice({
        type: 'info',
        text: `已擷取「${fetched.title}」（${fetched.charCount.toLocaleString()} 字）並加入參考教材區！`,
      });
    } catch (err) {
      setRefNotice({
        type: 'error',
        text: err instanceof Error ? err.message : '無法讀取該網址，建議改貼重點文字。',
      });
    } finally {
      setRefLoading(false);
    }
  };

  const handleAddUrlOnly = () => {
    const raw = referenceUrlInput.trim();
    if (!/^https?:\/\//i.test(raw)) {
      setRefNotice({ type: 'error', text: '請輸入以 http:// 或 https:// 開頭的完整網址。' });
      return;
    }
    setReferenceUrls((prev) =>
      prev.some((x) => x.url === raw) ? prev : [...prev, { url: raw, title: raw }],
    );
    setReferenceUrlInput('');
    setRefNotice({
      type: 'info',
      text: '已保留此參考網址紀錄；若需讓 AI 讀到網頁內文，請將重點文字貼在下方文字框。',
    });
  };

  const liveCheck = useMemo(() => {
    try {
      return validateCourseParams({
        title: title || '範例課程',
        course_type: courseType,
        grade: courseType === 'school_based' || courseType === 'mandated' ? grade : undefined,
        publisher: courseType === 'mandated' ? publisher : undefined,
        audience: audience.trim() || undefined,
        periods,
        weeks,
        sessions,
        duration_hours: durationHours,
        session_minutes: sessionMinutes,
        is_open_class: courseType === 'mandated' ? isOpenClass : false,
        semester,
        subjects: selectedSubjects,
        elastic_category: elasticCategory,
        theme,
        lenses: { flow_learning: flowLens, deep_ecology: deepEcologyLens },
        school_profile: schoolProfile,
      });
    } catch {
      return null;
    }
  }, [
    title,
    courseType,
    grade,
    publisher,
    audience,
    periods,
    weeks,
    sessions,
    durationHours,
    sessionMinutes,
    isOpenClass,
    semester,
    selectedSubjects,
    elasticCategory,
    theme,
    flowLens,
    deepEcologyLens,
    schoolProfile,
  ]);

  const gradeEcologyAxis = useMemo(() => getDeepEcologyGradeAxis(grade), [grade]);
  const subjectChoices = grade <= 2 ? LOWER_SUBJECTS : UPPER_SUBJECTS;

  const toggleSubject = (s: string) => {
    if (courseType === 'mandated') {
      setSelectedSubjects([s]);
      return;
    }
    setSelectedSubjects((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s],
    );
  };

  const handleGenerate = async () => {
    if (title.trim().length < 2) {
      setError('請先輸入課程或單元名稱（也可以點選上方靈感按鈕快速體驗）。');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const generated = await generateCourseApi(credentials, {
        title: title.trim(),
        course_type: courseType,
        grade: courseType === 'school_based' || courseType === 'mandated' ? grade : undefined,
        publisher: courseType === 'mandated' ? publisher : undefined,
        audience: audience.trim() || undefined,
        periods:
          courseType === 'school_based' || courseType === 'mandated' || courseType === 'club'
            ? periods
            : undefined,
        weeks: courseType === 'school_based' || courseType === 'club' ? weeks : undefined,
        sessions:
          courseType === 'teacher_workshop' || courseType === 'senior_learning' ? sessions : undefined,
        duration_hours: courseType === 'teacher_workshop' ? durationHours : undefined,
        session_minutes: courseType === 'senior_learning' ? sessionMinutes : undefined,
        is_open_class: courseType === 'mandated' ? isOpenClass : undefined,
        semester,
        subjects: selectedSubjects.length > 0 ? selectedSubjects : undefined,
        elastic_category: elasticCategory,
        theme,
        issues: issues.trim() || undefined,
        lenses: {
          flow_learning: flowLens,
          deep_ecology: deepEcologyLens,
        },
        reference_material: referenceText.trim() || undefined,
        reference_urls:
          referenceUrls.length > 0 ? referenceUrls.map((item) => item.url) : undefined,
        reference_attachments: referenceAttachments.length > 0 ? referenceAttachments : undefined,
        school_profile: schoolProfile,
      });
      onPlan(generated);
      setOutputView('teaching');
    } catch (err) {
      const e = err as Error & { code?: string; status?: number };
      if (e.status === 401 || e.code === 'AUTH_REQUIRED') onRequireAuth();
      setError(e.message || '課程生成失敗');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const getExportBaseName = (targetPlan: GeneratedCoursePlan) => {
    const prefix = targetPlan.params.grade
      ? `${targetPlan.params.grade}年級_`
      : `${getCourseContextSpec(targetPlan.params.course_type).short_zh}_`;
    const suffix = outputView === 'teaching' ? '_上課腳本版' : '_完整送審版';
    return `${prefix}${targetPlan.params.title}${suffix}`;
  };

  const handleDownloadWord = (targetPlan: GeneratedCoursePlan) => {
    const mode = outputView === 'teaching' ? 'teaching' : 'full';
    const html = buildWordHtmlDocument(targetPlan, mode);
    downloadTextFile(`${getExportBaseName(targetPlan)}.doc`, html, 'application/msword;charset=utf-8');
    setExportToast('已下載 Word 檔（.doc），可直接以 Microsoft Word 或 Google 文件開啟編輯。');
  };

  const handleDownloadOdt = (targetPlan: GeneratedCoursePlan) => {
    const mode = outputView === 'teaching' ? 'teaching' : 'full';
    const odtBytes = buildOdtBytes(targetPlan, mode);
    downloadBinaryFile(
      `${getExportBaseName(targetPlan)}.odt`,
      odtBytes,
      'application/vnd.oasis.opendocument.text',
    );
    setExportToast('已下載標準 ODF 文件（.odt），相容 LibreOffice Writer、Word 與公務 ODF 格式。');
  };

  const handleDownloadPdf = (targetPlan: GeneratedCoursePlan) => {
    const mode = outputView === 'teaching' ? 'teaching' : 'full';
    const html = buildPrintableHtmlDocument(targetPlan, mode);
    exportPrintablePdf(html);
    setExportToast('已開啟乾淨 A4 列印預覽視窗，請在印表機選擇「另存為 PDF」即可下載排版完美的 PDF 檔！');
  };

  const handleSaveToGoogleDocs = async (targetPlan: GeneratedCoursePlan) => {
    const mode = outputView === 'teaching' ? 'teaching' : 'full';
    const html = buildPrintableHtmlDocument(targetPlan, mode);
    const plain = buildPlainTextCourse(targetPlan, mode);
    const res = await exportToGoogleDocs(html, plain);
    setExportToast(
      res.openedWindow
        ? '✅ 教案完整排版已複製到剪貼簿，並為您開啟全新 Google 文件（docs.new）！進入後按 Ctrl + V（Mac 按 ⌘ + V）即可貼上完整標題、表格與重點框並自動存檔。'
        : '✅ 教案完整排版已複製到剪貼簿！請手動開啟 https://docs.new 後按 Ctrl + V（Mac 按 ⌘ + V）貼上即可存成 Google 文件。',
    );
  };

  return (
    <div className="space-y-8">
      {/* Top Bar: My School Card (auto-persisted for external teachers) */}
      <section className="bg-white rounded-3xl border border-emerald-200/80 shadow-xs p-4 sm:p-5 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
              <School size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-emerald-950 flex flex-wrap items-center gap-2">
                <span>我的學校／單位：{schoolProfile.school_name}</span>
                {schoolSavedToast && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                    ✓ 已自動記在本機
                  </span>
                )}
              </div>
              <p className="text-[11px] text-stone-500 truncate max-w-xl">
                場域特色：{schoolProfile.local_resources}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={presetId}
              onChange={(e) => handleSelectPreset(e.target.value)}
              aria-label="套用學校範本"
              className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 cursor-pointer"
            >
              {SCHOOL_PROFILE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  範本：{p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowSchoolEditor((v) => !v)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-bold hover:bg-emerald-100 transition-colors cursor-pointer"
            >
              {showSchoolEditor ? '收合名片' : '✏️ 改成我的學校'}
            </button>
          </div>
        </div>

        {showSchoolEditor && (
          <div className="mt-4 pt-4 border-t border-stone-100 grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                我的學校／單位名稱（填一次會自動記在您的瀏覽器）
              </label>
              <input
                type="text"
                value={schoolProfile.school_name}
                onChange={(e) =>
                  updateAndPersistSchool((p) => ({ ...p, school_name: e.target.value }))
                }
                placeholder="例如：宜蘭縣 OO 國民小學"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                學校願景關鍵字（選填，頓號分隔）
              </label>
              <input
                type="text"
                value={schoolProfile.school_vision.join('、')}
                onChange={(e) =>
                  updateAndPersistSchool((p) => ({
                    ...p,
                    school_vision: e.target.value
                      .split(/[、,，\s]+/)
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }))
                }
                placeholder="例如：探索、關懷、健康、創新"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-stone-600 mb-1">
                校園或社區特色一句話（生成校訂或戶外課時會自然融入您學校的場域！）
              </label>
              <input
                type="text"
                value={schoolProfile.local_resources}
                onChange={(e) =>
                  updateAndPersistSchool((p) => ({ ...p, local_resources: e.target.value }))
                }
                placeholder="例如：校園有生態池與圖書館，鄰近社區公園與老街"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        )}
      </section>

      {/* Main 3-Step Friendly Form */}
      <section className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 sm:p-8 space-y-6 no-print">
        <div>
          <h2 className="text-xl font-bold text-emerald-950">
            02｜三步驟輕鬆備課：一鍵生成「明天就能教」的互動教案
          </h2>
          <p className="text-sm text-stone-500 mt-1">
            不用背任何遊戲化理論！選好課程類型、貼上課本或單元名，就能拿到白話上課腳本與完整的 108 課綱送審版。
          </p>
        </div>

        {/* STEP 1 */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center">
              1
            </span>
            <h3 className="font-bold text-sm text-emerald-950">我要備什麼課？</h3>
          </div>

          {/* 5 Course Mode Selector */}
          <div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {COURSE_CONTEXT_LIST.map((ctx) => {
                const active = courseType === ctx.id;
                return (
                  <button
                    key={ctx.id}
                    type="button"
                    onClick={() => handleSwitchCourseType(ctx.id)}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                      active
                        ? 'bg-emerald-800 text-white border-emerald-800 shadow-sm'
                        : 'bg-white text-stone-700 border-stone-200 hover:border-emerald-300 hover:bg-emerald-50/40'
                    }`}
                  >
                    <span>{ctx.icon}</span>
                    <span>{ctx.short_zh}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-stone-500 mt-2">
              <strong>{currentCtx.name_zh}：</strong>
              {currentCtx.tagline}
            </p>
          </div>

          {/* Quick Inspiration Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-stone-400">點一下快速試跑：</span>
            {currentCtx.quick_inspirations.map((item) => (
              <button
                key={item.title}
                type="button"
                onClick={() => handleApplyInspiration(item)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/80 hover:bg-emerald-100 transition-colors cursor-pointer"
              >
                {item.title}
              </button>
            ))}
          </div>

          {/* Primary 3 Fields */}
          <div className="grid md:grid-cols-12 gap-4">
            <div className="md:col-span-5">
              <label className="block text-sm font-bold text-stone-700 mb-1.5">
                {courseType === 'mandated'
                  ? '單元或課名'
                  : courseType === 'teacher_workshop'
                    ? '研習主題名稱'
                    : courseType === 'senior_learning'
                      ? '樂齡課程主題'
                      : '課程名稱'}{' '}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`例如：${currentCtx.quick_inspirations[0]?.title ?? ''}`}
                className="w-full rounded-2xl border border-stone-300 px-4 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {courseType === 'school_based' || courseType === 'mandated' ? (
              <>
                <div className="md:col-span-4">
                  <label className="block text-sm font-bold text-stone-700 mb-1.5">
                    {courseType === 'mandated' ? '單元節數（可選 1 節公開觀課）' : '總節數'}{' '}
                    <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={periods}
                      onChange={(e) => {
                        const next = Math.max(1, Number(e.target.value) || 1);
                        setPeriods(next);
                        if (courseType === 'mandated') setIsOpenClass(next === 1);
                      }}
                      className="w-full rounded-2xl border border-stone-300 px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <span className="absolute right-3.5 top-3 text-xs font-semibold text-stone-400">
                      節（{periods * 40} 分鐘）
                    </span>
                  </div>
                  {courseType === 'mandated' && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      {[
                        { label: '1節公開觀課', val: 1, open: true },
                        { label: '2節連堂', val: 2, open: false },
                        { label: '4節單元', val: 4, open: false },
                      ].map((q) => (
                        <button
                          key={q.label}
                          type="button"
                          onClick={() => {
                            setPeriods(q.val);
                            setIsOpenClass(q.open);
                          }}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${
                            periods === q.val
                              ? 'bg-emerald-700 text-white'
                              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                          }`}
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="md:col-span-3">
                  <label className="block text-sm font-bold text-stone-700 mb-1.5">
                    實施年級 <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-6 gap-1">
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => {
                          setGrade(g);
                          setSelectedSubjects(courseType === 'mandated' ? [g <= 2 ? '生活' : '自然'] : []);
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
              </>
            ) : courseType === 'club' ? (
              <>
                <div className="md:col-span-3">
                  <label className="block text-sm font-bold text-stone-700 mb-1.5">
                    社團總節數 <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={1}
                      max={80}
                      value={periods}
                      onChange={(e) => {
                        const next = Math.max(1, Number(e.target.value) || 1);
                        setPeriods(next);
                        setWeeks(next);
                      }}
                      className="w-full rounded-2xl border border-stone-300 px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <span className="absolute right-3.5 top-3 text-xs font-semibold text-stone-400">
                      節（{periods * 40} 分）
                    </span>
                  </div>
                </div>
                <div className="md:col-span-4">
                  <label className="block text-sm font-bold text-stone-700 mb-1.5">社團對象年段</label>
                  <input
                    type="text"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    placeholder={currentCtx.default_audience}
                    className="w-full rounded-2xl border border-stone-300 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </>
            ) : courseType === 'teacher_workshop' ? (
              <>
                <div className="md:col-span-4">
                  <label className="block text-sm font-bold text-stone-700 mb-1.5">單場時數 × 場次數</label>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="relative">
                      <input
                        type="number"
                        step={0.5}
                        min={0.5}
                        max={16}
                        value={durationHours}
                        onChange={(e) => setDurationHours(Math.max(0.5, Number(e.target.value) || 1))}
                        className="w-full rounded-2xl border border-stone-300 px-3.5 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <span className="absolute right-3 top-3 text-xs text-stone-400">小時</span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={sessions}
                        onChange={(e) => setSessions(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full rounded-2xl border border-stone-300 px-3.5 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <span className="absolute right-3 top-3 text-xs text-stone-400">場次</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {[
                      { label: '1.5h 共備', h: 1.5, s: 1 },
                      { label: '3h 半日', h: 3, s: 1 },
                      { label: '6h 全日', h: 6, s: 1 },
                    ].map((q) => (
                      <button
                        key={q.label}
                        type="button"
                        onClick={() => {
                          setDurationHours(q.h);
                          setSessions(q.s);
                        }}
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${
                          durationHours === q.h && sessions === q.s
                            ? 'bg-emerald-700 text-white'
                            : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                        }`}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="md:col-span-3">
                  <label className="block text-sm font-bold text-stone-700 mb-1.5">參與對象</label>
                  <input
                    type="text"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    placeholder={currentCtx.default_audience}
                    className="w-full rounded-2xl border border-stone-300 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="md:col-span-4">
                  <label className="block text-sm font-bold text-stone-700 mb-1.5">單場時長 × 場次數</label>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="relative">
                      <input
                        type="number"
                        step={15}
                        min={30}
                        max={240}
                        value={sessionMinutes}
                        onChange={(e) => setSessionMinutes(Math.max(30, Number(e.target.value) || 90))}
                        className="w-full rounded-2xl border border-stone-300 px-3.5 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <span className="absolute right-3 top-3 text-xs text-stone-400">分鐘</span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={sessions}
                        onChange={(e) => setSessions(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full rounded-2xl border border-stone-300 px-3.5 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <span className="absolute right-3 top-3 text-xs text-stone-400">場次</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {[
                      { label: '90分單場', m: 90, s: 1 },
                      { label: '120分單場', m: 120, s: 1 },
                      { label: '90分×6週', m: 90, s: 6 },
                    ].map((q) => (
                      <button
                        key={q.label}
                        type="button"
                        onClick={() => {
                          setSessionMinutes(q.m);
                          setSessions(q.s);
                        }}
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${
                          sessionMinutes === q.m && sessions === q.s
                            ? 'bg-emerald-700 text-white'
                            : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                        }`}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="md:col-span-3">
                  <label className="block text-sm font-bold text-stone-700 mb-1.5">長輩／共學對象</label>
                  <input
                    type="text"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    placeholder={currentCtx.default_audience}
                    className="w-full rounded-2xl border border-stone-300 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </>
            )}
          </div>

          {/* Mandated Publisher & Subject Bar */}
          {courseType === 'mandated' && (
            <div className="rounded-2xl bg-stone-50/90 border border-stone-200/80 p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-stone-600">教科書版本：</span>
                {TEXTBOOK_PUBLISHERS.map((pub) => (
                  <button
                    key={pub}
                    type="button"
                    onClick={() => setPublisher(pub)}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      publisher === pub
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    {pub}
                  </button>
                ))}
                <label className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isOpenClass}
                    onChange={(e) => setIsOpenClass(e.target.checked)}
                    className="accent-amber-700"
                  />
                  <span>公開觀課格式（含觀課焦點與分鐘配時）</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-stone-600 mr-1">科目領域：</span>
                {subjectChoices.map((s) => {
                  const active = (selectedSubjects[0] ?? (grade <= 2 ? '生活' : '自然')) === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSelectedSubjects([s])}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-700 text-white shadow-xs'
                          : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Check Strip */}
          {liveCheck && (
            <div
              className={`rounded-2xl px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
                liveCheck.passed
                  ? 'bg-emerald-50/80 border border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border border-amber-300 text-amber-900'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2 font-medium">
                <BookOpenCheck size={15} className="shrink-0" />
                {liveCheck.course_type === 'school_based' ? (
                  <>
                    <span>
                      {liveCheck.stage}（108 表 4 彈性範圍：<strong>{liveCheck.statutory_elastic_range}</strong>）
                    </span>
                    <span>·</span>
                    <span>
                      每週 <strong>{liveCheck.weekly_periods}</strong> 節 × {liveCheck.weeks} 週
                    </span>
                  </>
                ) : liveCheck.course_type === 'mandated' ? (
                  <>
                    <span>
                      {liveCheck.stage}・{liveCheck.publisher ? `${liveCheck.publisher}版 ` : ''}
                      <strong>{liveCheck.subjects.join('、')}</strong>（自動對齊 108 領綱）
                    </span>
                    <span>·</span>
                    <span>{liveCheck.time_summary}</span>
                  </>
                ) : (
                  <>
                    <span>
                      {currentCtx.icon} {liveCheck.course_type_label}
                    </span>
                    <span>·</span>
                    <span>{liveCheck.time_summary}</span>
                  </>
                )}
                {liveCheck.force_life_domain && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-200/70 text-emerald-950 font-bold">
                    低年級自動對應《生活課程》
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
        </div>

        {/* STEP 2: Reference Materials */}
        <div className="space-y-2.5 pt-2 border-t border-stone-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowReferences((v) => !v)}
              className="inline-flex items-center gap-2 text-sm font-bold text-emerald-950 hover:text-emerald-700 cursor-pointer"
            >
              <span className="w-6 h-6 rounded-full bg-amber-600 text-white text-xs font-extrabold flex items-center justify-center">
                2
              </span>
              <span>
                有課本照片、講義或相關網址嗎？
                <span className="text-xs font-normal text-stone-500 ml-1">
                  （選填{courseType === 'mandated' ? '・拍 1–2 張課本頁面效果最好！' : '・沒有可直接跳過'}）
                </span>
              </span>
              {(referenceAttachments.length > 0 ||
                referenceUrls.length > 0 ||
                referenceText.trim().length > 0) && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10px]">
                  已附{' '}
                  {referenceAttachments.length +
                    referenceUrls.length +
                    (referenceText.trim() ? 1 : 0)}{' '}
                  項
                </span>
              )}
              {showReferences ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          </div>

          {showReferences && (
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/35 p-4 space-y-3">
              <div className="grid lg:grid-cols-12 gap-2.5">
                <div className="lg:col-span-5 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={refLoading}
                    onClick={() => refFileInputRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-amber-300 text-amber-950 text-xs font-bold hover:bg-amber-100/60 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {refLoading ? <Loader2 size={14} className="animate-spin" /> : <FileUp size={14} />}
                    <span>上傳課本照片 / PDF / Word / MD</span>
                  </button>
                  <input
                    ref={refFileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.md,.markdown,.txt"
                    className="hidden"
                    onChange={(e) => handleReferenceFiles(e.target.files)}
                  />
                </div>

                <div className="lg:col-span-7 flex gap-2">
                  <div className="relative flex-1">
                    <Globe size={14} className="absolute left-3 top-3 text-stone-400" />
                    <input
                      type="url"
                      value={referenceUrlInput}
                      onChange={(e) => setReferenceUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleFetchUrl();
                        }
                      }}
                      placeholder="貼上教學資源網、課文文章或參考網址…"
                      className="w-full rounded-xl border border-stone-300 bg-white pl-8 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={refLoading || !referenceUrlInput.trim()}
                    onClick={handleFetchUrl}
                    className="px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-40 whitespace-nowrap cursor-pointer"
                  >
                    擷取網頁
                  </button>
                </div>
              </div>

              {refNotice && (
                <div
                  className={`rounded-xl px-3.5 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
                    refNotice.type === 'error'
                      ? 'bg-rose-50 border border-rose-200 text-rose-800'
                      : 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                  }`}
                >
                  <span>{refNotice.text}</span>
                  {refNotice.type === 'error' && /^https?:\/\//i.test(referenceUrlInput.trim()) && (
                    <button
                      type="button"
                      onClick={handleAddUrlOnly}
                      className="underline font-bold cursor-pointer"
                    >
                      仍保留此網址作為紀錄
                    </button>
                  )}
                </div>
              )}

              {(referenceAttachments.length > 0 || referenceUrls.length > 0) && (
                <div className="flex flex-wrap gap-2">
                  {referenceAttachments.map((att, idx) => (
                    <span
                      key={`${att.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-amber-300 text-xs font-semibold text-amber-950"
                    >
                      <Paperclip size={12} className="text-amber-700" />
                      <span className="max-w-[180px] truncate">{att.name}</span>
                      {att.size_bytes && (
                        <span className="text-[10px] text-stone-400">{formatBytes(att.size_bytes)}</span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setReferenceAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-stone-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                  {referenceUrls.map((item, idx) => (
                    <span
                      key={`${item.url}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-sky-200 text-xs font-semibold text-sky-900"
                    >
                      <Globe size={12} className="text-sky-600" />
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="max-w-[200px] truncate hover:underline"
                      >
                        {item.title}
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          setReferenceUrls((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-stone-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-stone-600 flex items-center gap-1">
                    <FileText size={12} />
                    <span>參考課文／例題／舊校訂計畫（可直接貼上或拖曳檔案進來）</span>
                  </label>
                  {referenceText.trim() && (
                    <button
                      type="button"
                      onClick={() => setReferenceText('')}
                      className="text-[11px] text-stone-400 hover:text-rose-600 cursor-pointer"
                    >
                      清空文字（{referenceText.length.toLocaleString()} 字）
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={referenceText}
                  onChange={(e) => setReferenceText(e.target.value)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleReferenceFiles(e.dataTransfer.files);
                  }}
                  placeholder={
                    courseType === 'mandated'
                      ? '把課本課文、例題重點貼在這裡，或直接上傳課本頁面照片／PDF；沒貼也會依 108 領綱通用概念幫您設計…'
                      : '若有貴校原本的校訂課程大綱、講義或參考文章，貼在這裡或拖曳上傳，AI 會緊扣您的資料設計…'
                  }
                  className="w-full rounded-xl border border-stone-300 bg-white p-3 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          )}
        </div>

        {/* STEP 3: Plain-Language Classroom Feel & Style */}
        <div className="space-y-3 pt-2 border-t border-stone-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center">
                3
              </span>
              <h3 className="font-bold text-sm text-emerald-950">希望這堂課上起來是什麼感覺？</h3>
            </div>
            {deepEcologyLens && (
              <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-100/80 px-2.5 py-0.5 rounded-full">
                {courseType === 'school_based' || courseType === 'mandated'
                  ? `${grade} 年級自動對齊：${gradeEcologyAxis.title}`
                  : `啟用：${currentCtx.short_zh}・深層生態實踐軸`}
              </span>
            )}
          </div>

          {/* 8 Plain-Language Gameplay Style Cards (2x4 grid with smart recommendations) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {PLAIN_THEME_CARDS.map((card) => {
              const recommended = currentCtx.recommended_themes.includes(card.id);
              const active = theme === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setTheme(card.id)}
                  className={`relative text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-50 border-emerald-500 shadow-xs'
                      : 'bg-white border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-xs text-stone-900">{card.title}</span>
                    {recommended && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          active
                            ? 'bg-emerald-700 text-white'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        ✨ 推薦
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-500 mt-0.5">{card.subtitle}</p>
                </button>
              );
            })}
          </div>

          {/* 2 Plain-Language Pedagogy Checkboxes */}
          <div className="grid sm:grid-cols-2 gap-2.5">
            <label
              className={`flex items-start gap-2.5 rounded-2xl border p-3.5 cursor-pointer transition-all ${
                flowLens
                  ? 'bg-sky-50/80 border-sky-300 text-sky-950'
                  : 'bg-white border-stone-200 text-stone-600 hover:border-stone-300'
              }`}
            >
              <input
                type="checkbox"
                checked={flowLens}
                onChange={(e) => setFlowLens(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-sky-700"
              />
              <div className="text-xs leading-relaxed">
                <div className="font-bold flex items-center gap-1.5">
                  <Waves size={14} className="text-sky-700" />
                  <span>動靜有致・先體驗再講解（推薦預設開啟）</span>
                </div>
                <p className="text-[11px] opacity-80 mt-0.5">
                  自動安排「暖身→收心→動手體驗→圍圈分享」，避免開場講太久或玩太嗨收不回來（底層採心流學習法）。
                </p>
              </div>
            </label>

            <label
              className={`flex items-start gap-2.5 rounded-2xl border p-3.5 cursor-pointer transition-all ${
                deepEcologyLens
                  ? 'bg-emerald-50/80 border-emerald-400 text-emerald-950'
                  : 'bg-white border-stone-200 text-stone-600 hover:border-stone-300'
              }`}
            >
              <input
                type="checkbox"
                checked={deepEcologyLens}
                onChange={(e) => setDeepEcologyLens(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-emerald-700"
              />
              <div className="text-xs leading-relaxed">
                <div className="font-bold flex items-center gap-1.5">
                  <Leaf size={14} className="text-emerald-700" />
                  <span>連結土地與生命共好（自然／戶外／永續主題選配）</span>
                </div>
                <p className="text-[11px] opacity-80 mt-0.5">
                  引導學生跟自然、土地或社區建立「夥伴關係」並落實日常行動（底層採深層生態學）。
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Optional Collapsible Fine-Tuning */}
        <div className="border-t border-stone-100 pt-3">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-500 hover:text-emerald-800 cursor-pointer"
          >
            {showAdvanced ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            更多微調選項（週數、學期、跨領域科目、細部教學語氣）
          </button>

          {showAdvanced && (
            <div className="mt-3 space-y-4 rounded-2xl bg-stone-50/80 border border-stone-200/80 p-4">
              <div className="grid md:grid-cols-3 gap-4">
                {courseType === 'school_based' && (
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
                )}

                {(courseType === 'school_based' || courseType === 'club') && (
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
                )}

                {courseType === 'mandated' && (
                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">學期</label>
                    <select
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="上">上學期</option>
                      <option value="下">下學期</option>
                    </select>
                  </div>
                )}

                <div
                  className={
                    courseType === 'teacher_workshop' || courseType === 'senior_learning'
                      ? 'md:col-span-3'
                      : ''
                  }
                >
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    {courseType === 'school_based' ? '彈性學習類別與融入議題' : '融入議題／延伸關鍵字（選填）'}
                  </label>
                  {courseType === 'school_based' && (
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
                  )}
                  <input
                    type="text"
                    value={issues}
                    onChange={(e) => setIssues(e.target.value)}
                    placeholder={
                      courseType === 'teacher_workshop'
                        ? '選填關鍵字，如：AI 備課、差異化教學、公開觀課'
                        : courseType === 'senior_learning'
                          ? '選填關鍵字，如：懷舊記憶、青銀共學、自然療癒'
                          : '選填融入議題，如：戶外、環境、閱讀'
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  教學理念與語氣偏好（會自動儲存在您的瀏覽器）
                </label>
                <textarea
                  rows={2}
                  value={schoolProfile.philosophy_note}
                  onChange={(e) =>
                    updateAndPersistSchool((p) => ({ ...p, philosophy_note: e.target.value }))
                  }
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 flex items-start gap-2">
            <AlertTriangle size={17} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-emerald-700 text-white font-bold text-sm hover:bg-emerald-800 disabled:opacity-50 shadow-md shadow-emerald-700/20 transition-all cursor-pointer"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
            {loading
              ? `正在編寫${currentCtx.short_zh}上課腳本與送審教案（約 15–30 秒）…`
              : `✨ 一鍵生成${currentCtx.short_zh}教案`}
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
                  <span>
                    {getCourseContextSpec(plan.params.course_type).icon}{' '}
                    {getCourseContextSpec(plan.params.course_type).short_zh}
                  </span>
                  {plan.params.publisher && (
                    <>
                      <span>·</span>
                      <span>{plan.params.publisher}版</span>
                    </>
                  )}
                  <span>·</span>
                  <span>
                    {plan.params.grade
                      ? `國小 ${plan.params.grade} 年級（${plan.params.semester}）`
                      : plan.params.audience}
                  </span>
                  <span>·</span>
                  <span>{plan.params.time_summary}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold">{plan.params.title}</h2>
                <p className="text-emerald-100/90 text-sm mt-2 max-w-3xl leading-relaxed">
                  <strong>🎯 這堂課讓學生帶走的一句話：</strong>
                  {plan.ubd.big_idea}
                </p>
              </div>

              <div className="flex flex-col items-start lg:items-end gap-2 no-print">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadOdt(plan)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-emerald-950 font-bold text-xs hover:bg-emerald-50 cursor-pointer shadow-xs"
                  >
                    <FileDown size={14} />
                    ODF (.odt)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadWord(plan)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-emerald-950 font-bold text-xs hover:bg-emerald-50 cursor-pointer shadow-xs"
                  >
                    <FileDown size={14} />
                    Word (.doc)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(plan)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 text-amber-950 font-bold text-xs hover:bg-amber-300 cursor-pointer shadow-xs"
                  >
                    <Printer size={14} />
                    PDF (A4)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveToGoogleDocs(plan)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-400 text-sky-950 font-bold text-xs hover:bg-sky-300 cursor-pointer shadow-xs"
                  >
                    <ExternalLink size={14} />
                    存至 Google 文件
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(`${getExportBaseName(plan)}.md`, plan.markdown)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 text-white font-bold text-xs hover:bg-white/25 cursor-pointer"
                  >
                    <Download size={13} />
                    Markdown (.md)
                  </button>
                  <button
                    type="button"
                    onClick={() => openInObsidian(getExportBaseName(plan), plan.markdown)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 text-white font-bold text-xs hover:bg-white/25 cursor-pointer"
                  >
                    🟣 傳至 Obsidian
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(plan.markdown)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 text-white font-bold text-xs hover:bg-white/25 cursor-pointer"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? '已複製' : '複製 MD'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToAnalyzer(plan.params.title, plan.markdown, plan.params.course_type)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 text-amber-100 font-bold text-xs hover:bg-white/25 cursor-pointer"
                  >
                    <SearchCheck size={13} />
                    送去 01 體檢
                  </button>
                </div>
              </div>
            </div>

            {exportToast && (
              <div className="mt-4 rounded-2xl bg-white/15 border border-white/25 px-4 py-2.5 text-xs text-emerald-50 flex items-center justify-between gap-3 no-print">
                <span>{exportToast}</span>
                <button
                  type="button"
                  onClick={() => setExportToast(null)}
                  className="text-white/70 hover:text-white cursor-pointer shrink-0"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </section>

          {/* Dual View Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-stone-200/80 p-2 shadow-xs no-print">
            <div className="grid grid-cols-2 gap-2 flex-1 max-w-xl">
              <button
                type="button"
                onClick={() => setOutputView('teaching')}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  outputView === 'teaching'
                    ? 'bg-emerald-800 text-white shadow-sm'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <MessageCircle size={16} />
                <span>🎬 明天上課照著教（白話實戰版）</span>
              </button>
              <button
                type="button"
                onClick={() => setOutputView('professional')}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  outputView === 'professional'
                    ? 'bg-emerald-800 text-white shadow-sm'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <GraduationCap size={16} />
                <span>📋 專業理論與送審版（課綱／八爪）</span>
              </button>
            </div>
            <span className="text-[11px] text-stone-400 px-2 hidden md:inline">
              {outputView === 'teaching'
                ? '已隱藏所有英文縮寫與理論術語，直接照著腳本進教室！'
                : '含 108 課綱查證原文、八爪雷達圖、評量規準與理論對照。'}
            </span>
          </div>

          {/* VIEW 1: Plain-Language Teaching Script (Default!) */}
          {outputView === 'teaching' ? (
            <div className="space-y-6">
              {/* 1-Minute Prep Cheat Sheet */}
              <section className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 sm:p-7 space-y-4">
                <h3 className="text-lg font-bold text-emerald-950">⚡ 一分鐘備課懶人卡</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-emerald-50/70 p-4 space-y-2 text-sm">
                    <div className="text-xs font-bold text-emerald-800">✨ 為什麼學生會喜歡這堂課？</div>
                    <p className="text-emerald-950 leading-relaxed">
                      {plan.plain_summary?.why_kids_love_it || plan.design_rationale}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-amber-50/70 p-4 space-y-2 text-sm">
                    <div className="text-xs font-bold text-amber-800">🚀 上課前 3 分鐘怎麼抓起興致？</div>
                    <p className="text-amber-950 leading-relaxed">
                      {plan.plain_summary?.opening_hook_plain || plan.worldview.story_hook}
                    </p>
                    <div className="text-xs text-amber-900/90 pt-1">
                      <strong>學生角色：</strong>
                      {plan.worldview.hero_role} ｜ <strong>專屬學習載體：</strong>
                      {plan.worldview.signature_artifact}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100">
                  <span className="text-xs font-bold text-stone-700">🧰 課前只要準備：</span>
                  {plan.minimal_props.map((p, i) => (
                    <span
                      key={i}
                      className="px-3 py-1 rounded-full bg-stone-100 text-stone-800 text-xs font-semibold"
                    >
                      {p}
                    </span>
                  ))}
                </div>

                {plan.reference_sources && plan.reference_sources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-100 text-xs">
                    <span className="font-bold text-stone-600">📖 依據您的教材編寫：</span>
                    {plan.reference_sources.map((src, i) =>
                      src.kind === 'url' && src.url ? (
                        <a
                          key={i}
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 font-medium hover:underline"
                        >
                          <ExternalLink size={11} />
                          <span>{src.label}</span>
                        </a>
                      ) : (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-medium"
                        >
                          {src.kind === 'file' ? '📎' : '📝'} {src.label}
                        </span>
                      ),
                    )}
                  </div>
                )}
              </section>

              {/* Step-by-Step Classroom Script Cards */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <h3 className="text-lg font-bold text-emerald-950">
                    🎬 逐步上課腳本（直接照著順序帶！）
                  </h3>
                  <span className="text-xs text-stone-500">
                    {plan.params.time_summary} · 共 {plan.weekly_schedule.length} 個步驟
                  </span>
                </div>

                <div className="space-y-4">
                  {plan.weekly_schedule.map((row, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-5 sm:p-6 space-y-3.5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-3 py-1 rounded-full bg-emerald-800 text-white text-xs font-extrabold">
                          {row.weeks_label}
                        </span>
                        {row.flow_plain_badge && (
                          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                            {row.flow_plain_badge}
                          </span>
                        )}
                        <h4 className="font-extrabold text-base text-stone-900">{row.mission_title}</h4>
                      </div>

                      {row.teacher_script && (
                        <div className="rounded-2xl bg-amber-50/80 border-l-4 border-amber-500 px-4 py-3 text-sm text-amber-950">
                          <div className="text-xs font-bold text-amber-800 mb-1">
                            🗣️ 老師可以這樣說（直接開口參考句）
                          </div>
                          <p className="leading-relaxed font-medium">「{row.teacher_script}」</p>
                        </div>
                      )}

                      <div className="text-sm text-stone-700 leading-relaxed">
                        <span className="text-xs font-bold text-stone-500 block mb-1">
                          🧒 課堂活動與學生正在做什麼
                        </span>
                        <p>{row.activities}</p>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-2.5 text-xs pt-2 border-t border-stone-100">
                        <div className="rounded-xl bg-stone-50 p-3 text-stone-600">
                          <strong className="text-stone-800">📍 場域與資源：</strong>
                          {row.venue_resources}
                        </div>
                        <div className="rounded-xl bg-stone-50 p-3 text-stone-600">
                          <strong className="text-stone-800">✅ 學生產出／觀察點：</strong>
                          {row.assessment_output}
                        </div>
                      </div>

                      {row.classroom_tip && (
                        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-3.5 py-2.5 text-xs text-emerald-950">
                          <strong>🛟 現場小提示：</strong>
                          {row.classroom_tip}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* Classroom Differentiation & Safety Cheat Sheet */}
              <section className="grid md:grid-cols-2 gap-4">
                <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-2">
                  <h3 className="text-base font-bold text-emerald-950">
                    🤝 不同程度孩子怎麼照顧？（差異化小抄）
                  </h3>
                  <p className="text-sm text-stone-700 leading-relaxed">{plan.differentiation_note}</p>
                </div>
                <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-2">
                  <h3 className="text-base font-bold text-emerald-950">
                    🛡️ 安全、場域與公開觀課提醒
                  </h3>
                  <p className="text-sm text-stone-700 leading-relaxed">{plan.safety_and_resources}</p>
                </div>
              </section>

              {/* Gentle Bridge to Professional View */}
              <div className="text-center no-print">
                <button
                  type="button"
                  onClick={() => setOutputView('professional')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-stone-100 text-stone-700 hover:bg-emerald-50 hover:text-emerald-900 text-xs font-bold transition-colors cursor-pointer"
                >
                  <GraduationCap size={15} />
                  想看這份教案的 108 課綱條文、評量規準或遊戲化八爪原理？點此切換「專業送審版」 →
                </button>
              </div>
            </div>
          ) : (
            /* VIEW 2: Full Professional & Submission View */
            <div className="space-y-6">
              {/* Worldview + Octalysis Radar + Plain Glossary */}
              <section className="grid lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-6 space-y-4">
                  <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-4">
                    <h3 className="text-lg font-bold text-emerald-950">🎮 設計理念與遊戲化世界觀</h3>
                    <p className="text-sm text-stone-700 leading-relaxed">{plan.design_rationale}</p>
                    <p className="text-xs text-stone-500 leading-relaxed">
                      <strong>受眾先備分析：</strong>
                      {plan.student_analysis}
                    </p>
                    <div className="grid gap-2.5 text-sm">
                      <div className="rounded-2xl bg-emerald-50/70 p-3">
                        <span className="text-xs font-bold text-emerald-800 block">🚀 啟動情境</span>
                        <p className="text-emerald-950">{plan.worldview.story_hook}</p>
                      </div>
                      <div className="rounded-2xl bg-amber-50/70 p-3">
                        <span className="text-xs font-bold text-amber-800 block">🦸 角色定位（CD1）</span>
                        <p className="text-amber-950">{plan.worldview.hero_role}</p>
                      </div>
                      <div className="rounded-2xl bg-sky-50/70 p-3">
                        <span className="text-xs font-bold text-sky-800 block">🎒 專屬載體（CD4）</span>
                        <p className="text-sky-950">{plan.worldview.signature_artifact}</p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-3">
                    <h3 className="text-base font-bold text-emerald-950">🐙 八爪動機佈局藍圖（附白話小詞典）</h3>
                    <p className="text-xs text-stone-700 leading-relaxed">
                      <strong>正向主引擎（CD1/2/3）：</strong>
                      {plan.octalysis_blueprint.white_hat_engine}
                    </p>
                    <p className="text-xs text-stone-700 leading-relaxed">
                      <strong>歸屬與合作（CD4/5）：</strong>
                      {plan.octalysis_blueprint.ownership_social}
                    </p>
                    <p className="text-xs text-stone-700 leading-relaxed">
                      <strong>好奇節奏與安全防線（CD6/7/8）：</strong>
                      {plan.octalysis_blueprint.curiosity_guardrail}
                    </p>
                    <div className="pt-2 border-t border-stone-100 grid sm:grid-cols-2 gap-1.5">
                      {(Object.keys(PLAIN_DRIVE_GLOSSARY) as CoreDriveId[]).map((id) => (
                        <div key={id} className="text-[11px] text-stone-600 bg-stone-50 rounded-lg px-2.5 py-1.5">
                          <strong className="text-emerald-800">
                            {id} {PLAIN_DRIVE_GLOSSARY[id].short}：
                          </strong>
                          {PLAIN_DRIVE_GLOSSARY[id].plain}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <OctalysisRadar
                    evaluation={plan.self_check}
                    title={`${plan.params.title}｜自動八爪自檢`}
                  />
                </div>
              </section>

              {/* Flow Learning & Deep Ecology Blueprint Cards */}
              {(plan.flow_blueprint || plan.deep_ecology_blueprint) && (
                <section className="grid lg:grid-cols-2 gap-6">
                  {plan.flow_blueprint && (
                    <div className="bg-white rounded-3xl border border-sky-200/80 shadow-sm p-6 space-y-3">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700">
                        <Waves size={15} />
                        <span>課堂動靜節奏（心流學習法 Flow Learning）</span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">心流學習四階段微節奏藍圖</h3>
                      <div className="space-y-2.5 text-xs text-stone-700 leading-relaxed">
                        <div className="rounded-2xl bg-sky-50/70 p-3.5">
                          <div className="font-bold text-sky-900 mb-0.5">動靜能量策略</div>
                          <p>{plan.flow_blueprint.rhythm_strategy}</p>
                        </div>
                        <div className="rounded-2xl bg-stone-50 p-3.5">
                          <div className="font-bold text-stone-700 mb-0.5">先體驗、再講解護欄</div>
                          <p>{plan.flow_blueprint.five_principles_guardrail}</p>
                        </div>
                        <div className="rounded-2xl bg-stone-50 p-3.5">
                          <div className="font-bold text-stone-700 mb-0.5">四階段轉場巧思</div>
                          <p>{plan.flow_blueprint.stage_transitions}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {plan.deep_ecology_blueprint && (
                    <div className="bg-white rounded-3xl border border-emerald-200/80 shadow-sm p-6 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                          <Leaf size={15} />
                          <span>土地與生命共好（深層生態學 Deep Ecology）</span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-bold">
                          {plan.deep_ecology_blueprint.grade_axis_stage}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-emerald-950">深層生態學價值與行動藍圖</h3>

                      <div className="flex flex-wrap gap-1.5">
                        {DEEP_ECOLOGY_ELEMENTS.map((el) => {
                          const active = plan.deep_ecology_blueprint?.selected_elements.includes(el.id);
                          return (
                            <span
                              key={el.id}
                              title={el.summary}
                              className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                                active
                                  ? 'bg-emerald-700 text-white border-emerald-700'
                                  : 'bg-stone-50 text-stone-400 border-stone-200'
                              }`}
                            >
                              {active ? '✦ ' : ''}
                              {el.name_zh}
                            </span>
                          );
                        })}
                      </div>

                      <div className="space-y-2 text-xs text-stone-700 leading-relaxed">
                        <p>
                          <strong className="text-emerald-900">夥伴視角轉向：</strong>
                          {plan.deep_ecology_blueprint.worldview_shift}
                        </p>
                        <div className="rounded-2xl bg-emerald-50/70 p-3 text-emerald-950">
                          <strong className="block text-emerald-800 mb-0.5">💬 關鍵追問（深化反思）</strong>
                          {plan.deep_ecology_blueprint.inquiry_prompt}
                        </div>
                        <p>
                          <strong className="text-emerald-900">延伸日常行動：</strong>
                          {plan.deep_ecology_blueprint.apron_action}
                        </p>
                        <p>
                          <strong className="text-emerald-900">簡單低耗材原則：</strong>
                          {plan.deep_ecology_blueprint.simple_means_note}
                        </p>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* Verified Curriculum / Audience Competency Table */}
              <section className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6">
                <h3 className="text-lg font-bold text-emerald-950 mb-4">
                  {plan.params.uses_moe_108
                    ? '📚 108 課綱核心素養、學習重點與議題融入（已查證原文）'
                    : `🎯 ${getCourseContextSpec(plan.params.course_type).short_zh}核心目標與帶走的能力／體驗`}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <tbody className="divide-y divide-stone-100">
                      <tr>
                        <td className="py-3 pr-4 font-bold text-stone-700 w-40 align-top">
                          {plan.params.uses_moe_108 ? '總綱核心素養' : '核心理念與價值'}
                        </td>
                        <td className="py-3 text-stone-700 space-y-1">
                          {plan.curriculum.general_core.map((c, i) => (
                            <div key={i}>• {c}</div>
                          ))}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-bold text-stone-700 align-top">
                          {plan.params.uses_moe_108 ? '領域核心素養' : '關鍵能力向度'}
                        </td>
                        <td className="py-3 text-stone-700 space-y-1">
                          {plan.curriculum.subject_core.map((c, i) => (
                            <div key={i}>• {c}</div>
                          ))}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-bold text-stone-700 align-top">
                          {plan.params.uses_moe_108 ? '學習表現' : '具體表現與產出'}
                        </td>
                        <td className="py-3 text-stone-700 space-y-1">
                          {plan.curriculum.learning_performance.map((c, i) => (
                            <div key={i}>• {c}</div>
                          ))}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-bold text-stone-700 align-top">
                          {plan.params.uses_moe_108 ? '學習內容' : '主題與活動內涵'}
                        </td>
                        <td className="py-3 text-stone-700 space-y-1">
                          {plan.curriculum.learning_content.map((c, i) => (
                            <div key={i}>• {c}</div>
                          ))}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-bold text-stone-700 align-top">
                          {plan.params.uses_moe_108 ? '議題融入實質內涵' : '融入議題與生活連結'}
                        </td>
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

              {/* Schedule Table (Submission Format) */}
              <section className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6">
                <h3 className="text-lg font-bold text-emerald-950 mb-4">
                  🗺️ 課程流程與任務關卡進度總表（{plan.params.time_summary}）
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-emerald-50 text-emerald-900">
                        <th className="p-3 text-left rounded-tl-xl">
                          {plan.params.is_open_class ||
                          plan.params.course_type === 'teacher_workshop' ||
                          plan.params.course_type === 'senior_learning'
                            ? '時段／階段'
                            : '週次／節次'}
                        </th>
                        <th className="p-3 text-left">關卡任務與活動</th>
                        <th className="p-3 text-left">動機標籤</th>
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
                            {row.flow_micro_rhythm && (
                              <p className="mt-1.5 text-[11px] text-sky-800 bg-sky-50/80 border border-sky-100 rounded-lg px-2.5 py-1 leading-snug">
                                <strong>🌊 心流微節奏：</strong>
                                {row.flow_micro_rhythm}
                              </p>
                            )}
                          </td>
                          <td className="p-3 align-top whitespace-nowrap">
                            <div className="flex flex-wrap gap-1">
                              {row.drive_tags.map((d) => (
                                <span
                                  key={d}
                                  title={`${d} ${PLAIN_DRIVE_GLOSSARY[d]?.short ?? ''}：${PLAIN_DRIVE_GLOSSARY[d]?.plain ?? ''}`}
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

              {/* GRASPS & Rubrics */}
              <section className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6 space-y-3">
                  <h3 className="text-lg font-bold text-emerald-950">🏆 真實情境表現任務（GRASPS）</h3>
                  <dl className="text-sm space-y-2">
                    <div>
                      <dt className="text-xs font-bold text-stone-400">目標（Goal）</dt>
                      <dd className="text-stone-700">{plan.grasps.goal}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-bold text-stone-400">角色 × 真實觀眾</dt>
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
                </div>

                <div className="lg:col-span-7 bg-white rounded-3xl border border-stone-200/80 shadow-sm p-6">
                  <h3 className="text-lg font-bold text-emerald-950 mb-4">🎖️ 成長型評量規準（Rubrics）</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sm:text-sm border-collapse">
                      <thead>
                        <tr className="bg-amber-50 text-amber-950">
                          <th className="p-3 text-left rounded-tl-xl">評量向度</th>
                          <th className="p-3 text-left">🥇 高階（3 分）</th>
                          <th className="p-3 text-left">🥈 達標（2 分）</th>
                          <th className="p-3 text-left rounded-tr-xl">🥉 起步（1 分）</th>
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
      )}
    </div>
  );
}
