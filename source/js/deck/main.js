// Presentation frame: one slide at a time, the picture kept on screen for a
// whole section and changed by each slide, big words beside it.
//
// It is the lesson site's idea with a different frame. A slide is a step: its
// `state` is the whole picture, and the stage works out the motion. What
// differs is the amount of text (one headline, one sentence, one number) and
// the controls (clicker keys, overview, speaker notes).

import { DECK } from './slides.js';
import { switchTheme, paintToggle, paintFavicon } from '../theme.js';
import { codeBlock, panelHTML, hasPanel, vizHTML } from './panels.js';
import { vizText } from './viz.js';
import { snapshot, play, motion } from './motion.js';

const STORAGE = document.documentElement.dataset.storage || 'deck';
const store = {
  set(key, value) { try { localStorage.setItem(`${STORAGE}:${key}`, JSON.stringify(value)); } catch { /* private mode, or a sandboxed frame */ } },
};
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- Flatten sections into one run of slides ----------
// Inside a section that has a picture, a slide with no `state` keeps the
// previous slide's picture (useful for a second sentence about the same thing).
// A section belongs to a chapter (`chapter: n`); the strip at the top shows
// which chapter is on screen. A `checkpoint` slide closes its chapter: it ticks
// the chapter and shows the session map without being asked.
const CHAPTERS = DECK.chapters || [];
const chapterStart = {};
const tabGroups = {}; // slides that list each other as tabs: `tab: { group, label }`
const slides = [];
for (const section of DECK.sections) {
  let last = null;
  for (const slide of section.slides) {
    if (slide.kind === 'checkpoint') slide.map ??= { done: section.chapter ?? -1 };
    if (section.chapter != null && chapterStart[section.chapter] == null) {
      chapterStart[section.chapter] = slides.length;
      // A chapter's first slide shows the question the chapter checks.
      slide.opens = CHAPTERS[section.chapter];
    }
    if (section.createScene) {
      slide.state ??= last;
      if (!slide.state) throw new Error(`Section "${section.title}": the first slide needs a state for the picture.`);
      last = slide.state;
    }
    if (slide.tab) (tabGroups[slide.tab.group] ??= []).push({ label: slide.tab.label, index: slides.length });
    slides.push({ slide, section });
  }
}

const ICON = {
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  overview: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>',
  notes: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-6l-4 3.5v-3.5H5A1.5 1.5 0 0 1 3.5 15V6A1.5 1.5 0 0 1 5 4.5z"/><path d="M8 9h8M8 12.5h5"/></svg>',
  full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1"/><path d="M4.6 4.4v4.2h4.2"/></svg>',
};

const root = document.getElementById('deck');
root.innerHTML = `
  <header class="deck__top">
    <b class="deck__brand">${esc(DECK.title)}</b>
    ${CHAPTERS.length ? `<nav class="trail" aria-label="Where we are in the session">${[1, 2].map((act) => `
      <span class="trail__act">Act ${act}</span>${CHAPTERS.filter((c) => c.act === act).map((c) => `<button class="stop" data-chapter="${c.n}" title="${esc(c.title)}"><i>${c.n}</i><span>${esc(c.short)}</span></button>`).join('')}`).join('<span class="trail__break" title="Break, 10 minutes"></span>')}
    </nav>
    <span class="rows" title="Rows in the Orders table at this point of the story" hidden><small>Orders</small><b data-rows></b><small>rows</small></span>` : '<span class="deck__section" data-section></span>'}
  </header>
  <section class="deck__text" aria-live="polite"></section>
  <section class="deck__stage stage" aria-label="Diagram"><div class="stage__host"></div></section>
  <section class="deck__panel" aria-label="Code, table or map for this slide"></section>
  <footer class="deck__bar">
    <span class="deck__count" data-count></span>
    <nav class="deck__tools" aria-label="Presentation controls">
      <button class="tool" data-act="prev" aria-label="Previous slide" title="Previous (←)">${ICON.prev}</button>
      <button class="tool" data-act="next" aria-label="Next slide" title="Next (→ or Space)">${ICON.next}</button>
      <button class="tool" data-act="replay" aria-label="Play the picture again" title="Play the picture again (R)">${ICON.replay}</button>
      <button class="tool" data-act="overview" aria-label="All slides" title="All slides (O)">${ICON.overview}</button>
      <button class="tool" data-act="notes" aria-label="Speaker notes" aria-pressed="false" title="Speaker notes (N)">${ICON.notes}</button>
      <button class="tool theme-btn" data-act="theme" title="Theme (T)"></button>
      <button class="tool" data-act="full" aria-label="Full screen" title="Full screen (F)">${ICON.full}</button>
    </nav>
  </footer>
  <div class="deck__progress" role="progressbar" aria-label="Progress" aria-valuemin="1" aria-valuemax="${slides.length}"><i></i></div>
  <aside class="notes" aria-label="Speaker notes" hidden>
    <h2>Notes</h2><p class="notes__concept" data-concept hidden></p><p data-notes></p>
    <div class="notes__foot"><span>Next: <b data-upnext></b></span><span data-ends></span><time data-timer>00:00</time></div>
  </aside>
  <div class="overview" role="dialog" aria-modal="true" aria-label="All slides" hidden></div>
  <ol class="handout"></ol>`;

