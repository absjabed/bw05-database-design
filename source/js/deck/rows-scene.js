// A picture of rows on a shelf, with an optional second shelf holding a sorted
// copy of one column (an index) whose entries point back at the rows.
//
// It shows what a query has to touch: every row lights up for a scan, a few
// for a seek, and rows read only to be thrown away for OFFSET paging.
//
//   rowsScene({ label, rows: { caption, values }, index?: { caption, values, to } })
//     rows.values   what is printed on each row block, in stored order
//     index.values  the sorted copy
//     index.to      index.to[i] is the position in `rows` that entry i points at
//
// A slide's state says what happened, not where things are:
//   { index?: true,                  the index shelf is on screen
//     read?: 'all' | [positions],    rows the database had to read
//     hits?: [positions],            rows it returns
//     ixHits?: [positions],          index entries it used (their pointers light up)
//     say?: { on: 'rows' | 'index', at: position, text } }   the one label of the slide

import { createStage, MOTION } from '../engine/stage.js';
import { block, slab, tag, link } from '../engine/parts.js';

const PITCH = 70;        // distance between neighbouring blocks
const SLAB_H = 16;
const GAP = 250;         // distance between the two shelves
const LIFT = 14;         // how far a returned row rises
const BLOCK = { w: 56, d: 56, h: 44 };

export const rowsScene = ({ label, rows, index }) => (host, slides) => {
  const stage = createStage(host, { label, pad: { x: 40, top: 96, bottom: 44 }, maxZoom: 2.2 });
  const n = rows.values.length;
  const xOf = (i) => (i - (n - 1) / 2) * PITCH;
  const shelf = (caption, hatch) => slab({ w: n * PITCH + 30, d: 96, h: SLAB_H, caption, hatch });

  stage.add('rows', shelf(rows.caption, !index));
  rows.values.forEach((v, i) => stage.add(`r${i}`, block({ text: v })));
  if (index) {
    stage.add('index', shelf(index.caption, false));
    index.values.forEach((v, i) => stage.add(`i${i}`, block({ text: v })));
    index.to.forEach((r, i) => stage.add(`p${i}`, link(`i${i}`, `r${r}`, { box: BLOCK, layer: 2 })));
  }
  // One tag per distinct label: a tag's width is fixed when it is made.
  for (const text of new Set(slides.map((s) => s.state?.say?.text).filter(Boolean))) stage.add(`say:${text}`, tag(text, { tone: 'accent' }));

  const clsOf = (i, read, hits) => (hits?.includes(i) ? 'is-found' : read === 'all' || read?.includes(i) ? 'is-active' : read || hits ? 'is-out' : '');

  let seen = new Set();
  function show(state, { animate = true } = {}) {
    const t = {};
    const fresh = (id) => !seen.has(id);
    const put = (id, target, order) => { t[id] = fresh(id) ? { ...target, ...MOTION.dropIn, delay: 160 + order * MOTION.stagger } : { ...target, dur: 620 }; };
    const withIndex = Boolean(index && state.index);
    const yRows = withIndex ? -GAP / 2 : 0, yIndex = GAP / 2;

    put('rows', { x: 0, y: yRows, z: 0 }, 0);
    rows.values.forEach((_, i) => {
      const cls = clsOf(i, state.read, state.hits);
      put(`r${i}`, { x: xOf(i), y: yRows, z: SLAB_H + (cls === 'is-found' ? LIFT : 0), cls }, 2 + i);
    });
    if (withIndex) {
      put('index', { x: 0, y: yIndex, z: 0 }, 3);
      index.values.forEach((_, i) => {
        const cls = clsOf(i, null, state.ixHits);
        put(`i${i}`, { x: xOf(i), y: yIndex, z: SLAB_H + (cls === 'is-found' ? LIFT : 0), cls }, 5 + i);
      });
      // Pointers draw after both ends have settled.
      (state.ixHits || []).forEach((i, k) => { t[`p${i}`] = { t: 1, dur: 520, from: { t: 0 }, delay: fresh(`p${i}`) ? 700 + k * 120 : 0, cls: 'is-flowing' }; });
    }
    if (state.say) {
      const { on = 'rows', at, text } = state.say;
      const hits = on === 'index' ? state.ixHits : state.hits;
      t[`say:${text}`] = { x: xOf(at), y: on === 'index' ? yIndex : yRows, z: SLAB_H + BLOCK.h + (hits?.includes(at) ? LIFT : 0), ...MOTION.popIn, delay: seen.size ? 420 : 1100 };
    }
    seen = new Set(Object.keys(t));
    stage.set(t, { animate });
  }
  return { show, destroy: stage.destroy };
};
