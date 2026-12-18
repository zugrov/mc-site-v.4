# Деплой mc-site-v4 на VPS

Статический лендинг maxima consulting. Основной домен: **maxima-consulting.ru**.

Примечание: **maximaconsulting.ru** (без дефиса) на этот VPS не указывает — домен
проксируется через Cloudflare на отдельный сторонний сервис и к этому репозиторию
отношения не имеет.

## Требования

- Ubuntu/Debian VPS с nginx
- certbot (`certbot python3-certbot-nginx`)
- git, rsync
- DNS: A-записи `@` и `www` для maxima-consulting.ru → IP VPS

## Первоначальная установка

### 1. Директории

```bash
sudo mkdir -p /opt/maxima-consulting/apps
sudo mkdir -p /var/www/maxima-consulting/static/mc-site-v4
```

### 2. Clone репозитория

```bash
cd /opt/maxima-consulting/apps
git clone https://github.com/zugrov/mc-site-v.4.git
chmod +x mc-site-v.4/deploy/deploy.sh
```

### 3. Первый деплой файлов

```bash
/opt/maxima-consulting/apps/mc-site-v.4/deploy/deploy.sh
```

### 4. Nginx

```bash
sudo ln -sf /opt/maxima-consulting/apps/mc-site-v.4/deploy/nginx/maximaconsulting.conf \
  /etc/nginx/sites-enabled/maximaconsulting.conf

sudo nginx -t
sudo systemctl reload nginx
```

### 5. SSL (Let's Encrypt)

```bash
sudo certbot --nginx \
  -d maxima-consulting.ru \
  -d www.maxima-consulting.ru
```

Certbot добавит HTTPS-блоки и настроит редирект HTTP → HTTPS.

## Обновление после push в GitHub

**Основной путь:** push в ветку `main` → workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) по SSH под `root` запускает `deploy/deploy.sh` и `nginx -t && systemctl reload nginx`.

### Секреты GitHub Actions

В репозитории: Settings → Secrets and variables → Actions:

| Секрет | Описание |
|--------|----------|
| `VPS_HOST` | IP или hostname VPS |
| `VPS_SSH_KEY` | Приватный SSH-ключ (ed25519); публичная часть — в `/root/.ssh/authorized_keys` на VPS |

Однократно на VPS: clone в `/opt/maxima-consulting/apps/mc-site-v.4`, `chmod +x deploy/deploy.sh`.

### Ручной деплой (fallback)

```bash
/opt/maxima-consulting/apps/mc-site-v.4/deploy/deploy.sh
sudo nginx -t && sudo systemctl reload nginx
```

Скрипт выполняет `git pull origin main`, при наличии `blog-app/package.json` — **`npm ci --legacy-peer-deps && npm run build`** в `blog-app` (статика в `blog/`, обновление `sitemap.xml`), затем `rsync` в web root.

**Что попадает в web root (allowlist, с 16.12.2026).** Копируются только: корневые `*.html` (включая `404.html`), `assets/`, `blog/`, `guides/`, `premium/`, `sitemap.xml`, `robots.txt`, `favicon.ico`. Всё остальное (`server/`, `scripts/`, `blog-app/`, `content/`, `docs/`, `maxima-*-pro/`, `README.md`, `DEPLOY.md`, `.github/`, `Visual/`) в web root не публикуется и удаляется оттуда при деплое. Каталог `.well-known/` защищён фильтром `protect` — `--delete` его не сносит.

Папка **`Visual/`** (~исходники и тяжёлые видео) **не коммитится** (см. `.gitignore`) и **не попадает** в web root на production.

### Заголовки безопасности и HTTP/2

Заголовки лежат в отдельном сниппете `deploy/nginx/snippets/security-headers.conf`; `deploy.sh` копирует его в `/etc/nginx/snippets/security-headers.conf` перед применением конфига, а сам конфиг подключает его и на уровне `server`, и в каждом `location` со своим `add_header` — в nginx вложенный `add_header` отменяет наследование от `server`-уровня. HSTS намеренно не включён: браузер запомнит его надолго, и откат получится неполным. HTTP/2 включён директивой `http2 on;` (нужен nginx ≥ 1.25.1; на сервере 1.28.x).