const $ = (sel) => root.querySelector(sel);
const textEl = $('.deck__text'), stageEl = $('.deck__stage'), hostEl = $('.stage__host'), panelEl = $('.deck__panel');
const overviewEl = $('.overview'), notesEl = $('.notes');
const cur = { index: -1, section: null, scene: null, figure: null, view: 0 };

// ---------- One slide's words ----------
// What a chapter-end slide announces: the next chapter's question, in the same
// words that chapter's first slide shows, unless the slide brings its own.
const upNext = (slide, section) => ({
  label: slide.nextLabel || 'Next we check',
  text: slide.next ?? esc(CHAPTERS[(section.chapter ?? 0) + 1]?.question),
});

function renderText({ slide, section }, dir) {
  const kind = slide.kind || (section.createScene ? 'scene' : 'statement');
  const chapter = CHAPTERS[section.chapter];
  const eyebrow = slide.eyebrow ?? (kind === 'checkpoint' ? `Checkpoint · ${chapter?.n ? `chapter ${chapter.n} of ${CHAPTERS.length - 1}` : 'before we start'}` : kind === 'title' ? '' : slide.term ?? section.title);
  const refs = (slide.refs || []).map((r) => `<span class="ref">${esc(r)}</span>`).join('');
  // A slide, or a whole section, can belong to a numbered step of a routine: "Step 4 of 6".
  const step = slide.step ?? section.step;
  const question = slide.opens?.question;
  const next = kind === 'checkpoint' && upNext(slide, section);
  // A section's `caveat` ("Round example numbers") sits under every figure in
  // it, so the room knows what the big number is; a slide may override it.
  const caveat = slide.caveat ?? (slide.figure ? section.caveat : '');
  const page = document.createElement('div');
  page.className = `page page--${kind}`;
  page.style.setProperty('--slide', `${dir * 26}px`);
  page.innerHTML = [
    question
      ? `<p class="page__q"><b>Chapter ${chapter.n} of ${CHAPTERS.length - 1} · We check${refs}</b>${esc(question)}</p>${slide.term ? `<p class="page__eyebrow">${esc(slide.term)}</p>` : ''}`
      : (step || eyebrow || refs) && `<p class="page__eyebrow">${step ? `<span class="page__step">${esc(step)}${eyebrow ? ' · ' : ''}</span>` : ''}${esc(eyebrow)}${refs}</p>`,
    slide.live && `<p class="page__live"><i></i>Live in SSMS<code>${esc(slide.live)}</code>${slide.steps ? `<span>${esc(slide.steps)}</span>` : ''}</p>`,
    `<h1>${esc(slide.title)}</h1>`,
    slide.text && `<p class="page__text">${slide.text}</p>`,
    slide.points && `<ul class="page__points">${slide.points.map((p) => `<li><span>${p}</span></li>`).join('')}</ul>`,
    kind === 'checkpoint' && `<dl class="cp">
      <div><dt>We now know</dt><dd>${slide.know}</dd></div>
      ${slide.goal ? `<div><dt>You leave able to</dt><dd>${slide.goal}</dd></div>` : ''}
      ${next.text ? `<div class="cp__next"><dt>${esc(next.label)}</dt><dd>${next.text}</dd></div>` : ''}</dl>`,
    // Beside a moving picture, a short snippet sits under the words.
    section.createScene && slide.code && codeBlock([].concat(slide.code)[0], true),
    slide.figure && `<div class="figure"><b data-figure></b><span>${esc(slide.figure.label)}</span></div>`,
    slide.vote && `<p class="page__vote"><b>Chat vote</b>${slide.vote}</p>`,
    slide.aside && `<p class="page__aside">${slide.aside}</p>`,
    caveat && `<p class="page__caveat">${esc(caveat)}</p>`,
    // A demo script that shows this slide but is not one of the planned live moments.
    slide.script && `<p class="page__script"><b>Demo script</b><code>${esc(slide.script)}</code>${slide.steps ? esc(slide.steps) : ''}</p>`,
    // One line per entry; the first is the author's name.
    slide.byline && `<p class="page__byline">${[].concat(slide.byline)
      .map((line, i) => (i === 0 ? `<b>${esc(line)}</b>` : esc(line))).join('<br>')}</p>`,
  ].filter(Boolean).join('');
  textEl.replaceChildren(page);
  if (slide.figure) countTo(page.querySelector('[data-figure]'), slide.figure);
  else cur.figure = null;
}

