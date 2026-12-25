# 🐙 我愛玩・遊戲化課程設計室（Octalysis Course Studio）

> 秉持 **「我愛玩（從愛出發 · 探訪自我 · 玩創未來）」** 教育理念，整合周郁凱 **Octalysis 八爪分析法** 與 **教育部 108 國小課綱零幻覺索引**，提供 **Web 互動平台** 與 **Obsidian `campus-gamification` Skill** 雙端無縫同步的國小遊戲化課程設計與診斷系統。

## 兩大核心功能

1. **🔍 01｜八爪分析法課程診斷**
   - 支援貼上課程文字、拖曳上傳 Obsidian `.md` 或 Word `.docx` 教案。
   - 產出互動式官方八角幾何 SVG 雷達圖（點擊任一爪查看課文證據、亮點與盲點）、官方八角總分（`0–800`）與國小加權百分制（`0–100`）、白帽／黑帽與內在／外在比例、淺層 PBL 貼紙陷阱與 CD8 兒少安全警示。
   - 提供玩家旅程四階段檢核與 Top 3「最小改動・最大升級」Before/After 建議，並支援**一鍵微創升級原教案**與下載 Obsidian `.md`／SVG 雷達圖。

2. **✨ 02｜遊戲化校訂課程生成器**
   - 僅需輸入 **`[課程名稱]`、`[節數]`、`[年級]`** 三個參數，後端自動依 108 總綱表 4 檢核節數、低年級自動鎖定對應《生活課程》，並直接檢索內建 14 份 108 國小精煉課綱 JSON（零幻覺不杜撰編碼）。
   - 內建學校願景與擁有者習氣預設檔（宜蘭縣憲明國小「我愛玩」／一般國小通用／自然童軍型，外校老師可自由修改）與 4 種遊戲化主線風格。
   - 自動閉環執行一次八爪自檢，並支援一鍵下載 **100% 相容 `gavintux/campus` 的 Obsidian `.md`**（含完整 YAML 屬性）或直接透過 `obsidian://` URI 寫入 Vault。

## 雙軌存取模式（校內＋外校研習共用）

- **🏫 校內教師通關碼**：伺服器 `.env` 設定 `GEMINI_API_KEY` 與 `SCHOOL_PASSCODE`，校內夥伴輸入通關碼即可免申請金鑰使用。
- **🔑 外校研習自帶 Key（BYOK）**：外校老師可於右上角「存取設定」填入自己的免費 Google Gemini API Key（僅存於瀏覽器本機，不儲存於伺服器）。

## 本機開發啟動

```bash
# 1. 若有更新 ~/github/campus 的八爪規準或 108 課綱索引，可先同步：
bash scripts/sync-campus-core.sh

# 2. 安裝相依套件並建立環境檔
npm install
cp server/.env.example server/.env   # 填入 GEMINI_API_KEY（選填 SCHOOL_PASSCODE）

# 3. 跑單元測試（驗證與 Python octalysis_tool.py 100% 計分一致）
npm test

# 4. 啟動開發環境（API: http://127.0.0.1:3200 / Web: http://localhost:5173）
npm run dev
```

## 正式環境部署（Hetzner `95.217.152.250/octalysis/`）

詳見 [`deploy/DEPLOY.md`](deploy/DEPLOY.md)。

---

## 📮 聯絡與贊助 (Support)

如果您喜歡這套「我愛玩・遊戲化課程設計室」，歡迎透過以下方式聯繫作者或給予支持：

* **作者**: Linkc
* **個人網站**: [Linkc Portal](https://gavintux.github.io/yi/)
* **Blog**: [Linkc's Blog](https://2blog.ilc.edu.tw/linkc/)

<a href="https://www.buymeacoffee.com/gavintux" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" style="height: 60px !important;width: 217px !important;" ></a>
