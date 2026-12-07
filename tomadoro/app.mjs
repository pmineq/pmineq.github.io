import { createTimer } from './timer.mjs';
import { languages, translate } from './messages.mjs?v=2';

export function initPage(doc, win, { now = () => Date.now() } = {}) {
  const $ = selector => doc.querySelector(selector);
  const all = selector => [...doc.querySelectorAll(selector)];
  const clocks = { focus: createTimer(25, now), short: createTimer(5, now), long: createTimer(15, now) };
  const widgets = createTimer(25, now);
  const harvests = new Map();
  const dial = $('#tomato-dial');
  const range = $('#duration');
  const art = $('.tomato-illustration');
  const motionPreference = win.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };
  let mode = 'focus', tag = 'study', lastTag = '', locale = 'ko', calendarDate = '';
  let gesture = null;
  let marqueePaused = false;
  let scaleMarks;
  let dialValue = 25, dialTarget = 25, dialVelocity = 0, dialFrame = 0, previousFrame = 0;
  const t = (key, values) => translate(locale, key, values);
  const time = seconds => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const localKey = date => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  const currentDate = () => new Date(now());
  const currentHarvests = () => harvests.get(localKey(currentDate())) ?? [];
  const setText = (element, value) => { if (element.textContent !== value) element.textContent = value; };

  function renderScale(value) {
    const ns = 'http://www.w3.org/2000/svg';
    if (!scaleMarks) {
      const fragment = doc.createDocumentFragment();
      scaleMarks = Array.from({ length: 61 }, (_, minute) => {
        const tick = doc.createElementNS(ns, 'line');
        tick.setAttribute('stroke-width', minute % 5 === 0 ? 2.8 : 1.7);
        tick.setAttribute('stroke-linecap', 'round');
        fragment.append(tick);
        let label;
        if (minute % 5 === 0) {
          label = doc.createElementNS(ns, 'text');
          for (const [key, val] of Object.entries({ 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 600, stroke: 'none' })) label.setAttribute(key, val);
          label.textContent = minute;
          fragment.append(label);
        }
        return { minute, tick, label };
      });
      $('#dial-scale').replaceChildren(fragment);
    }
    for (const { minute, tick, label } of scaleMarks) {
      const x = 200 + (minute - value) * 11;
      const y = 250 - (x - 200) ** 2 / 1800;
      tick.setAttribute('x1', x); tick.setAttribute('x2', x);
      tick.setAttribute('y1', y); tick.setAttribute('y2', y + (minute % 5 === 0 ? 11 : 5));
      if (label) { label.setAttribute('x', x); label.setAttribute('y', y + 32); }
    }
  }

  function paintDial(value) {
    renderScale(value);
    art.style.setProperty('--dial-yaw', `${(value - 25) * .85}deg`);
    art.style.setProperty('--dial-roll', `${(value - 25) * .14}deg`);
  }

  function stopDialAnimation() {
    if (dialFrame) win.cancelAnimationFrame?.(dialFrame);
    dialFrame = 0; previousFrame = 0; dialVelocity = 0;
  }

  function animateDial(timestamp) {
    const dt = previousFrame ? Math.min((timestamp - previousFrame) / 1000, .034) : 1 / 60;
    previousFrame = timestamp;
    dialVelocity += ((dialTarget - dialValue) * 150 - dialVelocity * 22) * dt;
    dialValue += dialVelocity * dt;
    const settled = Math.abs(dialTarget - dialValue) < .003 && Math.abs(dialVelocity) < .015;
    if (settled) { dialValue = dialTarget; dialVelocity = 0; previousFrame = 0; }
    paintDial(dialValue);
    dialFrame = settled ? 0 : win.requestAnimationFrame(animateDial);
  }

  function updateDial(value) {
    dialTarget = Math.min(60, Math.max(0, value));
    if (!win.requestAnimationFrame || motionPreference.matches) {
      stopDialAnimation(); dialValue = dialTarget; paintDial(dialValue); return;
    }
    if (!scaleMarks) { dialValue = dialTarget; paintDial(dialValue); }
    if (!dialFrame && Math.abs(dialTarget - dialValue) > .003) dialFrame = win.requestAnimationFrame(animateDial);
  }

  function renderBanner() {
    $('.rhythm-strip').classList.toggle('is-paused', marqueePaused);
    $('[data-marquee-toggle]').setAttribute('aria-pressed', String(marqueePaused));
    $('[data-marquee-toggle]').setAttribute('aria-label', t(marqueePaused ? 'playBanner' : 'pauseBanner'));
  }

  function renderTimers() {
    const hero = clocks[mode].snapshot();
    setText($('#hero-time'), time(hero.remaining));
    const heroAction = hero.running ? 'pause' : hero.locked ? 'resume' : 'start';
    setText($('#hero-toggle'), t(heroAction));
    $('#hero-toggle').classList.toggle('is-running', hero.running);
    $('.timer-desk').classList.toggle('is-running', hero.running);
    const status = hero.running ? 'running' : hero.locked ? 'paused' : hero.remaining === 0 ? 'complete' : 'ready';
    setText($('#hero-status'), t(status));
    range.value = hero.minutes;
    range.disabled = hero.locked;
    range.setAttribute('aria-valuetext', t('minutes', { minutes: hero.minutes }));
    dial.setAttribute('aria-valuenow', hero.minutes);
    dial.setAttribute('aria-valuetext', `${t('minutes', { minutes: hero.minutes })}${hero.locked ? `. ${t('locked')}` : ''}`);
    dial.setAttribute('aria-disabled', String(hero.locked));
    dial.setAttribute('aria-label', `${t(mode)} · ${t('dialLabel')}`);
    range.setAttribute('aria-label', `${t(mode)} · ${t('rangeLabel')}`);
    updateDial(gesture?.horizontal ? gesture.visualMinutes : hero.remaining / 60);
    all('[data-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
    const widget = widgets.snapshot();
    all('[data-widget-time]').forEach(output => setText(output, time(widget.remaining)));
    const widgetAction = t(widget.running ? 'pause' : widget.locked ? 'resume' : 'start');
    all('[data-widget-toggle]').forEach(button => {
      button.setAttribute('aria-label', widgetAction);
      button.classList.toggle('is-running', widget.running);
      setText(button.querySelector('[data-widget-label]'), widgetAction);
    });
    all('[data-widget-minus]').forEach(button => { button.disabled = widget.locked || widget.minutes <= 5; });
    all('[data-widget-plus]').forEach(button => { button.disabled = widget.locked || widget.minutes >= 60; });
    $('#live-progress').style.width = `${widget.progress * 100}%`;
  }

  function tomatoImage() {
    const img = doc.createElement('img');
    img.src = './assets/tomato.png'; img.alt = ''; img.width = 26; img.height = 24;
    return img;
  }

  function renderCalendar() {
    const date = currentDate();
    calendarDate = localKey(date);
    const year = date.getFullYear(), month = date.getMonth();
    $('#calendar-month').textContent = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }).format(date);
    const weekdayFormatter = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    const weekdays = Array.from({ length: 7 }, (_, index) => {
      const span = doc.createElement('span');
      span.textContent = weekdayFormatter.format(new Date(2026, 10, 1 + index)); // A Sunday-first reference week.
      return span;
    });
    $('#calendar-weekdays').replaceChildren(...weekdays);
    const cells = [];
    for (let i = 0; i < new Date(year, month, 1).getDay(); i++) {
      const blank = doc.createElement('span'); blank.setAttribute('aria-hidden', 'true'); cells.push(blank);
    }
    const days = new Date(year, month + 1, 0).getDate();
    for (let day = 1; day <= days; day++) {
      const dayDate = new Date(year, month, day);
      const entries = harvests.get(localKey(dayDate)) ?? [];
      const today = day === date.getDate();
      const cell = doc.createElement('div'); cell.className = 'calendar-cell'; cell.dataset.day = day;
      const label = new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(dayDate);
      cell.setAttribute('aria-label', `${label}${today ? `, ${t('today')}, ${t('harvestTotal', { count: entries.length })}` : ''}`);
      if (today) cell.setAttribute('aria-current', 'date');
      const number = doc.createElement('span'); number.className = 'day-number'; number.textContent = day;
      cell.append(number);
      if (today || entries.length) {
        const crop = doc.createElement('span'); crop.className = 'today-harvest'; crop.hidden = !entries.length;
        crop.append(tomatoImage());
        const count = doc.createElement('span'); count.textContent = `×${entries.length}`;
        if (today) count.id = 'harvest-count';
        crop.append(count); cell.append(crop);
      }
      cells.push(cell);
    }
    $('#calendar-grid').replaceChildren(...cells);
    const entries = currentHarvests();
    $('#harvest-total').textContent = t('harvestTotal', { count: entries.length });
    $('#harvest-basket').replaceChildren(...Array.from({ length: Math.min(entries.length, 3) }, tomatoImage));
    setText($('#harvest-status'), entries.length && lastTag ? t('tagSummary', { tag: t(lastTag) }) : t('emptyCalendar'));
  }

  function setLocale(value) {
    locale = Object.hasOwn(languages, value) ? value : 'ko';
    doc.documentElement.lang = locale;
    $('#language').value = locale;
    all('[data-i18n]').forEach(element => setText(element, t(element.dataset.i18n)));
    all('[data-i18n-aria]').forEach(element => element.setAttribute('aria-label', t(element.dataset.i18nAria)));
    $('[data-mode-group]').setAttribute('aria-label', ['focus', 'short', 'long'].map(key => t(key)).join(' / '));
    $('[data-tag-group]').setAttribute('aria-label', ['study', 'work', 'reading'].map(key => t(key)).join(' / '));
    doc.title = t('pageTitle');
    $('meta[name="description"]').content = t('pageDescription');
    $('meta[property="og:title"]').content = t('pageTitle');
    $('meta[property="og:description"]').content = t('pageDescription');
    all('[data-store]').forEach(link => { link.href = locale === 'ko' ? 'https://apps.apple.com/kr/app/id6830413156' : 'https://apps.apple.com/app/id6830413156'; });
    try { win.localStorage.setItem('tomadoro-language', locale); } catch { /* Private/blocked storage is optional. */ }
    renderTimers(); renderCalendar(); renderBanner();
  }

  all('button[disabled], input[disabled]').forEach(control => { control.disabled = false; });
  $('[data-marquee-toggle]').addEventListener('click', () => { marqueePaused = !marqueePaused; renderBanner(); });
  $('#language').addEventListener('change', event => {
    setLocale(event.target.value);
    try {
      const url = new URL(win.location.href); url.searchParams.set('lang', locale);
      win.history.replaceState(null, '', url);
    } catch { /* The locale still works if history is unavailable. */ }
  });
  $('#hero-toggle').addEventListener('click', () => { clocks[mode].toggle(); renderTimers(); });
  $('#hero-reset').addEventListener('click', () => { clocks[mode].reset(); renderTimers(); });
  range.addEventListener('input', event => { clocks[mode].setMinutes(Number(event.target.value)); renderTimers(); });
  all('[data-mode]').forEach(button => button.addEventListener('click', () => {
    if (mode === button.dataset.mode) return;
    clocks[mode].reset(); mode = button.dataset.mode; clocks[mode].reset(); renderTimers();
  }));
  all('[data-widget-toggle]').forEach(button => button.addEventListener('click', () => { widgets.toggle(); renderTimers(); }));
  all('[data-widget-plus]').forEach(button => button.addEventListener('click', () => { widgets.adjust(5); renderTimers(); }));
  all('[data-widget-minus]').forEach(button => button.addEventListener('click', () => { widgets.adjust(-5); renderTimers(); }));
  $('#widget-reset').addEventListener('click', () => { widgets.reset(); renderTimers(); });
  all('[data-tag]').forEach(button => button.addEventListener('click', () => {
    tag = button.dataset.tag;
    all('[data-tag]').forEach(chip => chip.setAttribute('aria-pressed', String(chip === button)));
  }));
  $('#harvest-button').addEventListener('click', () => {
    const key = localKey(currentDate());
    const entries = harvests.get(key) ?? []; entries.push(tag); harvests.set(key, entries); lastTag = tag;
    renderCalendar();
    $('#harvest-count').parentElement.classList.add('harvest-pop');
    $('#harvest-basket').lastElementChild?.classList.add('harvest-pop');
  });

  dial.addEventListener('pointerdown', event => {
    if (clocks[mode].snapshot().locked || event.button !== 0 || event.isPrimary === false) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, minutes: clocks[mode].snapshot().minutes, horizontal: false };
  });
  dial.addEventListener('pointermove', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    if (!gesture.horizontal) {
      if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) { gesture = null; return; }
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      gesture.horizontal = true; dial.setPointerCapture?.(event.pointerId); dial.classList.add('dragging');
    }
    if (event.cancelable) event.preventDefault();
    const distance = dial.getBoundingClientRect().width / 11;
    gesture.visualMinutes = Math.min(60, Math.max(5, gesture.minutes + dx / distance * 5));
    clocks[mode].setMinutes(gesture.visualMinutes);
    renderTimers();
  });
  function releaseGesture() { gesture = null; dial.classList.remove('dragging'); renderTimers(); }
  for (const type of ['pointerup', 'pointercancel']) dial.addEventListener(type, releaseGesture);
  // Touch begins with implicit capture on the SVG image. Moving capture to the
  // dial emits a bubbling lostpointercapture from that child, not from the dial.
  dial.addEventListener('lostpointercapture', event => { if (event.target === dial) releaseGesture(); });
  dial.addEventListener('keydown', event => {
    const actions = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 };
    if (!(event.key in actions) && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    if (clocks[mode].snapshot().locked) return;
    if (event.key === 'Home') clocks[mode].setMinutes(5);
    else if (event.key === 'End') clocks[mode].setMinutes(60);
    else clocks[mode].adjust(actions[event.key]);
    renderTimers();
  });
  let wheelDistance = 0;
  dial.addEventListener('wheel', event => {
    // Normal vertical scrolling and pinch zoom always belong to the page.
    if (doc.activeElement !== dial || event.ctrlKey || clocks[mode].snapshot().locked || (!event.shiftKey && Math.abs(event.deltaX) <= Math.abs(event.deltaY))) return;
    event.preventDefault();
    wheelDistance += event.deltaX || event.deltaY;
    if (Math.abs(wheelDistance) >= 30) { clocks[mode].adjust(Math.sign(wheelDistance) * 5); wheelDistance = 0; renderTimers(); }
  }, { passive: false });

  function refresh() {
    renderTimers();
    if (calendarDate !== localKey(currentDate())) renderCalendar();
  }
  let savedLocale;
  try { savedLocale = win.localStorage.getItem('tomadoro-language'); } catch { /* Optional preference. */ }
  const queryLocale = new URLSearchParams(win.location.search).get('lang');
  setLocale(Object.hasOwn(languages, queryLocale) ? queryLocale : savedLocale);
  let interval = win.setInterval(refresh, 250);
  doc.addEventListener('visibilitychange', refresh);
  win.addEventListener('pagehide', () => { win.clearInterval(interval); interval = null; releaseGesture(); stopDialAnimation(); });
  win.addEventListener('pageshow', () => { if (interval === null) interval = win.setInterval(refresh, 250); refresh(); });
  motionPreference.addEventListener?.('change', () => updateDial(dialTarget));

  if (win.IntersectionObserver && !motionPreference.matches) {
    const observer = new win.IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } });
    }, { threshold: 0.08 });
    all('[data-reveal]').forEach(element => observer.observe(element));
    doc.documentElement.classList.add('js-reveal');
  }
  return { refresh };
}

if (typeof document !== 'undefined') initPage(document, window);
