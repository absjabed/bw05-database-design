// What moves when a picture appears or changes.
//
// viz.js draws a picture as plain markup and gives each part a key (data-k:
// which part it is) and a state (data-s: what it shows now). Before a picture
// is replaced, snapshot() records its parts. play() compares the new picture
// with that record:
//   - a part with the same key and state stays still
//   - a changed cell lights up in reading order, the way a database reads rows:
//     a scan takes as long as it has rows, a seek is over at once
//   - a cell with an earlier value shows that value first, then is rewritten
//   - a new row arrives, and a row that changed place glides there
//   - the cells of a result table fly in from the cells they were read from
//   - a timeline plays from left to right behind a moving line
//   - held places are taken one after another, and bars grow to their new length
// A picture with no record before it plays in full.
//
// Nothing here changes what a picture shows in the end: with motion switched
// off, or reduced motion asked for, the picture is simply set.

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** `on: false` sets pictures without movement (used to check layouts). */
export const motion = { on: true };

const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const SEQ = /\bis-(hit|soft|bad|gone)\b/; // tones that mean "read" or "changed": they light up one by one
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();
const wait = (el, ms) => el.style.setProperty('--d', `${Math.round(ms)}ms`);
const fmt = (n, decimals) => n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** The parts of the picture on screen, to compare the next one with. */
export function snapshot(fig) {
  if (!fig) return null;
  const top = fig.getBoundingClientRect().top;
  const parts = new Map(), rows = new Map();
  for (const el of fig.querySelectorAll('[data-k]')) parts.set(el.dataset.k, el.dataset.s ?? '');
  for (const tr of fig.querySelectorAll('tr[data-row]')) rows.set(tr.dataset.row, tr.getBoundingClientRect().top - top);
  return { pic: fig.dataset.pic || '', parts, rows };
}

/** Sets a picture in motion. `same` says the picture before it was this one in another state. */
export function play(fig, before, same) {
  if (!fig || !motion.on || reduced()) return;
  try {
    const diff = Boolean(before && same);
    const was = (el) => (diff ? before.parts.get(el.dataset.k) : undefined);
    // 'old': on screen before, unchanged. 'chg': changed. 'new': was not there.
    const state = (el) => { const w = was(el); return w === undefined ? 'new' : w === (el.dataset.s ?? '') ? 'old' : 'chg'; };
    const ctx = { fig, before, diff, was, state, top: fig.getBoundingClientRect().top };
    fig.classList.add('is-live', diff ? 'is-diff' : 'is-fresh');
    if (diff) for (const el of fig.querySelectorAll('.vz__say, .vz__note, .vz__title, .vz__code')) if (state(el) !== 'old') el.classList.add('m-fade');
    grids(ctx); timeline(ctx); pool(ctx); barsRun(ctx); columnsRun(ctx); plotRun(ctx);
  } catch (err) { console.warn('motion:', err); } // a picture that cannot move is still a picture
}

// ---------- Grids and tables ----------
// The cell a result cell was read from: the same text in a table drawn before
// it, in the row that shares the most with the result row.
function sourceOf(td, sources) {
  const want = text(td);
  if (!want) return null;
  const mine = new Set([...td.parentElement.cells].map(text));
  let best = null, score = -1;
  for (const s of sources) {
    if (text(s) !== want) continue;
    const shared = [...s.parentElement.cells].filter((c) => mine.has(text(c))).length;
    if (shared >= score) { best = s; score = shared; }
  }
  return best;
}

