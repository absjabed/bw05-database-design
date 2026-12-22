// Pictures made from a slide's data that are not boxes and arrows: bars,
// columns, a timeline, a grid, sample rows of several tables, a plot of points,
// a card, two sources side by side, the parts of a query tool, a set of slots. Each function
// returns markup; panels.js puts it beside the words.
//
//   slide.viz = { kind, …data, title?, say?, note?, label? }
//     title   small caption above the picture
//     say     the one sentence the picture shows, set under it
//     note    a quieter line under that (a caveat, a source)
//     label   what the picture shows, in one sentence, for screen readers and print
//
// A picture can have several views to compare. Buttons above it switch between
// them (with `list: true` they form a list beside it), and so do the number keys:
//   viz.views = [{ label, …data that replaces the base data }]
//   viz.at    = the view shown when the slide opens (0 by default)
// A view may bring its own code, drawn above the picture (under it with `after`):
//   code: { text, title?, lang?, hl?, after? }
//
// A picture can also be built up over a run of slides, one step per slide:
//   viz.build = a name shared by the slides of the run. Between two of them the
//               picture stays still, and only what is new on the slide moves in.

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('en-US') : n);
const tone = (t, base) => `${base}${t ? ` is-${t}` : ''}`;

// ---------- Bars: a few numbers to compare ----------
/** rows: [{ label, sub?, value, show?, tone? }], max? */
function bars(v) {
  const max = v.max ?? Math.max(...v.rows.map((r) => r.value));
  return `<div class="vz-bars">${v.rows.map((r) => `
    <div class="${tone(r.tone, 'vz-bar')}">
      <span class="vz-bar__label">${r.label}${r.sub ? `<small>${r.sub}</small>` : ''}</span>
      <span class="vz-bar__track"><i style="width:${Math.max(0.5, (r.value / max) * 100)}%"></i></span>
      <b class="vz-bar__value">${r.show ?? fmt(r.value)}</b>
    </div>`).join('')}</div>`;
}

// ---------- Columns: steps that rise, tanks that fill, or stacks that grow ----------
/** cols: [{ label, sub?, top?, h?: 0 to 100, stack?: [names], tone? }] */
function columns(v) {
  const tops = v.cols.some((c) => c.top); // then every column keeps room for one, so heights compare
  return `<div class="vz-cols">
    <div class="vz-cols__bars${v.cols.some((c) => c.stack) ? ' vz-cols__bars--stack' : ''}">${v.cols.map((c) => `
      <div class="${tone(c.tone, 'vz-col')}">${tops ? `<b class="vz-col__top">${c.top ?? ''}</b>` : ''}
        <div class="vz-col__well"><div class="vz-col__body"${c.stack ? '' : ` style="height:${c.h}%"`}>${(c.stack || []).map((s, i) => `<span class="vz-chip${i === c.stack.length - 1 && c.fresh !== false && c.stack.length > 1 ? ' is-new' : ''}">${s}</span>`).join('')}</div></div>
      </div>`).join('')}</div>
    <div class="vz-cols__labels">${v.cols.map((c) => `<span class="${tone(c.tone, 'vz-col__label')}">${c.label}${c.sub ? `<small>${c.sub}</small>` : ''}</span>`).join('')}</div>
  </div>`;
}

// ---------- Lanes: what each party holds or does as time passes ----------
/** span?: [from, to]   ticks?: [{ at, text }]   marks?: [{ at, text, align? }]
 *  lanes: [{ label, sub?, segs?: [{ from, to, text, tone? }], dots?: [{ at, text, tone? }] }]
 *  spans?: [{ from, to, text, side? }]   brackets under the lanes */
