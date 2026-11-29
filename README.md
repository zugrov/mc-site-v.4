# maxima consulting — сайт

Статический сайт [maxima-consulting.ru](https://maxima-consulting.ru) и API заявок.

Ветка `redesign-awwwards` — редизайн «Ясность в деньгах».
В `main` не вливать без отдельной команды: merge публикует сайт.

## Важно: слияние в `main` публикует боевой сайт

**Merge в ветку `main` автоматически выкладывает сайт maxima-consulting.ru.**

Push или merge в `main` запускает
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): GitHub Actions
по SSH делает `git pull` на VPS и запускает `deploy/deploy.sh`. Отдельной
кнопки «опубликовать» нет. Черновики держите в отдельных ветках и в draft
pull request. Не мержите pull request в `main`, пока страницы не готовы
к публикации, и не пушьте в `main` напрямую.

Подробности сервера: [DEPLOY.md](DEPLOY.md).

## Структура

| Путь | Назначение |
| --- | --- |
| `index.html`, `uslugi.html`, лендинги `*.html` | Публичные страницы |
| `guides/` | Гайды |
| `content/blog/` | Исходники статей (MDX) |
| `public/images/blog/` | Обложки. Сборка копирует их в блог |
| `blog-app/` | Сборка блога (Vite + пререндер) |
| `blog/` | Результат сборки. В этой ветке страницы редизайна остаются в git; правило `.gitignore` не снимает уже отслеживаемые файлы |
| `sitemap.xml` | Карта сайта. Её перезаписывает сборка блога |
| `server/` | Lead API: формы сайта → Bitrix24 и Telegram |
| `deploy/` | nginx и `deploy/deploy.sh` |
| `assets/` | Стили, скрипты, медиа |
| `preview-*.html`, `variant-*.html` | Черновики. В `<head>` стоит `noindex, nofollow` |
| `robots.txt` | Правила для публичного сайта. Черновики им не закрываются |
| `docs/BLOG-CONTENT.md` | Как добавлять статьи |

## Локально

Блог (результат в `blog/`, обновляется `sitemap.xml`):

```bash
cd blog-app && npm ci --legacy-peer-deps && npm run build
```

API заявок:

```bash
cd server && npm ci && npm test
```

## Лицензии

- **Manrope** — SIL Open Font License 1.1. Подмножество latin + cyrillic в `assets/fonts/manrope-var.woff2`.
- **JetBrains Mono** — SIL Open Font License 1.1. Подмножество latin + cyrillic в `assets/fonts/jetbrains-mono-var.woff2`.
- Текст лицензии: `assets/fonts/OFL.txt` и https://openfontlicense.org
- Иконки — инлайновые SVG в духе [Lucide](https://lucide.dev) (ISC). Платных шрифтов, стоков и библиотек нет.
- Google Fonts не используется.

## Открытые вопросы

Решения владельца из раздела 4.13 ТЗ, которые ещё открыты, помечены `TODO(owner):`:
черновики `variant-*.html` / `preview-*.html`. ИНН указан в секции контактов главной.

Уже решено: description главной нейтральный, строка FAQ про 7 дней остаётся,
публичный Telegram везде `@maxima_com`. Фотосессии пока нет: портреты
`assets/founder-maxim.jpg` и `assets/photo.png` не менялись.