function grids({ fig, before, diff, was, state, top }) {
  const all = [...fig.querySelectorAll('.vz-grid')];
  if (!all.length) return;
  const flow = (el) => Boolean(el.closest('[data-flow]'));
  const rows = all.flatMap((g) => [...(g.tBodies[0]?.rows ?? [])]);
  let t = diff ? 60 : 260; // when the next thing starts, in ms

  // Where the cells of a result table come from. Measured before anything moves.
  const flights = [], sources = [];
  for (const g of all) {
    const tds = [...g.querySelectorAll('td[data-k]')];
    if (flow(g)) for (const td of tds) {
      if (state(td) === 'old') continue;
      const src = sourceOf(td, sources);
      flights.push({ td, src, from: src?.getBoundingClientRect(), to: td.getBoundingClientRect() });
    }
    sources.push(...tds);
  }

  // A grid most of whose cells show something else is another table in the same
  // place. Its rows arrive like new ones, and nothing in it is rewritten.
  const shown = (s) => s.slice(s.indexOf('|') + 1);
  const replaced = new Set();
  if (diff) for (const g of all) {
    const tds = [...g.querySelectorAll('td[data-k]')];
    const other = tds.filter((td) => { const w = was(td); return w === undefined || shown(w) !== shown(td.dataset.s ?? ''); }).length;
    if (tds.length && other / tds.length > 0.5) replaced.add(g);
  }
  const fresh = (el) => replaced.has(el.closest('.vz-grid'));

  // Rows: a new one arrives from above, one that changed place glides there.
  const arriving = rows.filter((tr) => !flow(tr) && !(diff && !fresh(tr) && before.rows.has(tr.dataset.row)));
  const step = Math.min(42, 520 / Math.max(1, arriving.length));
  arriving.forEach((tr, i) => { tr.classList.add('m-row'); wait(tr, t + i * step); });
  if (diff) for (const tr of rows) {
    const old = before.rows.get(tr.dataset.row);
    if (old === undefined) continue;
    const dy = old - (tr.getBoundingClientRect().top - top);
    if (Math.abs(dy) > 3) tr.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 560, easing: EASE });
  }
  if (arriving.length) t += arriving.length * step + (diff ? 120 : 280);

  // Cells that changed light up in reading order. A table with column names is
  // read row by row; a grid without them is read cell by cell. A table can ask
  // to be read after the others (data-order).
  const live = all.filter((g) => !flow(g)).flatMap((g) => [...g.querySelectorAll('td[data-k]')]).filter((td) => state(td) !== 'old');
  const unit = (td) => (td.closest('.vz-grid').dataset.seq === 'cell' ? td : td.parentElement);
  const rank = (td) => Number(td.closest('.vz-table')?.dataset.order ?? 0);
  const seq = [];
  for (const td of live) {
    const prev = fresh(td) ? undefined : was(td);
    const [tone0, shown0] = prev === undefined ? [] : [prev.slice(0, prev.indexOf('|')), shown(prev)];
    const now = td.dataset.s ?? '';
    const tone1 = now.slice(0, now.indexOf('|')), shown1 = shown(now);
    if (tone1 === 'out') { if (tone0 !== 'out') { td.classList.add('m-out'); wait(td, t); } continue; }
    const toned = SEQ.test(td.className) && tone0 !== tone1;
    const reworded = prev !== undefined && shown0 !== shown1;
    // The value the cell held before: named by the slide, or the one it showed a moment ago.
    const old = td.dataset.was ?? (reworded && shown0 && !td.children.length ? shown0 : null);
    if (toned || reworded || old != null) seq.push({ td, kind: toned ? 'm-tone' : 'm-val', old });
  }
  seq.sort((a, b) => rank(a.td) - rank(b.td)); // stable: reading order within a table
  const units = [...new Set(seq.map((s) => unit(s.td)))];
  const gap = units.length > 1 ? Math.max(40, Math.min(120, 1500 / units.length)) : 0;
  for (const { td, kind, old } of seq) {
    const at = t + units.indexOf(unit(td)) * gap + (old != null ? 520 : 0);
    td.classList.add(kind);
    wait(td, at);
    if (old != null) rewrite(td, old, at);
  }
  if (units.length) t += (units.length - 1) * gap + (seq.some((s) => s.old != null) ? 900 : 360);

  // A result row flies in from the cells it was read from.
  if (!flights.length) return;
  const accent = getComputedStyle(fig).getPropertyValue('--accent').trim() || 'currentColor';
  const out = [...new Set(flights.map((f) => f.td.parentElement))];
  const hop = out.length > 1 ? Math.max(80, Math.min(180, 900 / out.length)) : 0;
  const lit = new Set();
  for (const f of flights) {
    const at = t + out.indexOf(f.td.parentElement) * hop;
    if (!f.src) { f.td.animate([{ opacity: 0, transform: 'scale(0.85)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: at + 180, easing: EASE, fill: 'backwards' }); continue; }
    const dx = f.from.left - f.to.left, dy = f.from.top - f.to.top;
    f.td.animate([{ transform: `translate(${dx}px, ${dy}px)`, opacity: 0 }, { opacity: 1, offset: 0.18 }, { transform: 'none', opacity: 1 }], { duration: 680, delay: at, easing: EASE, fill: 'backwards' });
    if (lit.has(f.src)) continue;
    lit.add(f.src);
    f.src.animate([{ boxShadow: `0 0 0 0 ${accent}` }, { boxShadow: `0 0 0 3px ${accent}`, offset: 0.35 }, { boxShadow: `0 0 0 0 transparent` }], { duration: 560, delay: Math.max(0, at - 80) });
  }
}

// A cell that had another value: show the old one, then write the new one over it.
function rewrite(td, old, at) {
  const now = td.innerHTML;
  td.textContent = old;
  setTimeout(() => { if (td.isConnected) td.innerHTML = now; }, at);
}

// ---------- Timeline: plays from left to right ----------
function timeline({ fig, diff, state }) {
  const area = fig.querySelector('.vz-lanes__area');
  if (!area) return;
  const live = [...area.querySelectorAll('.vz-seg, .vz-dot, .vz-mark, .vz-span')].filter((el) => {
    const old = state(el) === 'old';
    el.classList.toggle('m-old', old);
    return !old;
  });
  if (!live.length) return;
  const left = (el) => parseFloat(el.style.left) || 0;
  const right = (el) => left(el) + (parseFloat(el.style.width) || 0);
  const from = Math.min(...live.map(left)), to = Math.max(...live.map(right));
  const total = Math.max(500, Math.min(1900, (to - from) * 20)); // the whole width takes about two seconds
  const per = total / Math.max(1, to - from);
  const lead = diff ? 120 : 420;
  for (const el of live) {
    wait(el, lead + (left(el) - from) * per);
    if (el.classList.contains('vz-seg')) el.style.setProperty('--t', `${Math.round(Math.max(220, (right(el) - left(el)) * per))}ms`);
  }
  const tracks = [...area.querySelectorAll('.vz-lane__track')];
  if (!tracks.length) return;
  const head = document.createElement('i');
  head.className = 'vz-head';
  head.setAttribute('aria-hidden', 'true');
  head.style.top = `${tracks[0].offsetTop}px`;
  head.style.height = `${tracks.at(-1).offsetTop + tracks.at(-1).offsetHeight - tracks[0].offsetTop}px`;
  area.append(head);
  head.animate(
    [{ left: `${from}%`, opacity: 0 }, { left: `${from}%`, opacity: 1, offset: 0.04 }, { left: `${to}%`, opacity: 1, offset: 0.94 }, { left: `${to}%`, opacity: 0 }],
    { duration: total / 0.9, delay: Math.max(0, lead - total * 0.045), easing: 'linear', fill: 'both' },
  ).finished.then(() => head.remove(), () => {});
}

// ---------- Slots: places are taken one after another ----------
function pool({ fig, diff, state }) {
  const places = [...fig.querySelectorAll('.vz-slots > .vz-slot')];
  if (!places.length) return;
  const taken = places.filter((el) => state(el) !== 'old' && /\bis-/.test(el.className));
  const lead = diff ? 80 : 380;
  const step = Math.min(45, 1300 / Math.max(1, taken.length));
  taken.forEach((el, i) => { el.classList.add('m-take'); wait(el, lead + i * step); });
  const after = lead + taken.length * step + 160;
  const queue = fig.querySelector('.vz-slots__queue');
  if (!queue || state(queue) === 'old') return;
  queue.classList.add('m-queue');
  wait(queue, after);
  [...queue.querySelectorAll('.vz-slot')].forEach((el, i) => { el.classList.add('m-in'); wait(el, after + 120 + i * 55); });
}

// ---------- Bars: grow to their length while the number counts ----------
function count(el, from, to, duration, lead) {
  if (!el || el.children.length || !Number.isFinite(to) || !Number.isFinite(from) || from === to) return;
  const decimals = (String(to).split('.')[1] || '').length;
  const whole = el.textContent, goal = fmt(to, decimals);
  if (!whole.includes(goal)) return; // the label is not the plain number: leave it
  const show = (n) => { el.textContent = whole.replace(goal, fmt(n, decimals)); };
  show(from);
  const t0 = performance.now() + lead;
  (function tick(now) {
    if (!el.isConnected) return;
    const k = Math.max(0, Math.min(1, (now - t0) / duration));
    show(k === 1 ? to : from + (to - from) * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(tick);
  })(performance.now());
}
function barsRun({ fig, was, state }) {
  for (const bar of fig.querySelectorAll('.vz-bar__track > i[data-k]')) {
    const st = state(bar);
    const [w1, n1] = bar.dataset.s.split('|');
    const value = bar.closest('.vz-bar').querySelector('.vz-bar__value');
    if (st === 'old') { bar.classList.add('m-old'); continue; }
    if (st === 'new') { count(value, 0, Number(n1), 800, 200); continue; }
    const [w0, n0] = was(bar).split('|');
    bar.classList.add('m-old'); // no growing from nothing: it grows from where it was
    bar.animate([{ width: `${w0}%` }, { width: `${w1}%` }], { duration: 800, easing: EASE });
    count(value, Number(n0), Number(n1), 800, 0);
  }
}

// ---------- Columns: a level moves to its new height, a new chip drops in ----------
function columnsRun({ fig, diff, was, state }) {
  for (const body of fig.querySelectorAll('.vz-col__body[data-k]')) {
    const st = state(body);
    if (st !== 'new') body.classList.add('m-old');
    if (st === 'chg') {
      const h0 = was(body).split('|')[0], h1 = body.dataset.s.split('|')[0];
      if (h0 && h1 && h0 !== h1) body.animate([{ height: `${h0}%` }, { height: `${h1}%` }], { duration: 750, easing: EASE });
    }
    [...body.querySelectorAll('.vz-chip[data-k]')].filter((chip) => state(chip) === 'new').forEach((chip, i) => {
      chip.classList.add('m-chip');
      wait(chip, (diff ? 100 : 520) + i * 90);
    });
  }
}

// ---------- Plot: the points appear, then the circle reaches out from the question ----------
function plotRun({ fig, diff, state }) {
  const svg = fig.querySelector('.vz-plot');
  if (!svg) return;
  const reach = svg.querySelector('.vz-plot__reach');
  if (reach && state(reach) !== 'old') reach.classList.add('m-reach');
  [...svg.querySelectorAll('.vz-plot__pt')].forEach((pt, i) => {
    const st = state(pt);
    if (!diff) { pt.classList.add('m-pt'); wait(pt, 200 + i * 28); } else if (st === 'chg') { pt.classList.add('m-pt'); wait(pt, 380); }
  });
}