function lanes(v) {
  const [a, b] = v.span ?? [0, 100];
  const x = (t) => ((t - a) / (b - a)) * 100;
  const rows = [v.marks && '1.7em', v.ticks && '1.4em', `repeat(${v.lanes.length}, var(--lane))`, v.spans && '2.1em'].filter(Boolean).join(' ');
  const blank = '<span></span>';
  return `<div class="vz-lanes" style="--rows:${rows}">
    <div class="vz-lanes__labels">${v.marks ? blank : ''}${v.ticks ? blank : ''}${v.lanes.map((l) => `<span class="vz-lane__label">${l.label}${l.sub ? `<small>${l.sub}</small>` : ''}</span>`).join('')}${v.spans ? blank : ''}</div>
    <div class="vz-lanes__area">
      ${v.marks ? blank : ''}
      ${v.ticks ? `<div class="vz-lanes__ticks">${v.ticks.map((t) => `<span style="left:${x(t.at)}%">${t.text}</span>`).join('')}</div>` : ''}
      ${v.lanes.map((l) => `<div class="vz-lane__track">
        ${(l.segs || []).map((s) => `<span class="${tone(s.tone, 'vz-seg')}" style="left:${x(s.from)}%;width:${x(s.to) - x(s.from)}%">${s.text ?? ''}</span>`).join('')}
        ${(l.dots || []).map((d) => `<span class="${tone(d.tone, 'vz-dot')}" style="left:${x(d.at)}%">${d.text}</span>`).join('')}
      </div>`).join('')}
      ${v.spans ? `<div class="vz-lanes__spans">${v.spans.map((s) => `<span class="vz-span${s.side ? ` vz-span--${s.side}` : ''}" style="left:${x(s.from)}%;width:${x(s.to) - x(s.from)}%"><b>${s.text}</b></span>`).join('')}</div>` : ''}
      ${(v.marks || []).map((m) => `<i class="vz-mark"${m.align ? ` data-align="${m.align}"` : ''} style="left:${x(m.at)}%"><b>${m.text}</b></i>`).join('')}
    </div>
  </div>`;
}

// ---------- Cells: a grid whose cells light up ----------
/** head?: [...]   side?: [row labels]   rows: [[cell]]   text?: true for sentences
 *  data?: true when the grid shows rows of a real table: column names are set as written
 *  cell: 'text' | { t, sub?, tone?, chips?: [{ t, hit? }] }
 *  tones: hit (the answer), soft (read or applied), out (not touched), gone, empty, bad
 *  hlRow / hlCol light one row or column and fade the rest. */
function cells(v) {
  const cell = (c, i, j) => {
    const o = typeof c === 'object' && c !== null ? c : { t: c };
    const lit = v.hlRow != null ? (i === v.hlRow ? 'hit' : 'out') : v.hlCol != null ? (j === v.hlCol ? 'hit' : 'out') : '';
    const inner = o.chips ? o.chips.map((k) => `<span class="vz-chip${k.hit ? ' is-hit' : ''}">${k.t}</span>`).join('') : `${o.t ?? ''}${o.sub ? `<small>${o.sub}</small>` : ''}`;
    return `<td class="${tone(o.tone ?? lit, o.chips ? 'has-chips' : '')}">${inner}</td>`;
  };
  const head = v.head ? `<thead><tr>${v.side ? '<th></th>' : ''}${v.head.map((h, j) => `<th${v.hlCol === j ? ' class="is-hit"' : ''}>${h}</th>`).join('')}</tr></thead>` : '';
  return `<table class="vz-grid${v.text ? ' vz-grid--text' : ''}${v.data ? ' vz-grid--data' : ''}">${head}<tbody>${v.rows.map((r, i) => `<tr>${v.side ? `<th scope="row">${v.side[i]}</th>` : ''}${r.map((c, j) => cell(c, i, j)).join('')}</tr>`).join('')}</tbody></table>`;
}

// ---------- Tables: a few rows from several tables, side by side ----------
/** tables: [{ name, sub?, head?, rows, hlRow?, hlCol?, side?, wide?, dim?, fresh? } | null]
 *  grid?: the column widths, such as '1fr 1.5fr 1fr' (two equal columns by default)
 *  fresh: the table arrives on this slide. A null keeps its place in the grid
 *  free, for a table that arrives on a later slide. */