// The headline number rolls from the previous slide's value to this one's,
// so the audience sees it change rather than be replaced. It rolls only when
// the unit is the same: 2,400 ms rolling into 90% would show nonsense on the
// way ("1,200%"). The unit is set smaller than the number.
// `roll: false` stops the roll when two numbers share a unit but count
// different things (0 turned away, then 2,000 served).
// `prefix` is set before the number at full size ("$"); `decimals` keeps that
// many places, also while it rolls ($1.50, not $2).
const number = (n, decimals = 0) => n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
function countTo(el, { value, unit = '', prefix = '', decimals = 0, roll = true }) {
  const u = unit ? `<small>${esc(unit)}</small>` : '';
  const show = (n) => { el.innerHTML = `${esc(prefix)}${number(n, decimals)}${u}`; };
  const prev = cur.figure;
  const from = roll && prev && typeof prev.value === 'number' && prev.unit === unit && prev.prefix === prefix ? prev.value : value;
  cur.figure = { value, unit, prefix };
  if (typeof value !== 'number') { el.innerHTML = `${esc(prefix)}${esc(value)}${u}`; return; }
  if (from === value || reduced()) { show(value); return; }
  const t0 = performance.now(), dur = 700;
  (function tick(now) {
    if (!el.isConnected) return; // the slide changed mid-count
    const k = Math.min(1, (now - t0) / dur);
    show(from + (value - from) * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(tick);
  })(t0);
}

// A timeline reads from left to right, so it gets the whole width of the slide:
// the words sit above it, with the slide's code beside them. `wide` on a slide
// asks for this layout, or refuses it.
const isWide = (slide) => slide.wide ?? Boolean(slide.viz?.kind === 'lanes' && !slide.table && !slide.board && !slide.map && !slide.tab && !(Array.isArray(slide.code) && slide.code.length > 1));

// Which script a slide goes with, said the same way in the notes and the handout:
// `live` is a planned live moment, `script` an extra that is run only if there is time.
const ssms = (slide) => {
  const what = `${slide.live || slide.script}${slide.steps ? `, ${slide.steps}` : ''}.`;
  return slide.live ? `Live in SSMS: ${what} ` : slide.script ? `Optional in SSMS, not in the planned time: ${what}${slide.expect ? ` ${slide.expect}` : ''} ` : '';
};

// ---------- Moving between slides ----------
function go(i) {
  i = Math.max(0, Math.min(slides.length - 1, i));
  if (i === cur.index) return;
  const dir = i > cur.index ? 1 : -1;
  const entry = slides[i];
  const { slide, section } = entry;

  // Set the layout first: the stage measures itself when a scene is created.
  const layout = section.createScene ? 'scene' : hasPanel(slide) ? (isWide(slide) ? 'wide' : 'split') : 'text';
  root.dataset.layout = layout;
  root.dataset.side = layout === 'wide' && slide.code ? 'code' : '';
  root.dataset.kind = slide.kind || '';
  panelEl.className = `deck__panel${slide.map && slide.board ? ' has-two' : ''}`;
  cur.view = slide.viz?.at ?? 0;
  const tabs = slide.tab && tabGroups[slide.tab.group].map((t) => ({ ...t, current: t.index === i }));
  // A picture built up over a run of slides stays still from one to the next.
  const run = slides[cur.index]?.slide.viz?.build;
  const kept = run && run === slide.viz?.build && Math.abs(i - cur.index) === 1 ? (dir > 0 ? 'fwd' : 'back') : '';
  // What the picture before this one showed, so that only the difference moves.
  const before = snapshot(panelEl.querySelector('[data-viz]'));
  panelEl.innerHTML = layout === 'split' || layout === 'wide' ? panelHTML(slide, DECK, { view: cur.view, tabs, kept }) : '';
  const fig = panelEl.querySelector('[data-viz]');
  play(fig, before, Boolean(fig && before?.pic && before.pic === fig.dataset.pic));
  if (section !== cur.section) {
    cur.scene?.destroy();
    cur.scene = null;
    cur.section = section;
    if (section.createScene) {
      stageEl.classList.remove('is-fresh'); void stageEl.offsetWidth; stageEl.classList.add('is-fresh');
      cur.scene = section.createScene(hostEl, section.slides);
    }
  }
  cur.scene?.show(slide.state, { animate: true });
  renderText(entry, dir);

  cur.index = i;
  if (CHAPTERS.length) paintTrail(section.chapter ?? 0, slide.kind === 'checkpoint');
  else $('[data-section]').textContent = section.title || '';
  $('[data-count]').textContent = `${i + 1} / ${slides.length}`;
  $('.deck__progress i').style.width = `${((i + 1) / slides.length) * 100}%`;
  $('.deck__progress').setAttribute('aria-valuenow', i + 1);
  $('[data-notes]').textContent = (ssms(slide) + (slide.notes || '')) || 'No notes for this slide.';
  // The standard name of the slide's concept, and one line to say about it.
  const concept = $('[data-concept]');
  concept.hidden = !slide.term;
  concept.innerHTML = slide.term ? `<b>${esc(slide.term)}.</b> ${esc(slide.define || '')}` : '';
  $('[data-upnext]').textContent = slides[i + 1]?.slide.title || 'End';
  document.title = `${slide.title} · ${DECK.title}`;
  try { history.replaceState(null, '', `#/${i + 1}`); } catch { /* sandboxed frame: the address simply does not update */ }
  if (i > 0) startTimer();
}
// The strip at the top: finished chapters ticked, the current one named.
function paintTrail(chapter, closed) {
  for (const stop of root.querySelectorAll('.stop')) {
    const n = +stop.dataset.chapter, done = n < chapter || (n === chapter && closed);
    stop.classList.toggle('is-done', done);
    stop.classList.toggle('is-now', n === chapter);
    stop.firstElementChild.textContent = done ? '✓' : n;
    if (n === chapter) stop.setAttribute('aria-current', 'step'); else stop.removeAttribute('aria-current');
  }
  const c = CHAPTERS[chapter] || {};
  $('.rows').hidden = !c.rows;
  $('[data-rows]').textContent = c.rows || '';
  $('[data-ends]').innerHTML = c.ends ? `Chapter ends at <b>${esc(c.ends)}</b>` : '';
}
// A picture with several views: show another one without leaving the slide.
function setView(v) {
  const { slide } = slides[cur.index];
  const fig = panelEl.querySelector('[data-viz]');
  if (!fig || !slide.viz?.views?.[v] || v === cur.view) return;
  cur.view = v;
  const before = snapshot(fig);
  fig.outerHTML = vizHTML(slide, v, true);
  play(panelEl.querySelector('[data-viz]'), before, true);
}
// Play the picture's motion again from the start.
function replay() {
  const fig = panelEl.querySelector('[data-viz]');
  if (!fig) return;
  fig.outerHTML = vizHTML(slides[cur.index].slide, cur.view, false);
  play(panelEl.querySelector('[data-viz]'), null, false);
}
const next = () => go(cur.index + 1);
const prev = () => go(cur.index - 1);

// ---------- Overview ----------
function openOverview() {
  // One block per chapter (or per section, in a deck without chapters).
  const groups = [];
  for (const s of DECK.sections) {
    const c = CHAPTERS[s.chapter];
    const label = c ? `${c.n} · ${c.title}` : s.title || '';
    if (!groups.length || groups.at(-1).label !== label) groups.push({ label, slides: [] });
    groups.at(-1).slides.push(...s.slides);
  }
  let n = 0;
  overviewEl.innerHTML = groups.map((g) => `
    ${g.label ? `<h2>${esc(g.label)}</h2>` : ''}
    <div class="overview__row">${g.slides.map((sl) => { const i = n++; return `<button class="overview__card" data-go="${i}" aria-current="${i === cur.index}"><small>${String(i + 1).padStart(2, '0')}${sl.live ? ' · live' : ''}${sl.skip ? ' · skip if late' : ''}</small>${esc(sl.title)}</button>`; }).join('')}</div>`).join('');
  overviewEl.hidden = false;
  overviewEl.querySelector('[aria-current="true"]')?.focus();
}
const closeOverview = () => { overviewEl.hidden = true; };

// ---------- Notes and timer ----------
let started = 0, ticker = 0;
function startTimer() {
  if (started) return;
  started = Date.now();
  ticker = setInterval(() => {
    const s = Math.floor((Date.now() - started) / 1000);
    $('[data-timer]').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }, 1000);
}
function toggleNotes() {
  notesEl.hidden = !notesEl.hidden;
  $('[data-act="notes"]').setAttribute('aria-pressed', !notesEl.hidden);
}

function toggleFull() {
  try { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch?.(() => {}); } catch { /* not allowed here */ }
}
const toggleTheme = () => store.set('theme', switchTheme($('[data-act="theme"]')));

// ---------- Input ----------
const ACT = { prev, next, replay, overview: openOverview, notes: toggleNotes, theme: toggleTheme, full: toggleFull };
root.addEventListener('click', (e) => {
  const view = e.target.closest('[data-view]');
  if (view) return setView(+view.dataset.view);
  const card = e.target.closest('[data-go]');
  if (card) { closeOverview(); return go(+card.dataset.go); }
  if (e.target === overviewEl) return closeOverview();
  const stop = e.target.closest('.stop');
  if (stop && chapterStart[stop.dataset.chapter] != null) return go(chapterStart[stop.dataset.chapter]);
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act) ACT[act]();
});

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (!overviewEl.hidden) { if (k === 'Escape' || k === 'o' || k === 'O') closeOverview(); return; }
  if ((k === ' ' || k === 'Enter') && e.target.closest('button')) return; // let the button do its own thing
  // PageDown / PageUp are what a presentation clicker sends.
  if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Enter') { e.preventDefault(); next(); }
  else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp' || k === 'Backspace') { e.preventDefault(); prev(); }
  else if (k.length === 1 && k >= '1' && k <= '9') setView(+k - 1); // the buttons above a picture
  else if (k === 'Home') go(0);
  else if (k === 'End') go(slides.length - 1);
  else if (k === 'o' || k === 'O') openOverview();
  else if (k === 'n' || k === 'N') toggleNotes();
  else if (k === 'r' || k === 'R') replay();
  else if (k === 't' || k === 'T') toggleTheme();
  else if (k === 'f' || k === 'F') toggleFull();
  else if (k === 'Escape') { notesEl.hidden = true; $('[data-act="notes"]').setAttribute('aria-pressed', 'false'); }
});