Исключения `rsync`: `blog-app/node_modules`, `maxima-*-pro/node_modules`.

## Блог

Раздел `/blog/` — SSG из подпроекта `blog-app`, контент в `content/blog/*.mdx`. Сборка на VPS встроена в `deploy/deploy.sh`; локально: `cd blog-app && npm run build`.

**Инструкция по наполнению (новые статьи, frontmatter, MDX):** [docs/BLOG-CONTENT.md](docs/BLOG-CONTENT.md).

Nginx: `location /blog/` с `try_files` — см. `deploy/nginx/maximaconsulting.conf`.

## Проверка

- https://maxima-consulting.ru — лендинг
- https://maxima-consulting.ru/blog/ — статьи (раздел «Статьи»)
- https://maxima-consulting.ru/sitemap.xml
- https://maxima-consulting.ru/robots.txt
- https://maxima-consulting.ru/api/health — Lead API (должен вернуть `{"status":"ok"}`)

## Lead API (Node.js)

Формы на сайте отправляют заявки через `POST /api/lead`. Nginx проксирует `/api/` на локальный сервис.

### 1. Установка Node.js на VPS

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### 2. Зависимости и переменные окружения

```bash
cd /opt/maxima-consulting/apps/mc-site-v.4/server
npm install
cp ../.env.example .env
# Заполнить BITRIX24_WEBHOOK_URL, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
nano .env
```

### 3. systemd unit

Создать `/etc/systemd/system/maxima-lead-api.service`:

```ini
[Unit]
Description=Maxima Lead API
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/maxima-consulting/apps/mc-site-v.4/server
EnvironmentFile=/opt/maxima-consulting/apps/mc-site-v.4/server/.env
ExecStart=/usr/bin/node index.js
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable maxima-lead-api
sudo systemctl start maxima-lead-api
sudo systemctl status maxima-lead-api
```

Порт 3011 выбран, так как 3001 на VPS уже занят другим сервисом (docker-proxy).
При деплое на другой сервер проверяйте занятость порта командой `ss -ltnp`.

### 4. Проверка end-to-end

```bash
curl -s http://127.0.0.1:3011/api/health
curl -s -X POST http://127.0.0.1:3011/api/lead \
  -H 'Content-Type: application/json' \
  -d '{"name":"Тест","contact":"@testuser","role":"owner","industry":"trade","revenue":"under_20","question":"Тестовый вопрос для проверки","urgency":"researching","consent_pdn":true}'
```

После деплоя nginx перезагрузить: `sudo nginx -t && sudo systemctl reload nginx`

### 5. Копия заявки на почту (SMTP Mail.ru)

`POST /api/lead` и дозаполнение шлют текст заявки с ящика
`info@maxima-consulting.ru` на `LEAD_NOTIFY_TO`
(по умолчанию `maxima@mail.grokbot.com`). Новый диалог Telegram с сайта
(`telegram_dialog`) и повтор того же контакта за 30 дней шлют отдельное
письмо с темой `Обращение из Telegram с сайта [lead_id]` тем же отправителем
и тем же способом. В теме новый `lead_id` этой попытки, как у заявки формы.
В тексте дубля строка `Статус CRM: ↻ обновлена (дубль контакта)`. Повтор того
же чата в течение 60 секунд письмо не шлёт.
DNS менять не нужно: почта домена уже идёт через Mail.ru. Без `SMTP_USER` и
`SMTP_PASS` заявка сохраняется как обычно, письмо просто не уходит. Пароль не
коммитить: `deploy/deploy.sh` не перезаписывает `server/.env`.

В `/opt/maxima-consulting/apps/mc-site-v.4/server/.env`:

```bash
LEAD_NOTIFY_TO=maxima@mail.grokbot.com
LEAD_EMAIL_FROM=info@maxima-consulting.ru
SMTP_HOST=smtp.mail.ru
SMTP_PORT=465
SMTP_USER=info@maxima-consulting.ru
SMTP_PASS=пароль_ящика_или_пароль_приложения
```

Если в Mail.ru включена двухфакторная защита, `SMTP_PASS` — пароль приложения
для почтовой программы, не пароль входа на сайт.

```bash
sudo systemctl restart maxima-lead-api
```