function tables(v) {
  return `<div class="vz-tables" style="grid-template-columns:${v.grid ?? 'repeat(2, minmax(0, 1fr))'}">${v.tables.map((t) => (t ? `
    <div class="vz-table${t.dim ? ' is-dim' : ''}${t.fresh ? ' is-new' : ''}"${t.wide ? ' style="grid-column:1/-1"' : ''}>
      <p class="vz-table__name">${t.name}${t.sub ? `<small>${t.sub}</small>` : ''}</p>${cells({ data: true, ...t })}
    </div>` : '<div class="vz-table vz-table--gap" aria-hidden="true"></div>')).join('')}</div>`;
}

// ---------- Window: the parts of a query tool, one lit at a time ----------
/** toolbar: [labels]   tree: [lines, indented with spaces]   query: text
 *  tabs: [labels]   out: [text of each tab]   tab: the open tab
 *  lit: 'tree' | 'query' | 'out' | 'bar:2' (a toolbar button) */
function windowPane(v) {
  const on = (part) => (v.lit === part ? ' is-lit' : '');
  const indent = (l) => (l.length - l.trimStart().length) * 0.55;
  return `<div class="vz-win${v.lit ? ' has-lit' : ''}">
    <div class="vz-win__bar${String(v.lit).startsWith('bar') ? ' is-on' : ''}">${v.toolbar.map((b, i) => `<span${v.lit === `bar:${i}` ? ' class="is-lit"' : ''}>${b}</span>`).join('')}</div>
    <div class="vz-win__tree${on('tree')}"><b>${v.treeTitle ?? 'Object Explorer'}</b>${v.tree.map((l) => `<span style="padding-left:${indent(l)}em">${esc(l.trim())}</span>`).join('')}</div>
    <div class="vz-win__query${on('query')}"><b>Query window</b><pre>${esc(v.query)}</pre></div>
    <div class="vz-win__out${on('out')}"><div class="vz-win__tabs">${v.tabs.map((t, i) => `<span${i === (v.tab ?? 0) ? ' class="is-open"' : ''}>${t}</span>`).join('')}</div><pre>${esc(v.out[v.tab ?? 0])}</pre></div>
  </div>`;
}

// ---------- Plot: points on a map, a question, and its nearest neighbours ----------
/** points: [{ x, y, text, left? }]  (x 0 to 100, y 0 to 60)   query: { x, y }   k: how many neighbours */
function plot(v) {
  const q = v.query;
  const far = (p) => Math.hypot(p.x - q.x, p.y - q.y);
  const near = q ? [...v.points].sort((m, n) => far(m) - far(n)).slice(0, v.k ?? 3) : [];
  const reach = near.length ? far(near.at(-1)) + 2.2 : 0;
  return `<svg class="vz-plot" viewBox="0 0 100 62" aria-hidden="true">
    ${q ? `<circle class="vz-plot__reach" cx="${q.x}" cy="${q.y}" r="${reach.toFixed(1)}"/>` : ''}
    ${v.points.map((p) => `<g class="vz-plot__pt${near.includes(p) ? ' is-near' : q ? ' is-far' : ''}"><circle cx="${p.x}" cy="${p.y}" r="1.15"/><text x="${p.x + (p.left ? -2 : 2)}" y="${p.y + 0.9}"${p.left ? ' text-anchor="end"' : ''}>${esc(p.text)}</text></g>`).join('')}
    ${q ? `<g class="vz-plot__q"><path d="M${q.x} ${q.y - 2.2}l2 2.2-2 2.2-2-2.2z"/></g>` : ''}
  </svg>${q ? `<p class="vz-plot__key"><span><i class="is-q"></i>the question</span><span><i class="is-near"></i>its ${v.k ?? 3} nearest products</span><span><i></i>other products</span></p>` : ''}`;
}

// ---------- Card: one answer, with its reasons ----------
/** head, sub?, rows: [[label, text]] */
function card(v) {
  return `<div class="vz-card"><h3>${v.head}</h3>${v.sub ? `<p>${v.sub}</p>` : ''}
    <dl>${v.rows.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl></div>`;
}

