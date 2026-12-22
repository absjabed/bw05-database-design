// What a slide can show beside its words when there is no moving picture:
// code, a table, a picture made from data (viz.js), the session map, the
// suspect board. Each function returns
// markup; main.js decides where it goes.

import { vizBlock } from './viz.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- Code ----------
// Light colouring only: comments, strings and keywords. Enough to read a
// ten-line snippet from the back of a call.
const WORDS = {
  sql: 'SELECT|FROM|WHERE|JOIN|INNER|LEFT|RIGHT|FULL|CROSS|OUTER|IS|ON|GROUP BY|ORDER BY|TOP|AS|AND|OR|NOT|IN|LIKE|BEGIN|TRAN|TRANSACTION|COMMIT|ROLLBACK|UPDATE|SET|INSERT|INTO|VALUES|DELETE|CREATE|ALTER|DROP|ADD|TABLE|INDEX|COLUMN|WITH|OFFSET|ROWS|FETCH|NEXT|ONLY|DESC|ASC|COUNT|SUM|YEAR|INCLUDE|PRIMARY KEY|REFERENCES|NULL|IF|DECLARE|BETWEEN|HAVING|DISTINCT|UNIQUE|EXISTS|THEN|ELSE|END|VIEW|PROCEDURE|TRIGGER|EXEC|AFTER|UNION|ALL|AVG',
  cs: 'var|await|async|public|private|class|record|new|return|foreach|for|in|if|else|try|catch|using|int|long|string|decimal|bool|void|null|true|false|get|set|byte|throw|static|readonly|this|const|let|def|import|from|select|where|function',
};
export function paint(src, lang = 'sql') {
  const words = WORDS[lang === 'sql' ? 'sql' : 'cs'];
  if (lang === 'text') return esc(src);
  const comment = lang === 'sql' ? '--.*$' : lang === 'py' || lang === 'sh' ? '#.*$' : '//.*$';
  const re = new RegExp(`(${comment})|('(?:[^'\\n]|'')*'|"(?:[^"\\n\\\\]|\\\\.)*")|\\b(${words})\\b`, lang === 'sql' ? 'gim' : 'gm');
  let out = '', last = 0;
  for (const m of src.matchAll(re)) {
    out += esc(src.slice(last, m.index));
    out += `<span class="${m[1] ? 'tok-com' : m[2] ? 'tok-str' : 'tok-kw'}">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + esc(src.slice(last));
}

/** code: { text, title?, lang?: 'sql' | 'cs' | 'js' | 'py' | 'sh' | 'text', hl?: [line numbers from 1], mark?: [the same] }
 *  hl lights its lines and fades the rest. mark lights its lines and leaves the rest as they are. */
export function codeBlock(code, compact = false) {
  const lines = paint(code.text.replace(/^\n+|\s+$/g, ''), code.lang || 'sql').split('\n');
  const hl = new Set(code.hl || code.mark || []);
  return `<figure class="codefig${compact ? ' codefig--compact' : ''}">
    ${code.title ? `<figcaption>${esc(code.title)}</figcaption>` : ''}
    <pre class="codeblock${code.hl?.length ? ' has-hl' : hl.size ? ' has-mark' : ''}">${lines.map((l, i) => `<span class="cl${hl.has(i + 1) ? ' is-hl' : ''}">${l || ' '}</span>`).join('')}</pre>
  </figure>`;
}

// ---------- Table ----------
/** table: { head?: [...], rows: [[...]], hl?: row index or [indexes], note? }. Cells may hold <b> and <code>. */
export function tableBlock(table) {
  const hl = new Set([].concat(table.hl ?? []));
  const head = table.head ? `<thead><tr>${table.head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>` : '';
  const body = table.rows.map((r, i) => `<tr${hl.has(i) ? ' class="is-hl"' : ''}>${r.map((c, j) => (j === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`).join('');
  return `<div class="tblwrap"><table class="tbl${table.head ? '' : ' tbl--facts'}">${head}<tbody>${body}</tbody></table>${table.note ? `<p class="tbl__note">${table.note}</p>` : ''}</div>`;
}

// ---------- Session map ----------
/** map: { done: n }  chapters 0..n are ticked, n is "just finished", n + 1 is next. done: -1 ticks nothing. */
export function mapBlock(map, chapters) {
  const row = (c) => {
    const done = c.n <= map.done;
    const cls = [done && 'is-done', c.n === map.done && 'is-just', c.n === map.done + 1 && 'is-next'].filter(Boolean).join(' ');
    return `<li class="${cls}"><i>${done ? '✓' : c.n}</i><span>${esc(c.title)}</span>${c.rows ? `<em>${esc(c.rows)} rows</em>` : ''}</li>`;
  };
  const act = (n, label) => `<li class="map__act">Act ${n} · ${label}</li>${chapters.filter((c) => c.act === n).map(row).join('')}`;
  return `<ol class="map" aria-label="Session map">${act(1, 'Why is it slow?')}<li class="map__break">Break · 10 minutes</li>${act(2, 'Living with data')}</ol>`;
}

// ---------- Suspect board ----------
/** board: { turned: n, fresh?: k }  the first n cards are face up; the last k of those were turned on this slide. */
export function boardBlock(board, suspects) {
  const turned = board.turned ?? 0, fresh = board.fresh ?? 0;
  return `<div class="board" aria-label="Suspect board">${suspects.map((s, i) => {
    const open = i < turned;
    const cls = ['card', open && 'is-turned', open && i >= turned - fresh && 'is-fresh', open && `card--${s.verdict.toLowerCase().replace(/\W+/g, '-')}`].filter(Boolean).join(' ');
    return `<article class="${cls}"><small>Suspect ${i + 1}</small><h3>${esc(s.name)}</h3>${open ? `<b class="card__verdict">${esc(s.verdict)}</b><p>${s.why}</p>` : '<b class="card__q">?</b>'}</article>`;
  }).join('')}</div>`;
}

// ---------- Tabs ----------
/** Slides that share `tab.group` list each other above the panel: [{ label, index, current }]. */
export function tabsBlock(tabs) {
  return `<nav class="vz__switch vz__tabs" aria-label="Slides in this group">${tabs.map((t) => `<button type="button" data-go="${t.index}" aria-pressed="${t.current}">${esc(t.label)}</button>`).join('')}</nav>`;
}

export const hasPanel = (slide) => Boolean(slide.code || slide.table || slide.map || slide.board || slide.viz);

/** The picture of a slide, on view `at`. `swapped` marks a change of view, not of slide.
 *  `kept` ('fwd' or 'back') marks the next step of a picture built up over several slides. */
export const vizHTML = (slide, at, swapped, kept) => vizBlock(slide.viz, at, { code: codeBlock, kept }, swapped);

export function panelHTML(slide, deck, { view = 0, tabs, kept } = {}) {
  const code = slide.code && [].concat(slide.code).map((c) => codeBlock(c)).join('');
  const viz = slide.viz && vizHTML(slide, view, false, kept);
  return [
    tabs && tabsBlock(tabs),
    // The picture leads unless the slide says its code comes first.
    ...(slide.codeFirst ? [code, viz] : [viz, code]),
    slide.table && tableBlock(slide.table),
    slide.map && mapBlock(slide.map, deck.chapters),
    slide.board && boardBlock(slide.board, deck.suspects),
  ].filter(Boolean).join('');
}
