(function () {
  'use strict';

  var PROFILES = {
    clinics: {
      title: 'ДентаЛюкс',
      team: 'Команда ДентаЛюкс',
      point: 'Клиника №3',
      points: ['№1', '№2', '№3', '№4', '№5'],
    },
    horeca: {
      title: 'Север',
      team: 'Команда Север',
      point: 'Кофейня №3',
      points: ['№1', '№2', '№3', '№4', '№5'],
    },
    retail: {
      title: 'Полка',
      team: 'Команда Полка',
      point: 'Магазин №3',
      points: ['№1', '№2', '№3', '№4', '№5'],
    },
  };

  var SEED = {
    cash: 480000,
    bank: 3840000,
    acq: 500000,
    inflow6: 1180000,
    oblig6: 7230000,
    purchaseMoved: false,
    debitBoost: 0,
  };

  var PAYMENTS = [
    {
      id: 418,
      title: 'Расходники',
      amount: 148500,
      limit: 72,
      status: 'in',
      bank: 'запланирован на 10.12 (по выписке Т-Банка)',
      invoice: 'счёт №418-12, контрагент обезличен',
    },
    {
      id: 401,
      title: 'Аренда',
      amount: 240000,
      limit: 100,
      status: 'done',
      bank: 'проведён банком 06.12',
      invoice: 'счёт №401-02, контрагент обезличен',
    },
    {
      id: 420,
      title: 'Материалы',
      amount: 86000,
      limit: 112,
      status: 'over',
      bank: 'ожидается, в банк не передан',
      invoice: 'счёт №420-07, контрагент обезличен',
    },
  ];

  var nf = new Intl.NumberFormat('ru-RU');
  var state = {};
  var profileKey = 'clinics';
  var mode = 'story';
  var stage = -1;
  var playTween = null;
  var paintToken = 0;
  var openPay = null;

  function money(value) {
    return nf.format(Math.round(value)) + ' ₽';
  }

  function signed(value) {
    var sign = value < 0 ? '−' : '+';
    return sign + nf.format(Math.abs(Math.round(value))) + ' ₽';
  }

  function profile() {
    return PROFILES[profileKey];
  }

  function total() {
    return state.cash + state.bank + state.acq;
  }

  function minForecast() {
    return total() + state.inflow6 + state.debitBoost - state.oblig6
      + (state.purchaseMoved ? 2400000 : 0);
  }

  function overCount() {
    return PAYMENTS.filter(function (item) { return item.limit > 100; }).length;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char];
    });
  }

  function resetState() {
    state = {
      cash: SEED.cash,
      bank: SEED.bank,
      acq: SEED.acq,
      inflow6: SEED.inflow6,
      oblig6: SEED.oblig6,
      purchaseMoved: false,
      debitBoost: 0,
    };
    openPay = null;
  }

  function syncHud() {
    var gap = minForecast();
    $('hudBal').querySelector('span').textContent = money(total());
    $('hudGap').querySelector('span').textContent = signed(gap);
    $('hudOver').querySelector('span').textContent = String(overCount());
    $('botStatus').textContent = 'бот · сеть «' + profile().title + '»';
    $('teamChat').textContent = profile().team;
  }

  function statusLabel(item) {
    if (item.status === 'done') return 'проведён банком';
    if (item.status === 'over') return 'сверх лимита на 12 %';
    return 'в лимите';
  }

  function statusClass(item) {
    if (item.status === 'over') return 'warn';
    if (item.status === 'in') return 'pos';
    return '';
  }

  function payCard(item) {
    var cls = statusClass(item);
    var details = openPay === item.id
      ? '<p>' + esc(item.invoice) + '</p>'
      : '';
    return '<div class="pay-card">'
      + '<div class="b-title">Платёж #' + item.id + ' · ' + esc(item.title)
      + ' · ' + esc(profile().point) + '</div>'
      + '<div class="b-row"><span>Сумма</span><b>' + money(item.amount) + '</b></div>'
      + '<div class="b-row"><span>Лимит статьи «' + esc(item.title)
      + '»</span><b class="' + cls + '">использовано ' + item.limit + ' %</b></div>'
      + '<div class="meter"><i style="width:' + Math.min(item.limit, 100) + '%"></i></div>'
      + '<div class="b-row"><span>Статус в банке</span><b class="' + cls + '">'
      + esc(item.bank) + '</b></div>'
      + '<div class="b-row"><span>Влияние на прогноз</span><b>мин. остаток через 6 дней — '
      + signed(minForecast()) + '</b></div>'
      + '<p>Статус: ' + statusLabel(item) + '</p>'
      + details
      + '<div class="b-actions">'
      + '<button type="button" data-action="more:' + item.id + '">Подробнее</button>'
      + '<button type="button" data-action="askpay:' + item.id + '">Спросить про этот платёж</button>'
      + '</div></div>';
  }

  function digestHtml() {
    var gap = minForecast();
    var risk = gap < 0
      ? '<div class="b-risk bad flash-neg">Разрыв ' + nf.format(-gap) + ' ₽ · пик через 6 дн.</div>'
      : '<div class="b-risk ok">Разрыв закрыт · запас ' + nf.format(gap) + ' ₽</div>';
    return '<div class="b-title">Утренний дайджест · 5 точек</div>'
      + '<div class="b-row"><span>Выручка за вчера</span><b class="odo-host" data-odo="612400">612 400 ₽</b></div>'
      + '<div class="b-row"><span>План / факт месяца</span><b>104,2 %</b></div>'
      + '<div class="b-row"><span>Нал / безнал / эквайринг</span><b>'
      + nf.format(state.cash) + ' / ' + nf.format(state.bank) + ' / ' + nf.format(state.acq) + '</b></div>'
      + '<div class="b-row"><span>Остатки всего</span><b class="odo-host" data-odo="' + total() + '">'
      + money(total()) + '</b></div>'
      + risk;
  }

  function pointsHtml() {
    var rows = [
      ['186 400', '112%', '24%', ''],
      ['142 100', '103%', '19%', ''],
      ['88 300', '81%', '−4%', 'worst'],
      ['104 900', '98%', '12%', ''],
      ['90 700', '96%', '9%', ''],
    ];
    var html = '<div class="b-title">Разрез по точкам · вчера</div><table class="pts-table"><tr>'
      + '<th>Точка</th><th>Выручка</th><th></th><th>План</th><th>Маржа</th></tr>';
    rows.forEach(function (row, index) {
      var width = [78, 64, 40, 52, 48][index];
      html += '<tr class="' + row[3] + '"><td>' + profile().points[index] + '</td><td>'
        + row[0] + '</td><td><i class="bar" style="width:' + width + 'px"></i></td><td>'
        + row[1] + '</td><td>' + row[2] + '</td></tr>';
    });
    html += '</table><p>Худшая точка подсвечена: ' + esc(profile().point) + '.</p>';
    return html;
  }

  function whyHtml() {
    return '<div class="b-title">Почему точка №3 в минусе</div>'
      + '<div class="b-row"><span>Прибыль точки за неделю</span><b>−21%</b></div>'
      + '<div class="b-row"><span>ФОТ: переработки 2 сотрудников</span><b>+14%</b></div>'
      + '<div class="b-row"><span>Материалы вне бюджета</span><b>+86 000 ₽</b></div>'
      + '<div class="b-row"><span>Выручка к среднему за 4 недели</span><b>−18%</b></div>'
      + '<p>maxima premium видит пересмотр графика смен и заморозку закупки до вашего решения в банке.</p>';
  }

  function alertsHtml() {
    return '<div class="b-title">Алерты · сегодня</div>'
      + '<div class="b-risk warn">' + esc(profile().point) + ': ФОТ +14 % к норме</div>'
      + '<div class="b-risk bad">' + esc(profile().point) + ': выручка −18 % к среднему за 4 недели</div>';
  }

  function paymentsHtml() {
    var html = '<div class="b-title">Платежи</div>';
    PAYMENTS.forEach(function (item) { html += payCard(item); });
    html += '<p>Поступил счёт #420 на 86 000 ₽. Он превышает лимит статьи «Материалы» на 12 %. '
      + 'Решение о платеже — за вами в банке; я учёл его в прогнозе как «ожидается».</p>';
    return html;
  }

  function gapHtml() {
    var gap = minForecast();
    var purchase = state.purchaseMoved
      ? 'закупка уже сдвинута в модели'
      : 'сдвинуть закупку в модели (−2,4 млн из пика)';
    var debit = state.debitBoost
      ? 'поступление уже учтено'
      : 'учесть ускорение дебиторки (+310 тыс)';
    return '<div class="b-title">Прогноз кассы · 14 дней</div>'
      + '<div class="b-row"><span>Пик выплат через 6 дней</span><b>' + money(state.oblig6) + '</b></div>'
      + '<div class="b-row"><span>Прогноз мин. остатка</span><b>' + signed(gap) + '</b></div>'
      + '<div class="b-actions">'
      + '<button type="button" data-action="lever:purchase">' + purchase + '</button>'
      + '<button type="button" data-action="lever:debit">' + debit + '</button>'
      + '</div>';
  }

  function moneyHtml() {
    return '<div class="b-title">Деньги в бизнесе</div>'
      + '<div class="b-row"><span>За вчера</span><b>118 300 ₽ · 19,3%</b></div>'
      + '<div class="b-row"><span>С начала месяца</span><b>2,41 млн ₽</b></div>'
      + '<div class="b-row"><span>План месяца</span><b>104,2%</b></div>'
      + '<div class="b-row"><span>Точка №3</span><b>−4% маржи</b></div>';
  }

  function balanceHtml() {
    return '<div class="b-title">Остатки на счетах</div>'
      + '<div class="b-row"><span>Наличные</span><b>' + money(state.cash) + '</b></div>'
      + '<div class="b-row"><span>Расчётные счета</span><b>' + money(state.bank) + '</b></div>'
      + '<div class="b-row"><span>Эквайринг в пути</span><b>' + money(state.acq) + '</b></div>'
      + '<div class="b-row"><span>Итого</span><b>' + money(total()) + '</b></div>';
  }

  function setClock(time) {
    $('ipadClock').textContent = time;
    $('lockTime').textContent = time;
  }

  function prefersReduced() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function showLock(on) {
    var lock = $('ipadLock');
    var os = $('ipadOs');
    if (!lock || !os) return;
    var device = $('ipad');
    if (device) device.classList.toggle('is-locked', on);
    if (on) {
      if (window.gsap) window.gsap.killTweensOf(lock);
      lock.hidden = false;
      os.hidden = true;
      if (window.gsap) window.gsap.set(lock, { yPercent: 0, filter: 'none' });
      return;
    }
    os.hidden = false;
    if (lock.hidden) return;
    if (!window.gsap || prefersReduced()) {
      lock.hidden = true;
      return;
    }
    window.gsap.to(lock, {
      yPercent: -100,
      filter: 'blur(8px)',
      duration: 0.55,
      ease: 'power3.inOut',
      overwrite: true,
      onComplete: function () {
        lock.hidden = true;
        window.gsap.set(lock, { yPercent: 0, filter: 'none' });
      },
    });
  }

  function dismissBannerInto(target) {
    var banner = $('ipadBanner');
    if (!banner || banner.hidden) return;
    if (!target || !window.Flip || prefersReduced()) {
      setBanner(false);
      return;
    }
    var state = window.Flip.getState(banner);
    banner.hidden = true;
    window.Flip.from(state, {
      targets: target,
      duration: 0.55,
      ease: 'power2.inOut',
      absolute: true,
    });
  }

  function flashGap() {
    var node = document.querySelector('#hudGap span');
    if (!node) return;
    node.classList.remove('flash-neg');
    void node.offsetWidth;
    node.classList.add('flash-neg');
  }

  // Токен отбрасывает завершение старой анимации, если сцену уже сменили.
  var bannerToken = 0;

  function setBanner(visible) {
    var banner = $('ipadBanner');
    if (!banner) return;
    bannerToken += 1;
    var token = bannerToken;
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!window.gsap || reduceMotion) {
      banner.hidden = !visible;
      return;
    }
    window.gsap.killTweensOf(banner);
    if (visible) {
      banner.hidden = false;
      window.gsap.fromTo(banner, { y: '-120%', opacity: 0 }, {
        y: '0%',
        opacity: 1,
        duration: 0.35,
        overwrite: true,
      });
      return;
    }
    if (banner.hidden) return;
    window.gsap.to(banner, {
      y: '-120%',
      opacity: 0,
      duration: 0.35,
      overwrite: true,
      onComplete: function () {
        if (token !== bannerToken) return;
        banner.hidden = true;
      },
    });
  }

  function bubble(html, who) {
    return '<div class="msg ' + (who || 'bot') + '"><div class="bubble">' + html + '</div></div>';
  }

  var chatFollows = true;

  function stickChat() {
    var chat = document.querySelector('#product .chat');
    if (!chat) return;
    if (!chatFollows) return;
    chat.scrollTop = chat.scrollHeight;
  }

  function finishChat() {
    var host = window.PremiumFx;
    if (host && host.rollOdometers) host.rollOdometers($('botChat'));
    var live = $('chatLive');
    var last = $('botChat') && $('botChat').querySelector('.msg.bot:last-child');
    if (live && last) live.textContent = last.innerText;
    stickChat();
  }

  function paint(html) {
    paintToken += 1;
    digestNodes = null;
    $('botChat').innerHTML = html;
    finishChat();
  }

  var typeTween = null;

  function paintTyped(html) {
    var token = paintToken + 1;
    paintToken = token;
    digestNodes = null;
    if (typeTween) {
      typeTween.kill();
      typeTween = null;
    }
    $('botChat').innerHTML = html;
    var bubbleEl = $('botChat').querySelector('.msg.bot:last-child .bubble');
    if (!bubbleEl || prefersReduced() || !window.gsap) {
      finishChat();
      return;
    }
    var content = document.createElement('div');
    content.className = 'type-body';
    while (bubbleEl.firstChild) content.appendChild(bubbleEl.firstChild);
    var typing = document.createElement('span');
    typing.className = 'typing';
    typing.innerHTML = '<i></i><i></i><i></i>'
      + '<span class="visually-hidden">бот печатает</span>';
    bubbleEl.appendChild(typing);
    bubbleEl.appendChild(content);
    window.gsap.set(content, { autoAlpha: 0, scale: 0.96 });
    typeTween = window.gsap.timeline({
      onComplete: function () {
        if (token !== paintToken) return;
        typeTween = null;
        typing.remove();
        finishChat();
      },
    });
    typeTween.to(typing, { autoAlpha: 0, duration: 0.15 }, 0.25);
    typeTween.to(content, {
      autoAlpha: 1,
      scale: 1,
      duration: 0.25,
      ease: 'power2.out',
    }, 0.28);
  }

  var digestNodes = null;

  function mountDigest() {
    paintToken += 1;
    $('botChat').innerHTML = bubble(digestHtml());
    var bubbleEl = $('botChat').querySelector('.msg.bot:last-child .bubble');
    var content = document.createElement('div');
    content.className = 'type-body';
    while (bubbleEl.firstChild) content.appendChild(bubbleEl.firstChild);
    var typing = document.createElement('span');
    typing.className = 'typing';
    typing.innerHTML = '<i></i><i></i><i></i>'
      + '<span class="visually-hidden">бот печатает</span>';
    bubbleEl.appendChild(typing);
    bubbleEl.appendChild(content);
    var figures = [];
    content.querySelectorAll('[data-odo]').forEach(function (el) {
      figures.push({
        el: el,
        target: Number(el.getAttribute('data-odo')) || 0,
      });
    });
    digestNodes = { typing: typing, content: content, figures: figures };
  }

  function applyDigest(local) {
    if (!digestNodes) mountDigest();
    var t = Math.max(0, Math.min(1, local));
    if (prefersReduced()) t = 1;
    var dots = t < 0.22 ? 1 : (t < 0.45 ? 1 - (t - 0.22) / 0.23 : 0);
    var bubbleT = t < 0.22 ? 0 : (t < 0.45 ? (t - 0.22) / 0.23 : 1);
    var numberT = t < 0.45 ? 0 : (t < 0.75 ? (t - 0.45) / 0.3 : 1);
    var typing = digestNodes.typing;
    var content = digestNodes.content;
    if (window.gsap) {
      window.gsap.set(typing, { autoAlpha: dots });
      window.gsap.set(content, {
        autoAlpha: bubbleT,
        scale: 0.96 + 0.04 * bubbleT,
        transformOrigin: '50% 0%',
      });
    } else {
      typing.style.opacity = String(dots);
      content.style.opacity = String(bubbleT);
    }
    digestNodes.figures.forEach(function (fig) {
      fig.el.textContent = money(fig.target * numberT);
    });
  }

  function renderStage(next) {
    var previous = stage;
    stage = next;
    var opening = previous < 2 && next >= 2;
    $('ipadUnread').hidden = next < 1;
    $('ipadFinale').hidden = next < 6;
    if (next <= 1) {
      setBanner(next === 1);
      showLock(true);
      setClock(next === 0 ? '08:58' : '09:00');
      syncHud();
      return;
    }
    showLock(false);
    if (!opening) setBanner(false);
    if (next === 2) {
      setClock('09:00');
      mountDigest();
    } else if (next === 3) {
      setClock('09:01');
      paint(bubble(digestHtml()) + bubble(pointsHtml()));
    } else if (next === 4) {
      setClock('09:02');
      paint(bubble(alertsHtml()));
    } else if (next === 5) {
      setClock('09:02');
      paint(bubble(alertsHtml()) + bubble('Почему №3 в минусе?', 'user') + bubble(whyHtml()));
    } else {
      setClock('09:03');
      paint(bubble(paymentsHtml()));
    }
    if (opening) dismissBannerInto($('botChat').querySelector('.msg'));
    flashGap();
    syncHud();
  }

  function setProgress(progress) {
    if (mode === 'free') return;
    var value = Math.max(0, Math.min(1, progress));
    var next = value < 0.1 ? 0
      : value < 0.18 ? 1
      : value < 0.36 ? 2
      : value < 0.52 ? 3
      : value < 0.68 ? 4
      : value < 0.84 ? 5
      : 6;
    if (next !== stage) renderStage(next);
    if (next === 2) applyDigest((value - 0.18) / 0.18);
  }

  function stopPlay() {
    if (playTween) {
      playTween.kill();
      playTween = null;
    }
  }

  function enterFree() {
    if (mode === 'free') return;
    mode = 'free';
    stopPlay();
    showLock(false);
    setBanner(false);
    $('ipadUnread').hidden = false;
    $('ipadFinale').hidden = true;
    setClock('09:00');
    paint(bubble(digestHtml()) + bubble(alertsHtml()));
    syncHud();
  }

  function playMorning() {
    mode = 'story';
    stage = -1;
    stopPlay();
    resetState();
    syncHud();
    setProgress(0);
    if (window.gsap) {
      var proxy = { value: 0 };
      playTween = window.gsap.to(proxy, {
        value: 1,
        duration: 12,
        ease: 'none',
        onUpdate: function () { setProgress(proxy.value); },
        onComplete: function () { playTween = null; },
      });
      return;
    }
    setProgress(1);
  }

  function resetDemo() {
    stopPlay();
    resetState();
    mode = 'story';
    stage = -1;
    enterFree();
  }

  function route(text) {
    var query = text.toLowerCase();
    if (/разрыв|касс|прогноз|хватит|аренд/.test(query)) return gapHtml();
    if (/№ ?3|точк|минус|фот/.test(query)) return whyHtml();
    if (/остат|баланс|счет|счёт/.test(query)) return balanceHtml();
    if (/платеж|платёж/.test(query)) return paymentsHtml();
    if (/деньг|прибыл|марж/.test(query)) return moneyHtml();
    if (/выруч|план|факт|дайджест/.test(query)) return digestHtml();
    return '<div class="b-title">maxima premium на связи</div>'
      + '<p>Могу показать дайджест, точки, платежи и прогноз разрыва. Спросите про деньги бизнеса.</p>';
  }

  function dispatch(action) {
    var parts = action.split(':');
    var kind = parts[0];
    var arg = parts[1];
    if (kind === 'tab') {
      var map = { digest: digestHtml, points: pointsHtml, payments: paymentsHtml, alerts: alertsHtml };
      paintTyped($('botChat').innerHTML + bubble((map[arg] || digestHtml)()));
      return;
    }
    if (kind === 'ask') {
      var asks = { gap: ['Где кассовый разрыв?', gapHtml], why3: ['Почему №3 в минусе?', whyHtml], bal: ['Остатки на счетах', balanceHtml], money: ['Деньги в бизнесе', moneyHtml] };
      var pair = asks[arg] || asks.money;
      paintTyped($('botChat').innerHTML + bubble(esc(pair[0]), 'user') + bubble(pair[1]()));
      return;
    }
    if (kind === 'more') {
      openPay = openPay === Number(arg) ? null : Number(arg);
      paintTyped(bubble(paymentsHtml()));
      return;
    }
    if (kind === 'askpay') {
      var item = PAYMENTS.find(function (pay) { return pay.id === Number(arg); });
      var question = 'Что с платежом #' + (item ? item.id : arg) + '?';
      paintTyped($('botChat').innerHTML + bubble(esc(question), 'user') + bubble(payCard(item) + '<p>Это карточка для просмотра. Платёж проводится в вашем банке.</p>'));
      return;
    }
    if (kind === 'lever') {
      if (arg === 'purchase' && !state.purchaseMoved) state.purchaseMoved = true;
      if (arg === 'debit' && !state.debitBoost) state.debitBoost = 310000;
      syncHud();
      paintTyped($('botChat').innerHTML + bubble(gapHtml()));
      return;
    }
    if (kind === 'chat') {
      var input = $('botInput');
      if (input) input.focus();
    }
  }

  function onAction(action) {
    if (!action) return;
    if (mode !== 'free') enterFree();
    dispatch(action);
  }

  function bind() {
    document.querySelectorAll('.industry [data-industry]').forEach(function (button) {
      button.addEventListener('click', function () {
        profileKey = button.getAttribute('data-industry');
        document.querySelectorAll('.industry [data-industry]').forEach(function (item) {
          item.setAttribute('aria-pressed', item === button ? 'true' : 'false');
        });
        resetDemo();
      });
    });
    var replay = $('finaleReplay');
    if (replay) replay.addEventListener('click', playMorning);
    $('tourBtn').addEventListener('click', function () {
      if (window.PremiumTour) window.PremiumTour();
      else playMorning();
    });
    $('resetBtn').addEventListener('click', resetDemo);
    $('botForm').addEventListener('submit', function (event) {
      event.preventDefault();
      var input = $('botInput');
      var text = input.value.trim();
      if (!text) return;
      if (mode !== 'free') enterFree();
      input.value = '';
      paintTyped($('botChat').innerHTML + bubble(esc(text), 'user') + bubble(route(text)));
    });
    document.getElementById('product').addEventListener('click', function (event) {
      var button = event.target.closest('[data-action]');
      if (!button) return;
      var feat = button.closest('.feat');
      if (feat) {
        document.querySelectorAll('.feat').forEach(function (item) {
          item.classList.toggle('active', item === feat);
        });
      }
      onAction(button.getAttribute('data-action'));
    });
    var chat = document.querySelector('#product .chat');
    if (chat) {
      function noteChatScroll() {
        window.setTimeout(function () {
          var gap = chat.scrollHeight - chat.scrollTop - chat.clientHeight;
          chatFollows = gap <= 80;
        }, 40);
      }
      chat.addEventListener('wheel', noteChatScroll, { passive: true });
      chat.addEventListener('touchmove', noteChatScroll, { passive: true });
    }
    $('chatsBack').addEventListener('click', function () {
      $('ipadChats').classList.toggle('is-open');
    });
    document.querySelectorAll('[data-chat]').forEach(function (row) {
      row.addEventListener('click', function () {
        document.querySelectorAll('.chat-row').forEach(function (item) {
          item.classList.toggle('is-on', item === row);
        });
        $('ipadChats').classList.remove('is-open');
      });
    });
  }

  function fitDevice(device) {
    var screen = device.querySelector('.device-screen');
    var ui = device.querySelector('.device-ui');
    if (!screen || !ui) return;
    var portrait = device.getAttribute('data-orient') === 'portrait';
    var width = portrait ? 820 : 1180;
    var height = portrait ? 1180 : 820;
    ui.style.width = width + 'px';
    ui.style.height = height + 'px';
    var scale = screen.clientWidth / width;
    if (!scale) return;
    var dyn = 1;
    if (portrait && window.innerWidth < 600) {
      dyn = Math.max(1.6, 11 / (17 * scale));
    }
    device.style.setProperty('--k', String(scale));
    device.style.setProperty('--dyn', String(dyn));
  }

  function syncDevices() {
    var narrow = window.matchMedia('(max-width: 900px)').matches;
    document.querySelectorAll('.device').forEach(function (device) {
      if (!device.classList.contains('device-mini')) {
        device.setAttribute('data-orient', narrow ? 'portrait' : 'landscape');
      }
      fitDevice(device);
    });
  }

  function initStories() {
    var device = $('ipad');
    var bars = $('storyBars');
    if (!device || !bars) return;
    var mq = window.matchMedia('(max-width: 900px)');
    var index = 0;
    var timer = 0;
    var holding = false;
    var dragged = false;
    var startX = 0;
    var startY = 0;

    function paintBars() {
      var narrow = mq.matches;
      bars.hidden = !narrow;
      bars.querySelectorAll('i').forEach(function (bar, barIndex) {
        bar.classList.toggle('is-on', narrow && barIndex <= index);
      });
    }

    function go(next) {
      if (mode === 'free') mode = 'story';
      index = Math.max(0, Math.min(6, next));
      setProgress(index / 6);
      paintBars();
      if (window.PremiumGoal && index === 3) window.PremiumGoal('ipad_scene_3');
      if (window.PremiumGoal && index === 6) window.PremiumGoal('ipad_complete');
    }

    function arm() {
      window.clearInterval(timer);
      timer = 0;
      if (!mq.matches || prefersReduced() || document.hidden) return;
      timer = window.setInterval(function () {
        if (holding || index >= 6) return;
        go(index + 1);
      }, 2400);
    }

    device.addEventListener('pointerdown', function (event) {
      if (!mq.matches) return;
      holding = true;
      dragged = false;
      startX = event.clientX;
      startY = event.clientY;
    });
    device.addEventListener('pointermove', function (event) {
      if (!holding) return;
      if (Math.abs(event.clientX - startX) > 12 || Math.abs(event.clientY - startY) > 12) dragged = true;
    });
    device.addEventListener('pointerup', function (event) {
      if (!mq.matches) {
        holding = false;
        return;
      }
      var dx = event.clientX - startX;
      var dy = event.clientY - startY;
      holding = false;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        go(index + (dx < 0 ? 1 : -1));
        arm();
        return;
      }
      if (dragged) {
        arm();
        return;
      }
      var rect = device.getBoundingClientRect();
      var x = (event.clientX - rect.left) / rect.width;
      if (x < 0.34) go(index - 1);
      else if (x > 0.66) go(index + 1);
      arm();
    });
    device.addEventListener('pointercancel', function () { holding = false; dragged = false; });
    device.addEventListener('lostpointercapture', function () { holding = false; dragged = false; });
    window.addEventListener('blur', function () { holding = false; });
    document.addEventListener('visibilitychange', arm);
    mq.addEventListener('change', function () { paintBars(); arm(); });
    paintBars();
    if (mq.matches && 'IntersectionObserver' in window) {
      var seen = false;
      var observer = new IntersectionObserver(function (entries) {
        if (seen || entries[0].intersectionRatio < 0.6) return;
        seen = true;
        observer.disconnect();
        arm();
      }, { threshold: [0.6] });
      observer.observe(device);
    }
  }

  resetState();
  bind();
  syncHud();
  setProgress(0);
  syncDevices();
  initStories();
  if (window.ResizeObserver) {
    var stage = document.getElementById('ipadStage');
    if (stage) new ResizeObserver(syncDevices).observe(stage);
  }
  window.addEventListener('resize', syncDevices);

  window.PremiumIpad = {
    setProgress: setProgress,
    playMorning: playMorning,
    reset: resetDemo,
    enterFree: enterFree,
    isFree: function () { return mode === 'free'; },
    isPlaying: function () { return Boolean(playTween); },
  };
})();
