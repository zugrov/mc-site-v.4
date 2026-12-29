(function () {
  'use strict';

  // Пустая строка — код VK Pixel (Top.Mail.ru) не загружается.
  // Подставьте ID счётчика VK Рекламы, когда он будет известен.
  var VK_PIXEL_ID = '';
  var METRIKA_ID = 112291401;
  var STORAGE_KEY = 'mc_cookie_consent';

  // Только сама страница /premium и /premium/ (не /premium-*), с завершающим слэшем или без.
  function isPremiumPath() {
    var path = window.location.pathname.replace(/\/index\.html$/, '');
    return path === '/premium' || path === '/premium/';
  }
  var MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

  window.MC_VK_PIXEL_ID = VK_PIXEL_ID;
  window.MC_METRIKA_ID = METRIKA_ID;

  function readConsent() {
    try {
      var stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'accepted' || stored === 'declined') {
        return stored;
      }
    } catch (error) {
      // localStorage может быть недоступен
    }

    var match = document.cookie.match(
      /(?:^|; )mc_cookie_consent=(accepted|declined)(?:;|$)/,
    );
    return match ? match[1] : '';
  }

  function writeConsent(value) {
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch (error) {
      // ignore
    }
    document.cookie = STORAGE_KEY + '=' + value
      + '; path=/; max-age=' + MAX_AGE_SECONDS + '; SameSite=Lax';
  }

  function loadMetrika() {
    if (window.__mcMetrikaLoaded) {
      return;
    }
    window.__mcMetrikaLoaded = true;

    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () {
        (m[i].a = m[i].a || []).push(arguments);
      };
      m[i].l = 1 * new Date();
      for (var j = 0; j < document.scripts.length; j += 1) {
        if (document.scripts[j].src === r) {
          return;
        }
      }
      k = e.createElement(t);
      a = e.getElementsByTagName(t)[0];
      k.async = 1;
      k.src = r;
      a.parentNode.insertBefore(k, a);
    }(
      window,
      document,
      'script',
      'https://mc.yandex.ru/metrika/tag.js?id=' + METRIKA_ID,
      'ym',
    ));

    window.ym(METRIKA_ID, 'init', {
      ssr: true,
      webvisor: true,
      clickmap: true,
      ecommerce: 'dataLayer',
      referrer: document.referrer,
      url: location.href,
      accurateTrackBounce: true,
      trackLinks: true,
    });
  }

  function loadVkPixel() {
    if (!VK_PIXEL_ID || window.__mcVkLoaded) {
      return;
    }
    window.__mcVkLoaded = true;

    var tmr = window._tmr || (window._tmr = []);
    tmr.push({
      id: VK_PIXEL_ID,
      type: 'pageView',
      start: (new Date()).getTime(),
    });

    (function (d, w, id) {
      if (d.getElementById(id)) {
        return;
      }
      var ts = d.createElement('script');
      ts.type = 'text/javascript';
      ts.async = true;
      ts.id = id;
      ts.src = 'https://top-fwz1.mail.ru/js/code.js';
      var insert = function () {
        var s = d.getElementsByTagName('script')[0];
        s.parentNode.insertBefore(ts, s);
      };
      if (w.opera == '[object Opera]') {
        d.addEventListener('DOMContentLoaded', insert, false);
      } else {
        insert();
      }
    }(document, window, 'tmr-code'));
  }

  function enableTrackers() {
    loadMetrika();
    loadVkPixel();
    document.dispatchEvent(new CustomEvent('mc:consent-accepted'));
  }

  function bannerRule() {
    var shared = 'border-radius:14px;background:#111313;color:#eeeae1;'
      + 'border:1px solid rgba(238,234,225,.14);'
      + 'box-shadow:0 18px 50px rgba(0,0,0,.35);font-family:inherit;';
    if (isPremiumPath()) {
      return '#mc-cookie-banner{position:fixed;z-index:80;left:auto;right:16px;'
        + 'bottom:16px;width:min(360px,calc(100% - 32px));max-width:360px;'
        + 'margin:0;padding:14px 14px 12px;' + shared
        + 'font-size:13px;line-height:1.4}';
    }
    return '#mc-cookie-banner{position:fixed;z-index:80;left:16px;right:16px;'
      + 'bottom:16px;max-width:460px;margin-right:auto;padding:18px 18px 16px;'
      + shared + 'font-size:14px;line-height:1.5}';
  }

  function injectStyles() {
    if (document.getElementById('mc-cookie-consent-style')) {
      return;
    }
    var style = document.createElement('style');
    style.id = 'mc-cookie-consent-style';
    var rules = [
      bannerRule(),
      '#mc-cookie-banner p{margin:0;color:#eeeae1}',
      '#mc-cookie-banner a{color:#ccfbf1;text-decoration:underline}',
      '#mc-cookie-banner__actions{display:flex;flex-wrap:wrap;gap:8px;',
      'margin-top:14px}',
      '#mc-cookie-banner button{font:inherit;cursor:pointer;border-radius:8px;',
      'min-height:44px;padding:0 14px;font-size:13px;font-weight:700}',
      // Текст на бирюзовом фоне: тёмный #0a0b0b (5.26:1 на #0d9488).
      '#mc-cookie-banner [data-consent="accepted"]{border:0;background:#0d9488;',
      'color:#0a0b0b}',
      '#mc-cookie-banner [data-consent="accepted"]:hover{background:#12a196}',
      '#mc-cookie-banner [data-consent="declined"]{background:transparent;',
      'color:#eeeae1;border:1px solid rgba(238,234,225,.28)}',
      '@media print{#mc-cookie-banner{display:none!important}}',
    ];
    if (isPremiumPath()) {
      rules.push(
        '#mc-cookie-banner{display:flex;align-items:center;gap:8px;padding:8px 10px}',
        '#mc-cookie-banner p{flex:1;font-size:12px;line-height:1.25}',
        '#mc-cookie-banner__actions{flex:none;margin-top:0;gap:6px}',
        '#mc-cookie-banner button{min-height:28px;padding:0 8px;font-size:12px}'
      );
    }
    style.textContent = rules.join('');
    document.head.appendChild(style);
  }

  function showBanner() {
    if (document.getElementById('mc-cookie-banner')) {
      return;
    }
    injectStyles();
    var banner = document.createElement('div');
    banner.id = 'mc-cookie-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'Согласие на аналитику и cookies');
    var premiumPage = isPremiumPath();
    var consentText = premiumPage
      ? 'Аналитика — после согласия. '
      : 'Яндекс Метрика и рекламные пиксели включаются только после '
        + 'согласия. Выбор запоминается на этом устройстве. ';
    if (document.body.hasAttribute('data-cutaway')) {
      consentText = 'Метрика и рекламные пиксели работают только с вашего согласия. ';
    }
    banner.innerHTML = ''
      + '<p>' + consentText
      + '<a href="/privacy">Политика обработки персональных данных</a>.</p>'
      + '<div id="mc-cookie-banner__actions">'
      + '<button type="button" data-consent="accepted">Принять</button>'
      + '<button type="button" data-consent="declined">Отклонить</button>'
      + '</div>';

    // On a small screen the lower edge of the opening scene is interactive.
    // Leave the business selector free without implying consent on scroll.
    function positionNotice() {
      banner.classList.toggle('on-cover', window.scrollY < window.innerHeight * 0.85);
    }
    if (document.body.matches('.front[data-cutaway]')) {
      positionNotice();
      window.addEventListener('scroll', positionNotice, { passive: true });
      window.addEventListener('resize', positionNotice);
    }

    banner.addEventListener('click', function (event) {
      var button = event.target.closest('[data-consent]');
      if (!button) {
        return;
      }
      var value = button.getAttribute('data-consent');
      writeConsent(value);
      window.removeEventListener('scroll', positionNotice);
      window.removeEventListener('resize', positionNotice);
      banner.remove();
      if (value === 'accepted') {
        enableTrackers();
      }
    });

    document.body.appendChild(banner);
  }

  function boot() {
    var choice = readConsent();
    if (choice === 'accepted') {
      enableTrackers();
      return;
    }
    if (choice === 'declined') {
      return;
    }
    showBanner();
  }

  if (document.body) {
    boot();
  } else {
    document.addEventListener('DOMContentLoaded', boot);
  }
}());
