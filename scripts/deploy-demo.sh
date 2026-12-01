#!/usr/bin/env bash
# Nasazení DEMO verze (smyšlená data, databáze v paměti) na Vercel.
# Vyžaduje VERCEL_TOKEN (v cloudovém prostředí ho doplní proxy). Spuštění: bash scripts/deploy-demo.sh
set -euo pipefail
SECRET_FILE=".vercel/demo-secrets"
mkdir -p .vercel
if [ ! -f "$SECRET_FILE" ]; then
  echo "DEMO_SESSION_SECRET=$(openssl rand -hex 32)" > "$SECRET_FILE"
  echo "STORAGE_URL_SECRET=$(openssl rand -hex 32)" >> "$SECRET_FILE"
  echo "CRON_SECRET=$(openssl rand -hex 24)" >> "$SECRET_FILE"
fi
# shellcheck disable=SC1090
source "$SECRET_FILE"
npx --yes vercel@latest deploy --prod --yes --token "${VERCEL_TOKEN:-dummy}" \
  --build-env DEMO_MODE=true \
  --env DEMO_MODE=true \
  --env DEMO_SESSION_SECRET="$DEMO_SESSION_SECRET" \
  --env STORAGE_URL_SECRET="$STORAGE_URL_SECRET" \
  --env CRON_SECRET="$CRON_SECRET"
