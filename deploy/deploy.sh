#!/usr/bin/env bash
# Деплой статики, nginx-конфига и Lead API.
# Юнит API по умолчанию — maxima-lead-api (см. DEPLOY.md).
# Другое имя: API_SYSTEMD_SERVICE=my-api ./deploy/deploy.sh
set -euo pipefail

SRC="/opt/maxima-consulting/apps/mc-site-v.4"
DST="/var/www/maxima-consulting/static/mc-site-v4"
API_SYSTEMD_SERVICE="${API_SYSTEMD_SERVICE:-maxima-lead-api}"
NGINX_AVAILABLE="${NGINX_AVAILABLE:-/etc/nginx/sites-available/maximaconsulting.conf}"
NGINX_ENABLED="${NGINX_ENABLED:-/etc/nginx/sites-enabled/maximaconsulting.conf}"
NGINX_SRC="$SRC/deploy/nginx/maximaconsulting.conf"
NGINX_SRC_SNIPPET="$SRC/deploy/nginx/snippets/security-headers.conf"
NGINX_SNIPPET_TARGET="/etc/nginx/snippets/security-headers.conf"

NGINX_BACKUP="$(mktemp)"
NGINX_HAD_PREVIOUS=0

cleanup() {
  rm -f "$NGINX_BACKUP"
}
trap cleanup EXIT

# Снимок текущего конфига до git pull: симлинк может указывать в репозиторий.
if [[ -e "$NGINX_ENABLED" || -L "$NGINX_ENABLED" ]]; then
  cp -L "$NGINX_ENABLED" "$NGINX_BACKUP"
  NGINX_HAD_PREVIOUS=1
elif [[ -e "$NGINX_AVAILABLE" || -L "$NGINX_AVAILABLE" ]]; then
  cp -L "$NGINX_AVAILABLE" "$NGINX_BACKUP"
  NGINX_HAD_PREVIOUS=1
fi

cd "$SRC"
# Сборка меняет blog/ и sitemap.xml. Сбрасываем их до pull,
# иначе git откажется обновлять ещё отслеживаемые пути.
git checkout -- sitemap.xml || true
git checkout -- blog || true
git clean -fd -- blog || true
git pull origin main

if [[ -f blog-app/package.json ]]; then
  (cd blog-app && npm ci --legacy-peer-deps && npm run build)
fi

mkdir -p "$DST"

# В web root попадает только публичная статика (решение владельца 16.12.2026).
# Allowlist вместо --exclude: исходники server/, scripts/, blog-app/, content/,
# docs/ и приложения maxima-*-pro больше не публикуются и удаляются из web root.
# .well-known защищён фильтром protect — иначе --delete сносит каталог продления
# сертификата и продление Let's Encrypt падает.
rsync -av --delete --delete-excluded \
  --filter='protect /.well-known/***' \
  --exclude='.git/' \
  --exclude='.github/' \
  --exclude='.cursor/' \
  --exclude='Visual/' \
  --exclude='server/' \
  --exclude='scripts/' \
  --exclude='blog-app/' \
  --exclude='content/' \
  --exclude='docs/' \
  --exclude='maxima-consulting-pro/' \
  --exclude='maxima-financial-diagnostics-pro/' \
  --exclude='maxima-nds-2026-pro/' \
  --exclude='node_modules/' \
  --exclude='/variant-*.html' \
  --exclude='/preview-*.html' \
  --include='*.html' \
  --include='assets/' \
  --include='assets/***' \
  --include='blog/' \
  --include='blog/***' \
  --include='guides/' \
  --include='guides/***' \
  --include='premium/' \
  --include='premium/***' \
  --include='sitemap.xml' \
  --include='robots.txt' \
  --include='favicon.ico' \
  --exclude='*' \
  "$SRC/" "$DST/"

apply_nginx_config() {
  if [[ ! -f "$NGINX_SRC" ]]; then
    echo "Нет файла nginx-конфига: $NGINX_SRC" >&2
    return 1
  fi

  # Сниппет security-headers ставим до конфига: конфиг на него ссылается,
  # и без файла nginx -t не пройдёт. Откат конфига описан в DEPLOY.md.
  if [[ -f "$NGINX_SRC_SNIPPET" ]]; then
    mkdir -p "$(dirname "$NGINX_SNIPPET_TARGET")"
    cp "$NGINX_SRC_SNIPPET" "$NGINX_SNIPPET_TARGET"
  fi

  mkdir -p "$(dirname "$NGINX_AVAILABLE")"
  cp "$NGINX_SRC" "$NGINX_AVAILABLE"
  ln -sfn "$NGINX_AVAILABLE" "$NGINX_ENABLED"

  if nginx -t; then
    systemctl reload nginx
    echo "Nginx config applied"
    return 0
  fi

  echo "nginx -t не прошёл, откатываю предыдущий конфиг" >&2
  if [[ "$NGINX_HAD_PREVIOUS" -eq 1 && -s "$NGINX_BACKUP" ]]; then
    cp "$NGINX_BACKUP" "$NGINX_AVAILABLE"
    ln -sfn "$NGINX_AVAILABLE" "$NGINX_ENABLED"
    nginx -t || true
  else
    rm -f "$NGINX_ENABLED"
    rm -f "$NGINX_AVAILABLE"
  fi
  return 1
}

apply_nginx_config

if [[ -f "$SRC/server/package.json" ]]; then
  (cd "$SRC/server" && npm ci --omit=dev)
fi

if ! systemctl cat "${API_SYSTEMD_SERVICE}.service" >/dev/null 2>&1; then
  echo "Не найден systemd-unit ${API_SYSTEMD_SERVICE}.service." >&2
  echo "Ожидается maxima-lead-api (DEPLOY.md). Имя задаётся переменной API_SYSTEMD_SERVICE." >&2
  exit 1
fi

systemctl restart "$API_SYSTEMD_SERVICE"
systemctl is-active --quiet "$API_SYSTEMD_SERVICE"
echo "API service restarted: $API_SYSTEMD_SERVICE"
echo "Deployed to $DST"
