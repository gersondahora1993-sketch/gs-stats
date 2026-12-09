#!/usr/bin/env bash
# GS Stats — instalação em VPS Linux (Ubuntu 22.04/24.04) com systemd + Nginx.
# Uso: sudo bash deploy/setup-vps.sh stats.seudominio.com
set -euo pipefail

DOMAIN="${1:-stats.seudominio.com}"
APP_DIR="/opt/gs-stats"
APP_USER="gsstats"

echo "==> Instalando dependências do sistema"
apt-get update -y
apt-get install -y curl git nginx ca-certificates
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs
node -v

echo "==> Criando usuário e diretório"
id -u "$APP_USER" >/dev/null 2>&1 || useradd -r -m -d "$APP_DIR" -s /usr/sbin/nologin "$APP_USER"
mkdir -p "$APP_DIR"
chown -R "$APP_USER":"$APP_USER" "$APP_DIR"

echo "==> Copie o projeto para $APP_DIR e rode:"
cat <<'STEPS'
  cd /opt/gs-stats
  npm ci
  cp .env.example .env
  # edite DATABASE_URL e chaves de API
  npx prisma generate
  npx prisma db push
  npm run db:seed
  npm run build

  sudo cp deploy/gs-stats.service /etc/systemd/system/
  sudo sed -i "s#/opt/gs-stats#/opt/gs-stats#g" /etc/systemd/system/gs-stats.service
  sudo systemctl daemon-reload
  sudo systemctl enable --now gs-stats

  sudo cp deploy/nginx.conf /etc/nginx/sites-available/gs-stats
  sudo sed -i "s/stats.seudominio.com/SEU_DOMINIO/g" /etc/nginx/sites-available/gs-stats
  sudo ln -sf /etc/nginx/sites-available/gs-stats /etc/nginx/sites-enabled/gs-stats
  sudo nginx -t && sudo systemctl reload nginx

  sudo apt-get install -y certbot python3-certbot-nginx
  sudo certbot --nginx -d SEU_DOMINIO
STEPS

echo "==> Domínio configurado: $DOMAIN"
echo "==> Alternativa Docker: docker compose up -d --build"
