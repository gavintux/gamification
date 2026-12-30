# Linux VPS（Rocky Linux `/octalysis/`）部署指南

本專案採用 Rocky Linux Nginx 子路徑掛載架構（掛載於 **`/octalysis/`**），後端監聽 `127.0.0.1:3200`，不影響同主機上其他既有的子路徑與根路徑服務。

---

## 一、主機首次初始化（一次性）

```bash
ssh <YOUR_SSH_USER>@<YOUR_SERVER_IP>
sudo mkdir -p /var/www/html
sudo git clone https://github.com/gavintux/gamification.git /var/www/html/octalysis
cd /var/www/html/octalysis
sudo bash deploy/setup-hetzner.sh
```

接著編輯 `/var/www/html/octalysis/server/.env`，填入：
```ini
PORT=3200
HOST=127.0.0.1
GEMINI_API_KEY=您的伺服器共用_Gemini_API_Key
SCHOOL_PASSCODE=您的校內教師通關碼
GEMINI_MODEL=gemini-2.5-flash
RATE_LIMIT_PER_MIN=15
```

重啟並驗證健康檢查：
```bash
sudo systemctl restart octalysis-studio
curl http://127.0.0.1/octalysis/api/health
```

---

## 二、GitHub Actions 自動部署設定

於 GitHub 專案 **Settings → Secrets and variables → Actions** 新增：
- `HETZNER_HOST`：您的 VPS 主機 IP 或網域
- `HETZNER_USER`：具備部署權限的 SSH 使用者帳號
- `HETZNER_SSH_KEY`：SSH 私鑰全文
- `HETZNER_PORT`：（選填，預設 `22`）

之後於 GitHub 網頁版開啟專案 → **Add file → Create new file**：
- 檔名輸入：`.github/workflows/deploy.yml`
- 內容複製本專案的 [`deploy/github-actions-deploy.yml`](github-actions-deploy.yml) 並 Commit。

啟用後，每次 `git push origin main` 便會自動跑測試、建置並同步部署至您的 VPS `/octalysis/`！