Проверка тем же `curl` из пункта 4. Ответ `{"status":"ok",...}` не доказывает
доставку: письмо должно появиться на `maxima@mail.grokbot.com`. При ошибке
смотрите `lead_email_error` в логе заявок.

Запасной путь без SMTP: `RESEND_API_KEY` или `BREVO_API_KEY` и `LEAD_EMAIL_FROM`.
Если задан SMTP, используется он.

## Экспорт офлайн-конверсий в Яндекс.Метрику

Основной путь — **триггер по событию** (робот Bitrix24 → HTTP-вебхук на наш сервер).
Fallback — **ночной cron** (гарантия «не реже раза в сутки»).

Дедупликация ведётся по `lead_id` (серверный UUID), а не по ID сделки в CRM.

### 1. Переменные окружения

Добавить в `server/.env` (см. также `.env.example`):

```bash
YANDEX_METRIKA_COUNTER_ID=112291401
YANDEX_METRIKA_OAUTH_TOKEN=your_oauth_token
YANDEX_METRIKA_CURRENCY=RUB
BITRIX_CONVERSION_GOALS={"C2:UC_QUALIFIED":"qualified_lead","C2:UC_MEETING":"meeting_held","C2:WON":"won_diagnostic"}
BITRIX_UF_CLIENT_ID_CODE=
BITRIX_UF_YCLID_CODE=
BITRIX_UF_LEAD_ID_CODE=
BITRIX_WEBHOOK_SECRET=your_random_secret
BITRIX_LEAD_FIELD_CODES={"utm_source":"UF_CRM_UTM_SOURCE","client_id":"UF_CRM_CLIENT_ID","lead_id":"UF_CRM_LEAD_ID"}
BITRIX_DEFAULT_OWNER_ID=
TELEGRAM_MANAGER_CHAT_ID=
TELEGRAM_ESCALATION_CHAT_ID=
```

- `BITRIX_CONVERSION_GOALS` — JSON: ключ = `STATUS_ID` сделки, значение = идентификатор цели в Метрике.
- Для целей `won_*` передаётся сумма сделки (`OPPORTUNITY`) в офлайн-конверсии.

### 2. Робот Bitrix24 → вебхук (предпочтительно)

В CRM → Роботы и триггеры на нужных стадиях сделки добавить действие
«Исходящий вебхук» / «HTTP-запрос»:

```
POST https://maxima-consulting.ru/api/internal/bitrix-webhook?secret=YOUR_SECRET
Content-Type: application/json

{"deal_id":"{=Document:ID}","status_id":"{=Document:STATUS_ID}"}
```

Если робот недоступен на тарифе — работает только ночной cron (см. ниже).

### 3. Ручной запуск fallback-экспорта

```bash
cd /opt/maxima-consulting/apps/mc-site-v.4/server
npm run export:conversions
```

Логи: `server/data/conversion-export.log`

### 4. Cron fallback (ежедневно в 04:00 UTC)

```cron
0 4 * * * cd /opt/maxima-consulting/apps/mc-site-v.4/server && /usr/bin/node scripts/export-offline-conversions.js >> data/conversion-export-cron.log 2>&1
```

### 5. Проверка

1. Перевести сделку в стадию из `BITRIX_CONVERSION_GOALS` (или вызвать вебхук вручную).
2. Проверить `conversion-export.log` — статус `uploaded`, ключ `lead_id:goal`.
3. В Метрике — офлайн-конверсии (задержка до нескольких часов).

## SLA: автозадача и эскалация

При создании нового лида сервер автоматически:
1. Создаёт задачу в Bitrix24 (`tasks.task.add`) с дедлайном по SLA (15 мин в рабочее время).
2. Отправляет уведомление менеджеру в `TELEGRAM_MANAGER_CHAT_ID`.
3. Сохраняет задачу в `server/data/sla-tasks.json`.

Cron эскалации (каждые 5 минут):

```cron
*/5 * * * * cd /opt/maxima-consulting/apps/mc-site-v.4/server && /usr/bin/node scripts/check-sla-escalation.js >> data/sla-escalation-cron.log 2>&1
```

При просрочке SLA — уведомление в `TELEGRAM_ESCALATION_CHAT_ID`.