// Swipe on a touch screen.
let touch = null;
root.addEventListener('touchstart', (e) => { touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
root.addEventListener('touchend', (e) => {
  if (!touch || !overviewEl.hidden) return;
  const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
  touch = null;
  if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? next : prev)();
}, { passive: true });

const fromHash = () => Math.max(1, parseInt(location.hash.replace(/^#\/?/, ''), 10) || 1) - 1;
addEventListener('hashchange', () => go(fromHash()));

// ---------- Handout for printing ----------
$('.handout').innerHTML = slides.map(({ slide, section }) => `
  <li>${slide.opens?.question ? `<p><b>Chapter ${slide.opens.n}: ${esc(slide.opens.question)}</b></p>` : ''}<h3>${esc(slide.title)}</h3>
    ${slide.step ?? section.step ? `<p><b>${esc(slide.step ?? section.step)}</b></p>` : ''}
    ${slide.term ? `<p><b>${esc(slide.term)}:</b> ${esc(slide.define || '')}</p>` : ''}
    ${slide.text ? `<p>${slide.text}</p>` : ''}
    ${slide.figure ? `<p><b>${esc(slide.figure.prefix || '')}${esc(typeof slide.figure.value === 'number' ? number(slide.figure.value, slide.figure.decimals || 0) : slide.figure.value)} ${esc(slide.figure.unit || '')}</b> ${esc(slide.figure.label)}</p>` : ''}
    ${slide.points ? `<ul>${slide.points.map((p) => `<li>${p}</li>`).join('')}</ul>` : ''}
    ${slide.kind === 'checkpoint' ? `<p><b>We now know:</b> ${slide.know}</p>${slide.goal ? `<p><b>You leave able to:</b> ${slide.goal}</p>` : ''}<p><b>${esc(upNext(slide, section).label)}:</b> ${upNext(slide, section).text}</p>` : ''}
    ${slide.code ? [].concat(slide.code).map((c) => `<pre>${esc(c.text.trim())}</pre>`).join('') : ''}
    ${slide.viz ? vizText(slide.viz).map((line) => `<p>${esc(line)}</p>`).join('') : ''}
    ${slide.table ? `<table>${slide.table.head ? `<tr>${slide.table.head.map((h) => `<th>${h}</th>`).join('')}</tr>` : ''}${slide.table.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>` : ''}
    ${slide.notes || ssms(slide) ? `<p class="handout__notes">${esc(ssms(slide) + (slide.notes || ''))}</p>` : ''}</li>`).join('');

paintToggle($('[data-act="theme"]'));
paintFavicon();
go(fromHash());

// Handle for checking a build from the console or a test script:
//   __deck.cur.index   __deck.go(3)   __deck.next()   __deck.slides.length
window.__deck = { cur, slides, go, next, prev, setView, replay, motion };
