(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(pointer: fine)').matches;
  var desktopQuery = window.matchMedia('(min-width: 901px)');

  function isDesktop() {
    return desktopQuery.matches;
  }

  function say(text) {
    var live = document.getElementById('live');
    if (live) live.textContent = text;
  }

  function initNav() {
    var burger = document.getElementById('burger');
    var menu = document.getElementById('mobileMenu');
    var nav = document.getElementById('nav');

    function closeMenu() {
      menu.hidden = true;
      burger.setAttribute('aria-expanded', 'false');
      document.documentElement.style.overflow = '';
    }

    burger.addEventListener('click', function () {
      var open = menu.hidden;
      menu.hidden = !open;
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.documentElement.style.overflow = open ? 'hidden' : '';
    });
    menu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeMenu();
    });
    window.addEventListener('scroll', function () {
      nav.classList.toggle('scrolled', window.scrollY > 8);
      var bar = document.getElementById('scrollProgress');
      var height = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (height > 0 ? (window.scrollY / height) * 100 : 0) + '%';
    }, { passive: true });
  }

  function initFaq() {
    document.getElementById('faqList').addEventListener('click', function (event) {
      var button = event.target.closest('button');
      if (!button) return;
      var item = button.parentElement;
      var open = item.classList.contains('open');
      document.querySelectorAll('.faq-item.open').forEach(function (node) {
        node.classList.remove('open');
        node.querySelector('button').setAttribute('aria-expanded', 'false');
      });
      if (!open) {
        item.classList.add('open');
        button.setAttribute('aria-expanded', 'true');
      }
    });
  }

  function offerText(name) {
    return {
      'Экспресс-аудит': 'Премиум: интересует экспресс-аудит',
      'Пилот': 'Премиум: интересует пилот',
      'Сопровождение': 'Премиум: интересует сопровождение',
    }[name] || '';
  }

  function scrollTo(target) {
    var node = typeof target === 'string' ? document.querySelector(target) : target;
    if (!node) return;
    if (window.lenis && !reduced) {
      window.lenis.scrollTo(node, { duration: 1.4 });
      return;
    }
    node.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }

  var DEMO_INDUSTRY = {
    clinics: 'local_services',
    horeca: 'local_services',
    retail: 'ecommerce',
  };

  function reachPremiumGoal(goalId) {
    var counterId = window.MC_METRIKA_ID || 112291401;
    if (typeof window.ym !== 'function') return;
    window.ym(counterId, 'reachGoal', goalId);
  }

  function markChips(fieldId, value) {
    var group = document.querySelector('[data-chip-for="' + fieldId + '"]');
    if (!group) return;
    group.querySelectorAll('button').forEach(function (button) {
      var on = button.getAttribute('data-value') === value;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setFieldValue(fieldId, value) {
    var field = document.getElementById(fieldId);
    if (!field || !value) return;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    markChips(fieldId, value);
  }

  function initFormSteps() {
    var next = document.getElementById('formNext');
    var progress = document.getElementById('formProgress');
    var step1 = document.querySelector('[data-form-step="1"]');
    var step2 = document.querySelector('[data-form-step="2"]');
    if (!next || !step1 || !step2) return;
    next.addEventListener('click', function () {
      var form = document.getElementById('contact-form');
      var name = form.querySelector('[name="name"]');
      var contact = form.querySelector('[name="contact"]');
      name.dispatchEvent(new Event('blur'));
      contact.dispatchEvent(new Event('blur'));
      if (name.classList.contains('is-invalid') || contact.classList.contains('is-invalid')) {
        return;
      }
      if (name.value.trim().length < 2 || !contact.value.trim()) return;
      step1.hidden = true;
      step2.hidden = false;
      if (progress) progress.textContent = '2 / 2';
    });
    document.querySelectorAll('.choice-chips').forEach(function (group) {
      group.addEventListener('click', function (event) {
        var button = event.target.closest('button');
        if (!button) return;
        setFieldValue(group.getAttribute('data-chip-for'), button.getAttribute('data-value'));
      });
    });
  }

  function initIndustryPrefill() {
    document.querySelectorAll('[data-industry]').forEach(function (node) {
      node.addEventListener('click', function () {
        var key = node.getAttribute('data-industry');
        if (node.matches('.industry button')) reachPremiumGoal('scenario_switch');
        setFieldValue('industry', DEMO_INDUSTRY[key] || key);
      });
    });
  }

  function initStickyCta() {
    var bar = document.getElementById('stickyCta');
    var hero = document.getElementById('top');
    var form = document.getElementById('contact');
    if (!bar || !hero || !form) return;
    var narrow = window.matchMedia('(max-width: 900px)');
    function update() {
      if (!narrow.matches) {
        bar.classList.remove('is-on');
        document.body.classList.remove('has-sticky');
        return;
      }
      var pastHero = hero.getBoundingClientRect().bottom < 0;
      var formVisible = form.getBoundingClientRect().top < window.innerHeight - 8;
      var show = pastHero && !formVisible;
      bar.classList.toggle('is-on', show);
      document.body.classList.toggle('has-sticky', show);
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    window.addEventListener('load', function () {
      if (window.lenis) window.lenis.on('scroll', update);
      update();
    });
    update();
  }

  function initOffers() {
    document.querySelectorAll('a[href^="#"]').forEach(function (link) {
      link.addEventListener('click', function (event) {
        var id = link.getAttribute('href');
        if (!id || id.length < 2) return;
        var node = document.querySelector(id);
        if (!node) return;
        event.preventDefault();
        if (link.dataset.offer) {
          reachPremiumGoal('premium_tariff');
          var field = document.getElementById('question');
          var text = offerText(link.dataset.offer);
          if (field && text) {
            field.value = text;
            field.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }
        if (link.id === 'heroTour' && window.PremiumIpad) {
          reachPremiumGoal('ipad_play');
          beginTour();
          return;
        }
        scrollTo(node);
      });
    });
  }

  function initCopy() {
    document.querySelectorAll('[data-copy]').forEach(function (button) {
      button.addEventListener('click', function () {
        var text = button.getAttribute('data-copy');
        if (navigator.clipboard) {
          navigator.clipboard.writeText(text).then(function () {
            say('Скопировано');
          });
        }
      });
    });
  }

  function initCompare() {
    var root = document.getElementById('compare');
    var handle = document.getElementById('compareHandle');
    if (!root || !handle) return;
    var rows = root.querySelectorAll('.compare-row');
    var dragging = false;

    function setRatio(ratio) {
      var next = Math.min(0.92, Math.max(0.08, ratio));
      root.style.setProperty('--split', (next * 100) + '%');
      handle.setAttribute('aria-valuenow', String(Math.round(next * 100)));
      var line = root.getBoundingClientRect().left + root.getBoundingClientRect().width * next;
      rows.forEach(function (row) {
        var box = row.getBoundingClientRect();
        var after = box.left + box.width / 2 < line;
        row.classList.toggle('is-after', after);
        var value = row.querySelector('.compare-val');
        if (!value) return;
        value.textContent = row.getAttribute(after ? 'data-after' : 'data-before');
      });
    }

    function ratioFromEvent(event) {
      var box = root.getBoundingClientRect();
      if (!box.width) return 0.56;
      return (event.clientX - box.left) / box.width;
    }

    setRatio(0.56);
    handle.addEventListener('pointerdown', function (event) {
      dragging = true;
      handle.setPointerCapture(event.pointerId);
      setRatio(ratioFromEvent(event));
    });
    handle.addEventListener('pointermove', function (event) {
      if (!dragging) return;
      setRatio(ratioFromEvent(event));
    });
    handle.addEventListener('pointerup', function () { dragging = false; });
    handle.addEventListener('pointercancel', function () { dragging = false; });
    handle.addEventListener('keydown', function (event) {
      var current = Number(handle.getAttribute('aria-valuenow')) / 100;
      if (event.key === 'ArrowRight') setRatio(current + 0.04);
      if (event.key === 'ArrowLeft') setRatio(current - 0.04);
    });
    window.addEventListener('resize', function () { setRatio(Number(handle.getAttribute('aria-valuenow')) / 100); });
    var switcher = document.querySelector('.compare-switch');
    if (switcher) {
      switcher.addEventListener('click', function (event) {
        var button = event.target.closest('[data-side]');
        if (!button) return;
        var side = button.getAttribute('data-side');
        setRatio(side === 'after' ? 0.9 : 0.1);
        switcher.querySelectorAll('[data-side]').forEach(function (item) {
          var on = item === button;
          item.classList.toggle('is-on', on);
          item.setAttribute('aria-selected', on ? 'true' : 'false');
        });
      });
    }
  }

  function rollOdometers(scope) {
    if (reduced || !window.gsap) return;
    (scope || document).querySelectorAll('[data-odo]').forEach(function (el) {
      if (el.dataset.rolled) return;
      el.dataset.rolled = '1';
      var raw = el.getAttribute('data-odo');
      var formatted = new Intl.NumberFormat('ru-RU').format(Number(raw));
      el.textContent = '';
      el.classList.add('odo');
      var pending = formatted.split('').filter(function (char) { return /\d/.test(char); }).length;
      formatted.split('').forEach(function (char, index) {
        if (!/\d/.test(char)) {
          var sep = document.createElement('span');
          sep.className = 'odo-sep';
          sep.setAttribute('aria-hidden', 'true');
          sep.textContent = char;
          el.appendChild(sep);
          return;
        }
        var col = document.createElement('span');
        col.className = 'odo-col';
        col.setAttribute('aria-hidden', 'true');
        var strip = document.createElement('span');
        strip.className = 'odo-strip';
        for (var digit = 0; digit <= 9; digit += 1) {
          var cell = document.createElement('span');
          cell.textContent = String(digit);
          strip.appendChild(cell);
        }
        col.appendChild(strip);
        el.appendChild(col);
        window.gsap.to(strip, {
          yPercent: -Number(char) * 10,
          duration: 1.1,
          delay: index * 0.05,
          ease: 'power3.out',
          onComplete: function () {
            pending -= 1;
            if (pending > 0) return;
            el.classList.remove('odo');
            el.textContent = formatted;
          },
        });
      });
    });
  }

  window.PremiumFx = { rollOdometers: rollOdometers };

  function initLoader(done) {
    var loader = document.getElementById('loader');
    var key = 'premium-loader-seen';
    if (reduced || !window.gsap || sessionStorage.getItem(key)) {
      if (loader) loader.remove();
      done();
      return;
    }
    sessionStorage.setItem(key, '1');
    var count = document.getElementById('loaderCount');
    var logo = loader.querySelector('.loader-logo');
    var proxy = { value: 0 };
    window.gsap.set(logo, { clipPath: 'inset(100% 0 0 0)' });
    window.gsap.timeline({ onComplete: function () { loader.remove(); done(); } })
      .to(proxy, {
        value: 100,
        duration: 0.7,
        ease: 'power1.out',
        onUpdate: function () {
          count.textContent = String(Math.round(proxy.value)).padStart(3, '0');
        },
      }, 0)
      .to(logo, { clipPath: 'inset(0% 0 0 0)', duration: 0.7, ease: 'power3.out' }, 0)
      .to(loader, {
        clipPath: 'inset(0 0 100% 0 round 0 0 32px 32px)',
        duration: 0.9,
        ease: 'power3.inOut',
      }, 0.7);
  }

  function initLenis() {
    if (!window.Lenis || !window.gsap || !window.ScrollTrigger) return null;
    var lenis = new window.Lenis({ lerp: 0.1 });
    lenis.on('scroll', window.ScrollTrigger.update);
    window.gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    window.gsap.ticker.lagSmoothing(0);
    window.lenis = lenis;
    return lenis;
  }

  function initHeadlines() {
    if (!window.SplitText) return;
    document.querySelectorAll('h2').forEach(function (heading) {
      var split = new window.SplitText(heading, { type: 'lines,words', mask: 'lines' });
      var restored = false;
      function restore() {
        if (restored) return;
        restored = true;
        split.revert();
      }
      split.lines.forEach(function (line) {
        var mask = line.parentElement;
        if (!mask || mask === heading) return;
        mask.style.paddingBlock = '.08em .16em';
        mask.style.marginBlock = '-.08em -.16em';
      });
      window.gsap.from(split.lines, {
        yPercent: 110,
        stagger: 0.08,
        duration: 1.1,
        ease: 'expo.out',
        scrollTrigger: { trigger: heading, start: 'top 88%' },
        onComplete: restore,
        onInterrupt: restore,
      });
    });
  }

  function initScrub() {
    if (!window.SplitText) return;
    document.querySelectorAll('[data-scrub]').forEach(function (node) {
      var split = new window.SplitText(node, { type: 'words' });
      window.gsap.fromTo(split.words, { opacity: 0.15 }, {
        opacity: 1,
        stagger: 0.02,
        ease: 'none',
        scrollTrigger: { trigger: node, start: 'top 80%', end: 'top 35%', scrub: true },
      });
    });
  }

  function initScramble() {
    if (!window.ScrambleTextPlugin) return;
    document.querySelectorAll('[data-scramble]').forEach(function (node) {
      var text = node.textContent;
      window.ScrollTrigger.create({
        trigger: node,
        start: 'top 90%',
        once: true,
        onEnter: function () {
          window.gsap.to(node, {
            duration: 0.8,
            scrambleText: { text: text, chars: '0123456789', speed: 0.4 },
          });
        },
      });
    });
  }

  function initOdometerPrices() {
    window.ScrollTrigger.create({
      trigger: '#pricing',
      start: 'top 75%',
      once: true,
      onEnter: function () { rollOdometers(document.getElementById('pricing')); },
    });
  }

  function initMarquee(track) {
    var group = track.firstElementChild;
    if (!group) return;
    var host = track.closest('.ticker, .foot-marquee') || track;
    track.appendChild(group.cloneNode(true));
    var x = 0;
    var speed = 0.45;
    var target = 0.45;
    var skew = 0;
    var width = group.offsetWidth || 1;
    var isOnScreen = false;
    if (window.ResizeObserver) {
      new ResizeObserver(function () {
        width = group.offsetWidth || 1;
      }).observe(group);
    }
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        isOnScreen = entries[0].isIntersecting;
        track.classList.toggle('is-running', isOnScreen);
      }).observe(host);
    } else {
      isOnScreen = true;
      track.classList.add('is-running');
    }
    window.ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: function (self) {
        var velocity = self.getVelocity();
        target = 0.45 + Math.max(-1.4, Math.min(2.2, velocity / 1400));
        skew = Math.max(-6, Math.min(6, velocity / 180));
      },
    });
    window.gsap.ticker.add(function () {
      if (!isOnScreen) return;
      speed += (target - speed) * 0.06;
      x -= speed * 1.6;
      if (x <= -width) x += width;
      if (x > 0) x -= width;
      window.gsap.set(track, { x: x, skewX: skew });
    });
  }

  function initMagnetic() {
    if (!fine) return;
    document.querySelectorAll('.magnetic').forEach(function (node) {
      node.addEventListener('pointermove', function (event) {
        var rect = node.getBoundingClientRect();
        var x = Math.max(-10, Math.min(10, (event.clientX - rect.left - rect.width / 2) * 0.35));
        var y = Math.max(-10, Math.min(10, (event.clientY - rect.top - rect.height / 2) * 0.35));
        window.gsap.to(node, { x: x, y: y, duration: 0.4, ease: 'power3.out' });
      });
      node.addEventListener('pointerleave', function () {
        window.gsap.to(node, { x: 0, y: 0, duration: 0.6, ease: 'power3.out' });
      });
    });
  }

  function initSpotlight() {
    if (!fine) return;
    document.querySelectorAll('.spot').forEach(function (node) {
      node.addEventListener('pointermove', function (event) {
        var rect = node.getBoundingClientRect();
        node.style.setProperty('--mx', (event.clientX - rect.left) + 'px');
        node.style.setProperty('--my', (event.clientY - rect.top) + 'px');
      });
    });
  }

  function initClip() {
    document.querySelectorAll('.sec-light').forEach(function (section) {
      window.gsap.fromTo(section, { clipPath: 'inset(8% 6% round 32px)' }, {
        clipPath: 'inset(0% 0% round 0px)',
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top 90%',
          end: 'top 45%',
          scrub: true,
          onUpdate: function (self) {
            if (self.progress > 0.98) window.gsap.set(section, { clearProps: 'clipPath' });
          },
        },
      });
    });
  }

  function initStack() {
    var cards = Array.prototype.slice.call(document.querySelectorAll('.pcard'));
    cards.forEach(function (card, index) {
      if (!cards[index + 1]) return;
      window.ScrollTrigger.create({
        trigger: cards[index + 1],
        start: 'top 75%',
        end: 'top 30%',
        scrub: true,
        onUpdate: function (self) {
          window.gsap.set(card, {
            scale: 1 - self.progress * 0.06,
            filter: 'brightness(' + (1 - self.progress * 0.35) + ')',
          });
        },
      });
    });
  }

  function initWordmark() {
    if (!window.SplitText) return;
    var block = document.querySelector('.wordmark-lines');
    if (!block) return;
    var split = new window.SplitText(block, { type: 'chars' });
    window.gsap.from(split.chars, {
      yPercent: 110,
      opacity: 0,
      ease: 'none',
      stagger: 0.02,
      scrollTrigger: {
        trigger: '.wordmark',
        start: 'top 96%',
        end: 'top 60%',
        scrub: true,
      },
    });
  }

  function paintIndustry(progress) {
    var index = document.getElementById('vIndex');
    var bar = document.querySelector('#vProgress i');
    var step = progress >= 1 ? 4 : Math.min(4, Math.floor(progress * 4) + 1);
    if (index) index.textContent = String(step).padStart(2, '0') + ' / 04';
    if (bar) bar.style.setProperty('--p', (progress * 100) + '%');
  }

  function initVerticals() {
    if (!window.gsap || !window.ScrollTrigger) return;
    var mm = window.gsap.matchMedia();

    mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', function () {
      var section = document.getElementById('verticals');
      var frame = document.querySelector('#verticals .v-window');
      var track = document.getElementById('vTrack');
      var prev = document.getElementById('vPrev');
      var next = document.getElementById('vNext');
      if (!section || !frame || !track) return;
      var cards = window.gsap.utils.toArray('#vTrack .v-card');
      frame.scrollLeft = 0;
      function setW() {
        frame.style.setProperty('--v-w', frame.clientWidth + 'px');
      }
      setW();
      window.ScrollTrigger.addEventListener('refreshInit', setW);
      function dist() {
        return Math.max(0, track.scrollWidth - frame.clientWidth);
      }
      function stops() {
        var travel = dist() || 1;
        var origin = cards[0] ? cards[0].offsetLeft : 0;
        var list = cards.map(function (card) {
          return Math.min(1, (card.offsetLeft - origin) / travel);
        });
        return list.filter(function (value, i) {
          return i === 0 || value - list[i - 1] > 0.01;
        });
      }
      var tween = window.gsap.to(track, {
        x: function () { return -dist(); },
        ease: 'none',
        scrollTrigger: {
          id: 'vPin',
          trigger: frame,
          start: 'bottom bottom-=40',
          end: function () { return '+=' + dist(); },
          pin: section,
          scrub: 0.6,
          invalidateOnRefresh: true,
          snap: {
            snapTo: function (value) { return window.gsap.utils.snap(stops(), value); },
            duration: { min: 0.2, max: 0.5 },
            delay: 0.1,
          },
          onUpdate: function (self) { paintIndustry(self.progress); },
        },
      });
      function go(dir) {
        var st = window.ScrollTrigger.getById('vPin');
        if (!st || !window.lenis) return;
        var points = stops();
        var span = st.end - st.start;
        var progress = span > 0 ? (window.scrollY - st.start) / span : 0;
        var nearest = 0;
        points.forEach(function (point, i) {
          if (Math.abs(point - progress) < Math.abs(points[nearest] - progress)) nearest = i;
        });
        var index = Math.max(0, Math.min(points.length - 1, nearest + dir));
        window.lenis.scrollTo(st.start + points[index] * span, { duration: 0.8 });
      }
      function onPrev() { go(-1); }
      function onNext() { go(1); }
      if (prev) prev.addEventListener('click', onPrev);
      if (next) next.addEventListener('click', onNext);
      return function () {
        window.ScrollTrigger.removeEventListener('refreshInit', setW);
        if (tween.scrollTrigger) tween.scrollTrigger.kill();
        window.gsap.set(track, { clearProps: 'x' });
        if (prev) prev.removeEventListener('click', onPrev);
        if (next) next.removeEventListener('click', onNext);
      };
    });

    mm.add('(max-width: 900px)', function () {
      var frame = document.querySelector('#verticals .v-window');
      if (!frame) return;
      function sync() {
        var max = frame.scrollWidth - frame.clientWidth;
        paintIndustry(max > 0 ? frame.scrollLeft / max : 0);
      }
      frame.addEventListener('scroll', sync, { passive: true });
      sync();
      return function () {
        frame.removeEventListener('scroll', sync);
      };
    });
  }

  function featureIndex(progress) {
    if (progress < 0.18) return -1;
    if (progress < 0.62) return 0;
    if (progress < 0.74) return 1;
    if (progress < 0.84) return 2;
    if (progress < 0.93) return 3;
    return 4;
  }

  function markFeature(index) {
    document.querySelectorAll('.feat-list .feat').forEach(function (feat, featIndex) {
      var on = featIndex === index;
      feat.classList.toggle('active', on);
      if (feat.tagName === 'BUTTON') feat.setAttribute('aria-current', on ? 'step' : 'false');
    });
  }

  var tourToken = 0;

  function beginTour() {
    var token = tourToken + 1;
    tourToken = token;
    var stage = document.getElementById('demoStage');
    var device = document.getElementById('ipad');
    if (stage) scrollTo(stage);
    if (!device || !window.IntersectionObserver) return;
    var observer = new IntersectionObserver(function (entries) {
      if (token !== tourToken) return;
      if (entries[0].intersectionRatio < 0.6) return;
      observer.disconnect();
      var pin = window.ScrollTrigger && window.ScrollTrigger.getById('productPin');
      if (!pin || !window.lenis) return;
      window.lenis.scrollTo(pin.end - 8, { duration: 16.8, force: true });
    }, { threshold: [0.6] });
    observer.observe(device);
    function abort() {
      if (token !== tourToken) return;
      tourToken += 1;
      observer.disconnect();
      if (window.lenis) window.lenis.scrollTo(window.scrollY, { immediate: true, force: true });
    }
    window.addEventListener('wheel', abort, { passive: true, once: true });
    window.addEventListener('touchstart', abort, { passive: true, once: true });
    window.addEventListener('keydown', abort, { once: true });
  }

  function pinStart() {
    var raw = getComputedStyle(document.documentElement).getPropertyValue('--nav-h');
    var nav = parseFloat(raw) || 72;
    return 'top top+=' + (nav + 16);
  }

  function initProductPin() {
    if (!isDesktop() || !window.PremiumIpad) return;
    window.ScrollTrigger.create({
      id: 'productPin',
      trigger: '#demoStage',
      start: pinStart,
      end: function () { return '+=' + Math.round(window.innerHeight * 4.9); },
      pin: true,
      scrub: 0.6,
      anticipatePin: 0,
      invalidateOnRefresh: true,
      onUpdate: function (self) {
        var ipad = window.PremiumIpad;
        var progress = 0.1 + self.progress * 0.9;
        if (!ipad.isFree() && !ipad.isPlaying()) ipad.setProgress(progress);
        markFeature(featureIndex(progress));
      },
      onLeaveBack: function () {
        var ipad = window.PremiumIpad;
        if (ipad && !ipad.isFree() && !ipad.isPlaying()) ipad.setProgress(0);
      },
    });
  }

  function initTilt() {
    if (!fine || !isDesktop()) return;
    document.querySelectorAll('#ipad, .pric').forEach(function (node) {
      var rotY = window.gsap.quickTo(node, 'rotationY', { duration: 0.6, ease: 'power3.out' });
      var rotX = window.gsap.quickTo(node, 'rotationX', { duration: 0.6, ease: 'power3.out' });
      node.addEventListener('pointermove', function (event) {
        var rect = node.getBoundingClientRect();
        var px = (event.clientX - rect.left) / rect.width - 0.5;
        var py = (event.clientY - rect.top) / rect.height - 0.5;
        // px и py в диапазоне −0.5…0.5, на краю карточки наклон ровно 4°.
        rotY(px * 8);
        rotX(py * -8);
        node.style.setProperty('--gx', ((px + 0.5) * 100) + '%');
        node.style.setProperty('--gy', ((py + 0.5) * 100) + '%');
      });
      node.addEventListener('pointerleave', function () {
        rotY(0);
        rotX(0);
        node.style.removeProperty('--gx');
        node.style.removeProperty('--gy');
      });
    });
  }

  function initCursorGlow() {
    var glow = document.getElementById('cursorGlow');
    if (!glow || !fine || !isDesktop() || reduced) return null;
    var xTo = window.gsap.quickTo(glow, 'x', { duration: 0.45, ease: 'power3.out' });
    var yTo = window.gsap.quickTo(glow, 'y', { duration: 0.45, ease: 'power3.out' });
    return function (event, visible) {
      glow.style.opacity = visible ? '1' : '0';
      if (!event) return;
      xTo(event.clientX - 160);
      yTo(event.clientY - 160);
    };
  }

  function initCursor() {
    if (!fine || !isDesktop()) return;
    var moveGlow = initCursorGlow();
    var lens = document.getElementById('lens');
    if (!lens) return;
    var label = lens.querySelector('span');
    var seen = false;
    var xTo = window.gsap.quickTo(lens, 'x', { duration: 0.35, ease: 'power3.out' });
    var yTo = window.gsap.quickTo(lens, 'y', { duration: 0.35, ease: 'power3.out' });
    function hide() {
      lens.classList.add('is-off');
      if (moveGlow) moveGlow(null, false);
    }
    window.addEventListener('pointermove', function (event) {
      if (!seen) {
        seen = true;
        lens.style.display = 'grid';
      }
      xTo(event.clientX);
      yTo(event.clientY);
      var field = event.target.closest('input, textarea, select, .contact-form');
      var onDevice = event.target.closest('#ipad');
      var onHandle = event.target.closest('#compareHandle');
      var onChapter = event.target.closest('.feat');
      lens.classList.toggle('is-off', Boolean(field));
      lens.classList.toggle('is-hot', !field && Boolean(onDevice || onHandle || onChapter));
      if (label) {
        label.textContent = onHandle ? 'Потяните' : (onChapter ? 'Перейти' : 'Нажмите');
      }
      if (moveGlow) moveGlow(event, true);
    });
    window.addEventListener('pointerleave', hide);
  }

  function initActiveNav() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav-links a'));
    var bar = document.querySelector('.nav-bar');
    function move(link) {
      if (!link || !bar || !window.Flip) return;
      var state = window.Flip.getState(bar);
      bar.classList.remove('is-idle');
      link.appendChild(bar);
      window.Flip.from(state, { duration: 0.45, ease: 'power3.out' });
    }
    if (bar) bar.classList.add('is-idle');
    function setActive(id) {
      links.forEach(function (link) {
        var on = !!id && link.getAttribute('href') === '#' + id;
        link.classList.toggle('active', on);
        if (on) move(link);
      });
      if (!id && bar) bar.classList.add('is-idle');
    }
    // Зона наблюдения та же, что у rootMargin ниже: 40–50% высоты экрана.
    // Секции выше #product (hero и «Проблема») в меню не представлены: пока
    // середина экрана над #product, подсветки нет — в том числе после возврата наверх.
    var product = document.getElementById('product');
    function beforeProduct() {
      return !!product && product.getBoundingClientRect().top > window.innerHeight * 0.5;
    }
    function syncBeforeProduct() {
      if (beforeProduct()) setActive(null);
    }
    // Записи entries не используются: активная секция пересчитывается по геометрии,
    // поэтому результат не зависит от того, какая секция попала в callback.
    var observer = new IntersectionObserver(function () {
      if (beforeProduct()) {
        setActive(null);
        return;
      }
      var bandTop = window.innerHeight * 0.4;
      var bandBottom = window.innerHeight * 0.5;
      var current = null;
      ['product', 'verticals', 'stack', 'case', 'pricing', 'faq'].forEach(function (id) {
        var section = document.getElementById(id);
        if (!section) return;
        var rect = section.getBoundingClientRect();
        if (rect.top < bandBottom && rect.bottom > bandTop) current = id;
      });
      // Ниже последней секции меню (подвал) прежняя подсветка сохраняется, как раньше.
      if (current) setActive(current);
    }, { rootMargin: '-40% 0px -50% 0px' });
    document.querySelectorAll('#top, #problem, #product, #verticals, #stack, #case, #pricing, #faq').forEach(function (section) {
      observer.observe(section);
    });
    window.addEventListener('scroll', syncBeforeProduct, { passive: true });
    window.addEventListener('resize', syncBeforeProduct);
    syncBeforeProduct();
  }

  var EXTRA_PLUGINS = [
    '/premium/assets/vendor/SplitText.min.js',
    '/premium/assets/vendor/ScrambleTextPlugin.min.js',
    '/premium/assets/vendor/Flip.min.js',
    '/premium/assets/vendor/Draggable.min.js',
  ];

  function loadScript(src) {
    return new Promise(function (resolve) {
      var el = document.createElement('script');
      el.src = src;
      el.onload = function () { resolve(true); };
      el.onerror = function () { resolve(false); };
      document.body.appendChild(el);
    });
  }

  function bootExtra() {
    if (!window.gsap) return;
    var plugins = [
      window.SplitText,
      window.ScrambleTextPlugin,
      window.Flip,
      window.Draggable,
    ].filter(Boolean);
    if (plugins.length) window.gsap.registerPlugin.apply(window.gsap, plugins);
    initHeadlines();
    initScrub();
    initScramble();
    initWordmark();
    if (window.ScrollTrigger) {
      window.ScrollTrigger.sort();
      window.ScrollTrigger.refresh();
    }
  }

  function scheduleExtra() {
    function start() {
      Promise.all(EXTRA_PLUGINS.map(loadScript)).then(bootExtra);
    }
    if (window.requestIdleCallback) {
      window.requestIdleCallback(start, { timeout: 1200 });
    } else {
      window.setTimeout(start, 300);
    }
  }

  function bootMotion() {
    if (!window.gsap || !window.ScrollTrigger) return;
    window.gsap.registerPlugin(window.ScrollTrigger);
    initLenis();
    initOdometerPrices();
    initMarquee(document.getElementById('tickerTrack'));
    initMarquee(document.getElementById('footTrack'));
    initMagnetic();
    initSpotlight();
    initVerticals();
    if (isDesktop()) {
      initProductPin();
      initTilt();
      initCursor();
    } else if (window.PremiumIpad) {
      window.PremiumIpad.enterFree();
    }
    initClip();
    initStack();
    initActiveNav();
    if (window.ScrollTrigger) window.ScrollTrigger.sort();
    var refreshTimer;
    function refreshMotion() {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(function () {
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      }, 120);
    }
    window.addEventListener('load', refreshMotion);
    window.addEventListener('resize', refreshMotion);
    refreshMotion();
    scheduleExtra();
  }

  initNav();
  initFaq();
  initOffers();
  initFormSteps();
  initIndustryPrefill();
  initStickyCta();
  var tourButton = document.getElementById('tourBtn');
  if (tourButton) {
    tourButton.addEventListener('click', function () {
      reachPremiumGoal('ipad_play');
    });
  }
  initCopy();
  initCompare();

  window.PremiumTour = beginTour;
  window.PremiumGoal = reachPremiumGoal;

  initLoader(function () {
    if (reduced) {
      if (window.PremiumIpad) window.PremiumIpad.enterFree();
      initCursorGlow();
      return;
    }
    bootMotion();
  });
})();
