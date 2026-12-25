#!/usr/bin/env bash
# Hetzner Rocky Linux 首次初始化腳本（掛載於 http://95.217.152.250/octalysis/）
# 執行方式：sudo bash deploy/setup-hetzner.sh

set -euo pipefail

APP_DIR="/var/www/html/octalysis"
REPO_URL="${1:-https://github.com/gavintux/gamification.git}"

echo "==> 1. 檢查並安裝 Node.js 22 與 Git"
if ! command -v node >/dev/null 2>&1; then
  dnf module reset nodejs -y || true
  dnf module enable nodejs:22 -y || curl -fsSL https://rpm.nodesource.com/setup_22.x | bash -
  dnf install -y nodejs git
fi
node -v
npm -v

echo "==> 2. 取得程式碼至 ${APP_DIR}"
mkdir -p "$(dirname "${APP_DIR}")"
if [ ! -d "${APP_DIR}/.git" ]; then
  git clone "${REPO_URL}" "${APP_DIR}"
else
  cd "${APP_DIR}"
  git pull origin main
fi

cd "${APP_DIR}"
echo "==> 3. 安裝依賴並建置前後端（子路徑 /octalysis/）"
npm ci
VITE_BASE_PATH=/octalysis/ npm run build

echo "==> 4. 初始化環境設定檔"
if [ ! -f "${APP_DIR}/server/.env" ]; then
  cp "${APP_DIR}/server/.env.example" "${APP_DIR}/server/.env"
  echo "⚠️  已建立 ${APP_DIR}/server/.env，請務必填寫 GEMINI_API_KEY 與 SCHOOL_PASSCODE！"
fi

echo "==> 5. 安裝 systemd 服務與 Rocky Linux Nginx (/octalysis/) 設定"
cp "${APP_DIR}/deploy/systemd/octalysis-studio.service" /etc/systemd/system/octalysis-studio.service
systemctl daemon-reload
systemctl enable --now octalysis-studio

mkdir -p /etc/nginx/default.d
cp "${APP_DIR}/deploy/nginx/octalysis-default.d.conf" /etc/nginx/default.d/octalysis.conf

if command -v setsebool >/dev/null 2>&1; then
  setsebool -P httpd_can_network_connect 1 || true
fi
if command -v chcon >/dev/null 2>&1; then
  chcon -Rt httpd_sys_content_t "${APP_DIR}/client/dist" || true
fi

nginx -t
systemctl enable --now nginx
systemctl reload nginx

echo "✅ 初始化完成！"
echo "請編輯 ${APP_DIR}/server/.env 填入 GEMINI_API_KEY 與 SCHOOL_PASSCODE 後執行："
echo "  sudo systemctl restart octalysis-studio"
echo "  curl http://127.0.0.1/octalysis/api/health"
echo "網站網址：http://95.217.152.250/octalysis/"
