"""Общие фрагменты для production-лендингов (согласие, lead-form, thank-you CSS)."""

OG_IMAGE_URL = "https://maxima-consulting.ru/assets/og-image.png"

# Локальные шрифты вместо fonts.googleapis.com (решение 16.12.2026).
# Подключается общий assets/fonts.css, preload — только для используемых семейств.
FONTS_HEAD_LANDING = """  <link rel="stylesheet" href="/assets/fonts.css?v=20261216" />
  <link rel="preload" href="/assets/fonts/manrope-normal-200-800-cyrillic.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="/assets/fonts/manrope-normal-200-800-latin.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="/assets/fonts/jetbrains-mono-normal-100-800-cyrillic.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="/assets/fonts/jetbrains-mono-normal-100-800-latin.woff2" as="font" type="font/woff2" crossorigin />"""

FONTS_HEAD_HOME = """  <link rel="stylesheet" href="/assets/fonts.css?v=20261216" />
  <link rel="preload" href="/assets/fonts/manrope-normal-200-800-cyrillic.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="/assets/fonts/manrope-normal-200-800-latin.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="/assets/fonts/cormorant-garamond-normal-300-700-cyrillic.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="/assets/fonts/cormorant-garamond-normal-300-700-latin.woff2" as="font" type="font/woff2" crossorigin />"""

FONTS_HEAD_LEGAL = """  <link rel="stylesheet" href="/assets/fonts.css?v=20261216" />
  <link rel="preload" href="/assets/fonts/inter-normal-100-900-cyrillic.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="/assets/fonts/inter-normal-100-900-latin.woff2" as="font" type="font/woff2" crossorigin />"""

# Счётчик Метрики и рекламные пиксели подключает assets/cookie-consent.js
# только после согласия. Пустой noscript-пиксель не ставим: он сработал бы без выбора.
YANDEX_METRIKA = """
  <!-- Аналитика и рекламные пиксели — только после согласия -->
  <script src="/assets/cookie-consent.js?v=20261216" defer></script>
"""

LEAD_FORM_SCRIPT = '<script src="assets/lead-form.js?v=20261218"></script>'

# Отдельное необязательное согласие на рассылку (ч. 1 ст. 18 38-ФЗ).
# Не ставить required и не отмечать по умолчанию.
MARKETING_CONSENT_LABEL = (
    "Согласен(на) получать информационные и рекламные сообщения "
    "об услугах maxima consulting. Необязательно, на отправку заявки не влияет."
)

# Класс js-reveal включает анимацию появления. Без него блоки видны сразу:
# страница остаётся читаемой без JavaScript и без IntersectionObserver.
REVEAL_BOOT_SCRIPT = (
    '<script>(function(){try{var reduced=window.matchMedia('
    '"(prefers-reduced-motion: reduce)").matches;if(!reduced&&'
    '"IntersectionObserver"in window)document.documentElement.classList.add("js-reveal");}'
    'catch(e){}})();</script>'
)


def open_graph_meta(url):
    return (
        f'  <meta property="og:url" content="{url}" />\n'
        f'  <meta property="og:image" content="{OG_IMAGE_URL}" />\n'
        '  <meta property="og:image:width" content="1200" />\n'
        '  <meta property="og:image:height" content="630" />\n'
        '  <meta name="twitter:card" content="summary_large_image" />'
    )

LEAD_FORM_HIDDEN_FIELDS = """
              <div class="honeypot" aria-hidden="true">
                <label for="middle_name">Middle name</label>
                <input type="text" name="middle_name" id="middle_name" tabindex="-1" autocomplete="off" />
              </div>
              <input type="hidden" name="utm_source" />
              <input type="hidden" name="utm_medium" />
              <input type="hidden" name="utm_campaign" />
              <input type="hidden" name="utm_content" />
              <input type="hidden" name="utm_term" />
              <input type="hidden" name="utm_campaign_name" />
              <input type="hidden" name="yclid" />
              <input type="hidden" name="client_id" />
              <input type="hidden" name="landing_url" />
              <input type="hidden" name="referrer" />
              <input type="hidden" name="client_id_missing" />
"""

LEAD_THANKYOU_CSS = """
.form-global-error {
  margin-bottom: 16px;
  padding: 12px 14px;
  border-radius: 8px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #f09a92;
  font-size: 13px;
  line-height: 1.5;
}
.lead-thankyou__title { font-size: 22px; font-weight: 700; margin-bottom: 12px; }
.lead-thankyou__text { font-size: 15px; color: #a2aba1; line-height: 1.6; margin-bottom: 10px; }
.lead-thankyou__id { font-size: 14px; margin-bottom: 16px; }
.lead-thankyou__list { margin: 0 0 20px 18px; font-size: 14px; color: #a2aba1; line-height: 1.6; }
.lead-thankyou__list a { color: #0d9488; text-decoration: underline; }
.lead-step2 { margin-top: 24px; padding-top: 24px; border-top: 1px solid rgba(0,0,0,.12); }
.lead-step2__title { font-size: 16px; font-weight: 600; margin-bottom: 16px; }
.lead-step2__form .form-group { margin-bottom: 14px; }
.lead-step2__form label { display: block; font-size: 12px; margin-bottom: 6px; }
.lead-step2__form select { width: 100%; padding: 10px; border-radius: 6px; border: 1px solid rgba(0,0,0,.15); }
.lead-step2__submit { margin-top: 8px; }
.lead-step2__skip, .lead-step2__done { margin-top: 10px; font-size: 12px; color: #9aa39a; text-align: center; }
.lead-step2__status { margin: 10px 0 0; font-size: 12px; line-height: 1.45; color: #a2aba1; text-align: center; }
.lead-step2__status--error { color: #f09a92; }
.form-error { display: block; margin-top: 4px; font-size: 12px; color: #f09a92; }
"""

