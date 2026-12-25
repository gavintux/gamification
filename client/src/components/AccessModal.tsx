import { useState } from 'react';
import { CheckCircle2, ExternalLink, KeyRound, School, ShieldCheck, X } from 'lucide-react';
import {
  saveCredentials,
  verifyAccess,
  type AccessCredentials,
  type HealthResponse,
} from '../lib/api.js';

interface Props {
  open: boolean;
  onClose: () => void;
  credentials: AccessCredentials;
  onChange: (next: AccessCredentials) => void;
  health: HealthResponse | null;
}

export function AccessModal({ open, onClose, credentials, onChange, health }: Props) {
  const [draft, setDraft] = useState<AccessCredentials>(credentials);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!open) return null;

  const handleSaveAndVerify = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await verifyAccess(draft);
      saveCredentials(draft);
      onChange(draft);
      setFeedback({ type: 'ok', text: res.message });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : '驗證失敗，請檢查輸入內容。',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 backdrop-blur-xs p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-stone-200 max-w-lg w-full overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-emerald-900 to-emerald-700 text-white">
          <div className="flex items-center gap-2.5">
            <KeyRound size={20} className="text-emerald-200" />
            <h3 className="font-bold text-lg">存取設定（校內通關碼 ／ 研習自帶金鑰）</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-stone-100 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setDraft((d) => ({ ...d, mode: 'passcode' }));
                setFeedback(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                draft.mode === 'passcode'
                  ? 'bg-white text-emerald-900 shadow-xs'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              <School size={16} />
              校內教師通關碼
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft((d) => ({ ...d, mode: 'byok' }));
                setFeedback(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                draft.mode === 'byok'
                  ? 'bg-white text-amber-900 shadow-xs'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              <KeyRound size={16} />
              外校研習自帶 Key
            </button>
          </div>

          {draft.mode === 'passcode' ? (
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-stone-700">
                輸入校內通關碼
              </label>
              <input
                type="password"
                value={draft.passcode}
                onChange={(e) => setDraft((d) => ({ ...d, passcode: e.target.value }))}
                placeholder="請輸入校長／校內共用通關碼"
                className="w-full rounded-xl border border-stone-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <p className="text-xs text-stone-500 leading-relaxed">
                {health?.auth.passcodeRequired
                  ? '通過驗證後將使用本校伺服器共用 Gemini 額度，無須另申請金鑰。'
                  : '目前伺服器為本機／開放模式，若伺服器已設定 GEMINI_API_KEY 可直接點擊驗證連線。'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-semibold text-stone-700">
                  您的 Google Gemini API Key（BYOK）
                </label>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  免費申請 Key
                  <ExternalLink size={12} />
                </a>
              </div>
              <input
                type="password"
                value={draft.apiKey}
                onChange={(e) => setDraft((d) => ({ ...d, apiKey: e.target.value }))}
                placeholder="AIzaSy..."
                className="w-full rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  選用 Gemini 模型
                </label>
                <select
                  value={draft.model}
                  onChange={(e) => setDraft((d) => ({ ...d, model: e.target.value }))}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="gemini-2.5-flash">gemini-2.5-flash（預設・速度快且免費額度高）</option>
                  <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite（最輕快）</option>
                  <option value="gemini-2.5-pro">gemini-2.5-pro（高深度分析・僅限 BYOK）</option>
                </select>
              </div>
              <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200/80 p-3 text-xs text-amber-900">
                <ShieldCheck size={16} className="shrink-0 mt-0.5 text-amber-700" />
                <span>
                  您的 API Key 僅保存在您自己瀏覽器的本機儲存空間，發送分析請求時直傳 Google Gemini，
                  <strong>本伺服器絕不記錄或保存您的金鑰</strong>。
                </span>
              </div>
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-xs font-medium flex items-start gap-2 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                  : 'bg-rose-50 text-rose-900 border border-rose-200'
              }`}
            >
              {feedback.type === 'ok' && <CheckCircle2 size={15} className="shrink-0 mt-0.5" />}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
            >
              關閉
            </button>
            <button
              type="button"
              disabled={testing}
              onClick={handleSaveAndVerify}
              className="px-5 py-2.5 rounded-xl text-sm font-bold bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {testing ? '驗證中…' : '儲存並測試連線'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