// ---------- Sides: two sources, one of which is edited by hand ----------
/** left, right: { title, text, lang }   truth: 0 | 1   roles?: [edited, generated] */
function sides(v, ctx) {
  const roles = v.roles ?? ['Edited by hand', 'Generated from it'];
  const one = (s, i) => `<div class="vz-side ${i === v.truth ? 'is-truth' : 'is-made'}"><b class="vz-side__role">${roles[i === v.truth ? 0 : 1]}</b>${ctx.code({ title: s.title, text: s.text, lang: s.lang }, true)}</div>`;
  return `<div class="vz-sides">${one(v.left, 0)}<i class="vz-sides__way" aria-hidden="true">${v.truth === 0 ? '›' : '‹'}</i>${one(v.right, 1)}</div>`;
}

// ---------- Slots: a fixed number of places, and who holds them ----------
/** total, cols?   groups: [{ n, tone, text }] hold places in this order; the rest are free
 *  queue?: { n, text }   those left outside, waiting for a place */
function slots(v) {
  const held = v.groups.flatMap((g) => Array(g.n).fill(g.tone));
  const free = Math.max(0, v.total - held.length);
  const key = [...v.groups, { n: free, tone: '', text: v.free ?? 'free' }].filter((g) => g.n > 0);
  return `<div class="vz-slots" style="--cols:${v.cols ?? 20}">${[...held, ...Array(free).fill('')].map((t) => `<i class="${tone(t, 'vz-slot')}"></i>`).join('')}</div>
    <p class="vz-slots__key">${key.map((g) => `<span><i class="${tone(g.tone, 'vz-slot')}"></i><b>${g.n}</b> ${g.text}</span>`).join('')}</p>
    ${v.queue ? `<p class="vz-slots__queue"><span>${'<i class="vz-slot is-wait"></i>'.repeat(v.queue.n)}</span>${v.queue.text}</p>` : ''}`;
}

const KIND = { bars, columns, lanes, cells, tables, window: windowPane, plot, card, sides, slots };

/** One picture as markup. `at` is the view on show; `ctx.code` draws a code block. */
export function vizBlock(viz, at = viz.at ?? 0, ctx = {}, swapped = false) {
  const v = viz.views ? { ...viz, ...viz.views[at] } : viz;
  const buttons = viz.views ? `<div class="vz__switch${viz.list ? ' vz__switch--list' : ''}" role="group" aria-label="Compare">${viz.views.map((w, i) => `<button type="button" data-view="${i}" aria-pressed="${i === at}">${w.label}</button>`).join('')}</div>` : '';
  const query = v.code && ctx.code ? `<div class="vz__code${v.code.after ? ' vz__code--after' : ''}">${ctx.code(v.code, true)}</div>` : '';
  const main = `${v.title ? `<p class="vz__title">${v.title}</p>` : ''}${v.code?.after ? '' : query}
    <div class="vz__body vz__body--${v.kind}"${v.label ? ` role="group" aria-label="${esc(v.label)}"` : ''}>${KIND[v.kind](v, ctx)}</div>
    ${v.code?.after ? query : ''}${v.say ? `<p class="vz__say">${v.say}</p>` : ''}${v.note ? `<p class="vz__note">${v.note}</p>` : ''}`;
  const kept = ctx.kept ? ` is-kept${ctx.kept === 'back' ? ' is-back' : ''}` : '';
  return `<figure class="vz${viz.list ? ' vz--side' : ''}${swapped ? ' is-swap' : ''}${kept}" data-viz>${buttons}${viz.list ? `<div class="vz__main">${main}</div>` : main}</figure>`;
}

/** The picture in words, for the printed handout. */
export function vizText(viz) {
  const says = viz.views ? viz.views.map((w) => `${String(w.label).replace(/<[^>]+>/g, '')}: ${String(w.say ?? w.head ?? '').replace(/<[^>]+>/g, '')}`) : [String(viz.say ?? '').replace(/<[^>]+>/g, '')];
  return [viz.label, ...says].filter(Boolean);
}
