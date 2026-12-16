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
  var sceneIndex = 0;
  var sceneTween = null;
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

  function digestParts() {
    var gap = minForecast();
    var risk = gap < 0
      ? '<div class="b-risk bad flash-neg">Разрыв ' + nf.format(-gap) + ' ₽ · пик через 6 дн.</div>'
      : '<div class="b-risk ok">Разрыв закрыт · запас ' + nf.format(gap) + ' ₽</div>';
    return [
      '<div class="b-title">Утренний дайджест · 5 точек</div>',
      '<div class="b-row"><span>Выручка за вчера</span>'
        + '<b class="odo-host" data-odo="612400">612 400 ₽</b></div>',
      '<div class="b-row"><span>План / факт месяца</span><b>104,2 %</b></div>',
      '<div class="b-row"><span>Нал / безнал / эквайринг</span><b>'
        + nf.format(state.cash) + ' / ' + nf.format(state.bank) + ' / ' + nf.format(state.acq) + '</b></div>',
      '<div class="b-row"><span>Остатки всего</span><b class="odo-host" data-odo="' + total() + '">'
        + money(total()) + '</b></div>',
      risk,
    ];
  }

  function digestHtml() {
    return digestParts().join('');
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
    $('botChat').innerHTML = html;
    finishChat();
  }

  var typeTween = null;

  function paintTyped(html) {
    var token = paintToken + 1;
    paintToken = token;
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

  var SCENE_CLOCK = ['08:58', '09:00', '09:00', '09:01', '09:02', '09:02', '09:03'];

  function killTween() {
    if (sceneTween) {
      sceneTween.kill();
      sceneTween = null;
    }
  }

  function showMessageTop(node) {
    var chat = document.querySelector('#product .chat');
    if (!chat || !node) return;
    chat.scrollTop = Math.max(0, node.offsetTop - 8);
  }

  function appendBubble(html, who) {
    var msg = document.createElement('div');
    msg.className = 'msg ' + (who || 'bot');
    var node = document.createElement('div');
    node.className = 'bubble';
    node.innerHTML = html;
    msg.appendChild(node);
    $('botChat').appendChild(msg);
    return msg;
  }

  function appendTyped(html, userText) {
    if (userText) showMessageTop(appendBubble(userText, 'user'));
    if (prefersReduced() || !window.gsap) {
      var plain = appendBubble(html);
      if (window.PremiumFx) window.PremiumFx.rollOdometers(plain);
      showMessageTop(plain);
      return;
    }
    var msg = appendBubble('<span class="typing"><i></i><i></i><i></i></span>');
    showMessageTop(msg);
    window.gsap.delayedCall(0.35, function () {
      if (!msg.isConnected) return;
      msg.querySelector('.bubble').innerHTML = html;
      if (window.PremiumFx) window.PremiumFx.rollOdometers(msg);
      showMessageTop(msg);
    });
  }

  function hideLockNow() {
    var lock = $('ipadLock');
    var os = $('ipadOs');
    var device = $('ipad');
    if (window.gsap && lock) window.gsap.killTweensOf(lock);
    if (lock) {
      lock.hidden = true;
      if (window.gsap) window.gsap.set(lock, { yPercent: 0, filter: 'none' });
    }
    if (os) os.hidden = false;
    if (device) device.classList.remove('is-locked');
  }

  function applyStatic(index) {
    var chat = $('botChat');
    chat.innerHTML = '';
    setClock(SCENE_CLOCK[index] || '09:00');
    $('ipadUnread').hidden = index < 1;
    $('ipadFinale').hidden = index < 6;
    if (index < 2) {
      showLock(true);
      setBanner(index === 1);
      syncHud();
      return;
    }
    hideLockNow();
    setBanner(false);
    chat.appendChild(appendBubble(digestHtml()));
    if (index >= 3) chat.appendChild(appendBubble(pointsHtml()));
    if (index >= 4) chat.appendChild(appendBubble(alertsHtml()));
    if (index >= 5) {
      chat.appendChild(appendBubble('Почему №3 в минусе?', 'user'));
      chat.appendChild(appendBubble(whyHtml()));
    }
    if (index >= 6) chat.appendChild(appendBubble(paymentsHtml()));
    if (window.PremiumFx) window.PremiumFx.rollOdometers(chat);
    showMessageTop(chat.querySelector('.msg:last-child'));
    flashGap();
    syncHud();
  }

  function fadeScreen() {
    var screen = document.querySelector('#ipad .device-screen');
    if (!screen || !window.gsap || prefersReduced()) return;
    window.gsap.fromTo(screen, { opacity: 0.65 }, { opacity: 1, duration: 0.2, overwrite: 'auto' });
  }

  function staggerRows(tl, nodes, at) {
    Array.prototype.forEach.call(nodes, function (node, i) {
      window.gsap.set(node, { autoAlpha: 0, y: 8 });
      tl.to(node, {
        autoAlpha: 1,
        y: 0,
        duration: 0.18,
        ease: 'power2.out',
      }, at + i * 0.22);
      tl.call(function () {
        if (window.PremiumFx) window.PremiumFx.rollOdometers(node);
      }, null, at + i * 0.22);
    });
  }

  function buildScene1(tl) {
    setClock('09:00');
    showLock(true);
    $('ipadUnread').hidden = false;
    $('botChat').innerHTML = '';
    var banner = $('ipadBanner');
    if (!banner) return;
    banner.hidden = false;
    window.gsap.set(banner, { y: '-120%', opacity: 0 });
    tl.to(banner, { y: '0%', opacity: 1, duration: 0.4, ease: 'power3.out' }, 0);
  }

  function buildScene2(tl) {
    var lock = $('ipadLock');
    var os = $('ipadOs');
    setClock('09:00');
    $('ipadUnread').hidden = false;
    $('ipadFinale').hidden = true;
    if (os) os.hidden = false;
    var msg = appendBubble(digestHtml());
    var rows = msg.querySelectorAll('.b-title, .b-row, .b-risk');
    window.gsap.set(msg, { autoAlpha: 0 });
    window.gsap.set(rows, { autoAlpha: 0, y: 8 });
    tl.to(lock, { yPercent: -100, duration: 0.45, ease: 'power3.inOut' }, 0);
    tl.call(function () {
      lock.hidden = true;
      $('ipad').classList.remove('is-locked');
      window.gsap.set(lock, { yPercent: 0, filter: 'none' });
      setBanner(false);
    }, null, 0.46);
    tl.set(msg, { autoAlpha: 1 }, 0.7);
    staggerRows(tl, rows, 0.72);
    tl.call(function () {
      var risk = msg.querySelector('.b-risk');
      if (risk) risk.classList.add('flash-neg');
      showMessageTop(msg);
      flashGap();
      syncHud();
    }, null, 0.74);
  }

  function buildScene3(tl) {
    setClock('09:01');
    var msg = appendBubble(pointsHtml());
    var lines = msg.querySelectorAll('tr');
    window.gsap.set(msg, { autoAlpha: 0 });
    tl.set(msg, { autoAlpha: 1 }, 0.12);
    staggerRows(tl, lines, 0.16);
    tl.call(function () { showMessageTop(msg); }, null, 0.16);
  }

  function buildScene4(tl) {
    setClock('09:02');
    var msg = appendBubble(alertsHtml());
    var lines = msg.querySelectorAll('.b-title, .b-risk');
    window.gsap.set(msg, { autoAlpha: 0 });
    tl.set(msg, { autoAlpha: 1 }, 0.12);
    staggerRows(tl, lines, 0.16);
    tl.call(function () { showMessageTop(msg); }, null, 0.16);
  }

  function buildScene5(tl) {
    setClock('09:02');
    var user = appendBubble('Почему №3 в минусе?', 'user');
    var answer = appendBubble(whyHtml());
    window.gsap.set(user, { autoAlpha: 0, y: 8 });
    window.gsap.set(answer, { autoAlpha: 0 });
    tl.to(user, { autoAlpha: 1, y: 0, duration: 0.25 }, 0);
    tl.to(answer, { autoAlpha: 1, duration: 0.3 }, 0.65);
    tl.call(function () { showMessageTop(answer); }, null, 0.65);
  }

  function buildScene6(tl) {
    setClock('09:03');
    var msg = appendBubble(paymentsHtml());
    window.gsap.set(msg, { autoAlpha: 0, y: 8 });
    tl.to(msg, { autoAlpha: 1, y: 0, duration: 0.35 }, 0);
    tl.call(function () {
      $('ipadFinale').hidden = false;
      showMessageTop(msg);
    }, null, 0.5);
  }

  function goTo(index, opts) {
    index = Math.max(0, Math.min(6, index));
    var instant = Boolean(opts && opts.instant) || prefersReduced() || index < sceneIndex;
    killTween();
    var device = $('ipad');
    if (instant) {
      applyStatic(index);
      sceneIndex = index;
      if (device) device.dataset.scene = String(index);
      fadeScreen();
      if (window.PremiumGoal && index === 3) window.PremiumGoal('ipad_scene_3');
      if (window.PremiumGoal && index === 6) window.PremiumGoal('ipad_complete');
      return null;
    }
    if (index > sceneIndex + 1) applyStatic(index - 1);
    sceneIndex = index;
    if (device) device.dataset.scene = String(index);
    if (!window.gsap) {
      applyStatic(index);
      return null;
    }
    var tl = window.gsap.timeline();
    var builds = [null, buildScene1, buildScene2, buildScene3, buildScene4, buildScene5, buildScene6];
    if (builds[index]) builds[index](tl);
    else tl.to({}, { duration: 0.2 });
    sceneTween = tl;
    if (window.PremiumGoal && index === 3) window.PremiumGoal('ipad_scene_3');
    if (window.PremiumGoal && index === 6) window.PremiumGoal('ipad_complete');
    return tl;
  }

  function reset() {
    killTween();
    resetState();
    mode = 'story';
    sceneIndex = 0;
    syncHud();
    applyStatic(0);
    var device = $('ipad');
    if (device) device.dataset.scene = '0';
  }

  function setFree(on) {
    mode = on ? 'free' : 'story';
    if (!on) return;
    killTween();
  }

  function enterFree() {
    if (mode === 'free' && $('botChat').querySelector('.b-row')) return;
    mode = 'free';
    killTween();
    hideLockNow();
    setBanner(false);
    $('ipadUnread').hidden = false;
    $('ipadFinale').hidden = true;
    setClock('09:00');
    if (!$('botChat').querySelector('.b-row')) {
      $('botChat').innerHTML = '';
      appendBubble(digestHtml());
      appendBubble(alertsHtml());
    }
    syncHud();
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
      appendTyped((map[arg] || digestHtml)());
      return;
    }
    if (kind === 'ask') {
      var asks = {
        gap: ['Где кассовый разрыв?', gapHtml],
        why3: ['Почему №3 в минусе?', whyHtml],
        bal: ['Остатки на счетах', balanceHtml],
        money: ['Деньги в бизнесе', moneyHtml],
      };
      var pair = asks[arg] || asks.money;
      appendTyped(pair[1](), pair[0]);
      return;
    }
    if (kind === 'more') {
      openPay = openPay === Number(arg) ? null : Number(arg);
      var card = $('botChat').querySelector('.pay-card');
      var host = card && card.closest('.bubble');
      if (host) host.innerHTML = paymentsHtml();
      else appendTyped(paymentsHtml());
      return;
    }
    if (kind === 'askpay') {
      var item = PAYMENTS.find(function (pay) { return pay.id === Number(arg); });
      var question = 'Что с платежом #' + (item ? item.id : arg) + '?';
      var note = '<p>Это карточка для просмотра. Платёж проводится в вашем банке.</p>';
      appendTyped(payCard(item) + note, question);
      return;
    }
    if (kind === 'lever') {
      if (arg === 'purchase' && !state.purchaseMoved) state.purchaseMoved = true;
      if (arg === 'debit' && !state.debitBoost) state.debitBoost = 310000;
      syncHud();
      appendTyped(gapHtml());
      return;
    }
    if (kind === 'chat') {
      var input = $('botInput');
      if (input) input.focus();
    }
  }

  function onAction(action) {
    if (!action) return;
    if (window.PremiumDemo && window.PremiumDemo.freeFromClick) {
      window.PremiumDemo.freeFromClick();
    } else {
      setFree(true);
    }
    dispatch(action);
  }

  function bind() {
    document.querySelectorAll('.industry [data-industry]').forEach(function (button) {
      button.addEventListener('click', function () {
        profileKey = button.getAttribute('data-industry');
        document.querySelectorAll('.industry [data-industry]').forEach(function (item) {
          item.setAttribute('aria-pressed', item === button ? 'true' : 'false');
        });
        reset();
        document.dispatchEvent(new CustomEvent('premium-reset'));
      });
    });
    var replay = $('finaleReplay');
    if (replay) {
      replay.addEventListener('click', function () {
        if (window.PremiumDemo && window.PremiumDemo.start) window.PremiumDemo.start();
      });
    }
    $('resetBtn').addEventListener('click', function () {
      reset();
      document.dispatchEvent(new CustomEvent('premium-reset'));
    });
    $('botForm').addEventListener('submit', function (event) {
      event.preventDefault();
      var input = $('botInput');
      var text = input.value.trim();
      if (!text) return;
      input.value = '';
      if (window.PremiumDemo && window.PremiumDemo.freeFromClick) {
        window.PremiumDemo.freeFromClick();
      } else {
        setFree(true);
      }
      appendTyped(route(text), text);
    });
    document.getElementById('product').addEventListener('click', function (event) {
      var button = event.target.closest('[data-action]');
      if (!button || button.closest('.feat')) return;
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
    if (device.classList.contains('device-mini')) return;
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
    var chatDyn = 1;
    if (portrait && window.innerWidth < 600) {
      dyn = Math.max(1.6, 11 / (17 * scale));
      // Текст чата тоже крупным шрифтом: иначе на телефоне он выходит 6–7 px (ТЗ 5.3.3).
      chatDyn = dyn;
    }
    if (!portrait) chatDyn = Math.max(1, 12.5 / (14.5 * scale));
    device.style.setProperty('--k', String(scale));
    device.style.setProperty('--dyn', String(dyn));
    device.style.setProperty('--chat-dyn', String(chatDyn));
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
      goTo(index);
      paintBars();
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
  reset();
  syncDevices();
  initStories();
  if (window.ResizeObserver) {
    var stage = document.getElementById('ipadStage');
    if (stage) new ResizeObserver(syncDevices).observe(stage);
  }
  window.addEventListener('resize', syncDevices);

  window.PremiumIpad = {
    goTo: goTo,
    scene: function () { return sceneIndex; },
    reset: reset,
    setFree: setFree,
    isFree: function () { return mode === 'free'; },
    enterFree: enterFree,
    halt: killTween,
  };
})();