Ручная проверка:

```bash
cd /opt/maxima-consulting/apps/mc-site-v.4/server
npm run check:sla
```

## Дедупликация лидов

Повторная заявка с тем же телефоном/Telegram за 30 дней не создаёт новый лид в Bitrix —
добавляется комментарий к существующей карточке, в ответе API `crm_status: duplicate`.
Индекс контактов: `server/data/contacts-index.json`.

## Telegram deep-link и захват диалога (Этап 5)

Для связи на сайте: `@maxima_com`. Канал: `@maxima-cfo` (`t.me/maxima_cfo`). Ссылки с `data-tg-source` —
при клике JS генерирует `click_id`, отправляет beacon на `/api/telegram-click` и
перенаправляет в Telegram с payload `source_campaign-click_id`.

Бот принимает апдейты через webhook:

```bash
# В server/.env
TELEGRAM_WEBHOOK_SECRET=your_random_secret
TELEGRAM_BOT_USERNAME=maxima_consulting_leed_bot
```

Установка webhook (один раз после деплоя):

```bash
curl -F "url=https://maxima-consulting.ru/api/telegram/webhook/YOUR_SECRET" \
  "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook"
```

Проверка:

```bash
curl -s "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getWebhookInfo"
```

При `/start <payload>` бот:
1. Создаёт или обновляет лид в Bitrix24 с меткой `telegram_dialog`.
2. Отправляет приветственное сообщение пользователю.
3. Уведомляет sales owner в `TELEGRAM_CHAT_ID`.
4. Отправляет письмо на `LEAD_NOTIFY_TO` и для нового контакта, и для дубля
   за 30 дней. В теме новый `lead_id` этой попытки. Повтор того же чата
   в течение 60 секунд письмо не шлёт. Сбой почты пишется в `lead_email_error`
   и не отменяет шаги 1–3.
5. Отправляет офлайн-конверсию `telegram_dialog` в Метрику, если известен `client_id` или `yclid`.

Таблица соответствия кодов источников: `server/config/telegram-sources.json`.
Клики хранятся в `server/data/telegram-clicks.json` (TTL 24 часа).

Проверка beacon:

```bash
curl -s -X POST http://127.0.0.1:3011/api/telegram-click \
  -H 'Content-Type: application/json' \
  -d '{"click_id":"test1234","source_campaign":"site_organic","client_id":"123","landing_url":"https://maxima-consulting.ru/"}'
```



---

## Откат конфигурации nginx

Правки конфига вступают в силу только после `nginx -t && systemctl reload nginx`.
`deploy/deploy.sh` сам делает снимок текущего конфига перед `git pull` и **откатывает его,
если `nginx -t` не прошёл** (файл `.bak` во временном каталоге, в лог — причина отката).
Ручной откат, если конфиг всё же нужно вернуть:

```bash
# 1. Положить предыдущий конфиг из git на место
cd /opt/maxima-consulting/apps/mc-site-v.4
git show 49381941ba6ae5a018dff3375c6aa78ade9c9bcb:deploy/nginx/maximaconsulting.conf \
  | sudo tee /etc/nginx/sites-available/maximaconsulting.conf > /dev/null

# 2. Проверить и применить
sudo nginx -t && sudo systemctl reload nginx
```

Сниппет `/etc/nginx/snippets/security-headers.conf` после отката можно оставить: старый
конфиг его не подключает, на работу сайта он не влияет. Удалить:
`sudo rm -f /etc/nginx/snippets/security-headers.conf`.

## Откат изменений этого набора правок

Все правки лежат в одном pull request (ветка от `main` на коммите
`49381941ba6ae5a018dff3375c6aa78ade9c9bcb`). Откат целиком:

```bash
cd /opt/maxima-consulting/apps/mc-site-v.4
git revert <merge-commit>      # revert вернёт и удалённые файлы
# или жёсткий откат на исходный коммит:
# git reset --hard 49381941ba6ae5a018dff3375c6aa78ade9c9bcb
bash deploy/deploy.sh
```

Удалённые в PR файлы (например, `premium/assets/vendor/Draggable.min.js`) при `git revert`
возвращаются автоматически: revert отменяет удаление.
