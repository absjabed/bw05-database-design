// Primitive catalogue. Every helper returns { markup, size, layer } ready to
// spread into stage.add(). Colour comes only from CSS classes fed by tokens, so
// a part never hard-codes a hex value and both themes work for free.
//
//   f-*  fills      s-*  strokes      t-*  text      p-*  pattern fills
//
// State is expressed with classes on the actor (set through `cls` in a target):
//   is-active  the thing this step is about (accent)
//   is-found   a result (solid accent)
//   is-out     ruled out or not relevant (greyed, hatch hidden)
//   is-flowing a link carrying traffic (beads running along it; add is-back for replies)

import { project, prism, pillow, faceMatrix, CX, SY } from './iso.js';

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

let ctx;
function textWidth(text, font = '500 12.5px') {
  ctx ??= document.createElement('canvas').getContext('2d');
  // Measure in the font the page actually uses, so a mono skin still fits its pills.
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-sans').trim() || 'sans-serif';
  ctx.font = `${font} ${family}`;
  return ctx.measureText(text).width;
}

/** Font size (px) at which `text` fits `room` px, never above `px`. */
const fit = (text, px, weight, room) => (text ? Math.min(px, (px * room) / Math.max(1, textWidth(text, `${weight} ${px}px`))) : px);

/** A value block: the unit of "one thing" in a diagram. */
export function block({ w = 56, d = 56, h = 44, r = 7, text = '' } = {}) {
  const p = prism({ w, d, h, r });
  return {
    layer: 1,
    size: [Math.max(w, d) * 0.9, h + 30],
    cls: 'block',
    markup: `
      <path class="shadow" d="${p.foot}" filter="url(#st-soft)"/>
      <path class="f-left s-ink" d="${p.left}"/>
      <path class="f-right s-ink" d="${p.right}"/>
      <path class="hatch" d="${p.right}" fill="url(#st-hatch)"/>
      <path class="f-top s-ink" d="${p.top}"/>
      <text class="t-face" data-text transform="${faceMatrix.left(p.centers.left)}">${esc(text)}</text>`,
  };
}

/** A low platform that groups blocks: array, tray, queue, shelf.
 *  `hatch: false` leaves the accent stripes off the end face: use it when a
 *  picture has several slabs, so the accent still means "look here". */
export function slab({ w = 400, d = 90, h = 16, r = 12, caption = '', hatch = true } = {}) {
  const p = prism({ w, d, h, r });
  const [cx, cy] = p.centers.left;
  return {
    layer: 0,
    size: [(w + d) * 0.46, h + 20],
    cls: 'slab',
    markup: `
      <path class="shadow" d="${p.foot}" filter="url(#st-soft)"/>
      <path class="f-ink s-ink" d="${p.left}"/>
      <path class="f-right s-ink" d="${p.right}"/>
      ${hatch ? `<path class="hatch" d="${p.right}" fill="url(#st-hatch)"/>` : ''}
      <path class="f-top s-ink" d="${p.top}"/>
      <text class="t-caption" data-text transform="${faceMatrix.left([cx, cy])}">${esc(caption)}</text>`,
  };
}

/**
 * An array laid out as a platform: like slab(), but with a number printed on
 * the front face under each of `n` cells, `pitch` apart, centred on x = 0.
 * Pair it with slot() for visible empty cells.
 */
export function indexedSlab({ n = 8, pitch = 70, d = 96, h = 22, r = 12, margin = 30 } = {}) {
  const w = n * pitch + margin;
  const p = prism({ w, d, h, r });
  const labels = Array.from({ length: n }, (_, i) => {
    const x = (i - (n - 1) / 2) * pitch;
    return `<text class="t-index" transform="${faceMatrix.left(project(x, d / 2, h / 2))}">${i}</text>`;
  }).join('');
  return {
    layer: 0,
    size: [(w + d) * 0.46, h + 20],
    cls: 'slab',
    markup: `
      <path class="shadow" d="${p.foot}" filter="url(#st-soft)"/>
      <path class="f-ink s-ink" d="${p.left}"/>
      <path class="f-right s-ink" d="${p.right}"/>
      <path class="f-top s-ink" d="${p.top}"/>
      ${labels}`,
  };
}

/** A shallow cell marked on a platform: one slot of an array or table. */
export function slot({ w = 60, d = 66, h = 3, r = 9 } = {}) {
  const p = prism({ w, d, h, r });
  return {
    // Layer 1, not 0: on layer 0 the depth sort (x + y) would put the slots on
    // the left half BEHIND the platform they sit on. On layer 1 a slot sorts
    // just before the block standing on it (same x, lower z).
    layer: 1,
    size: [Math.max(w, d) * 0.9, h + 10],
    cls: 'slot',
    markup: `
      <path class="f-slot s-slot" d="${p.left}"/>
      <path class="f-slot s-slot" d="${p.right}"/>
      <path class="f-slot s-slot" d="${p.top}"/>`,
  };
}

/**
 * A node with an icon and a two-line label: server, cache, database, person.
 * `tone` picks one of the role colours defined in tokens.css (a..f).
 */
export function node({ w = 84, d = 84, h = 54, r = 11, title = '', sub = '', tone = 'a' } = {}) {
  // Back to front: soft shadow, one silhouette in the side colour, a faint
  // shade on the right face and towards the floor, the top face with a sheen,
  // a highlight along its front edge, then a single ink outline. No inner
  // edge lines: the highlight is what separates top from side.
  const p = pillow({ w, d, h, r });
  const [tx, ty] = p.centers.top;
  // Usable width across the middle of the top face; long labels shrink to it.
  const room = (w + d) * CX * 0.66;
  const tSize = fit(title, 13, 800, room).toFixed(1), sSize = fit(sub, 10.5, 600, room * 1.05).toFixed(1);
  return {
    layer: 1,
    size: [Math.max(w, d) * 0.95, h + 40],
    cls: `node tone-${tone}`,
    markup: `
      <path class="shadow" d="${p.foot}" filter="url(#st-soft)"/>
      <path class="f-tone-mid" d="${p.body}"/>
      <path class="shade" d="${p.body}" fill="url(#st-shade)"/>
      <path class="shade shade--face" d="${p.right}"/>
      <path class="f-tone" d="${p.top}"/>
      <path class="sheen" d="${p.top}" fill="url(#st-sheen)"/>
      <path class="rim" d="${p.rim}" transform="translate(0 1.5)"/>
      <path class="edge s-ink" d="${p.body}"/>
      <path class="ring" d="${p.top}"/>
      <text class="t-node" x="${tx}" y="${ty - 1}"><tspan data-text style="font-size:${tSize}px">${esc(title)}</tspan><tspan class="t-node-sub" x="${tx}" dy="15" style="font-size:${sSize}px">${esc(sub)}</tspan></text>`,
  };
}

/** A callout pill on a lead line. Put it at the world point it describes. */
export function tag(text, { tone = '', lift = 64 } = {}) {
  const w = Math.max(44, textWidth(text) + 22);
  return {
    layer: 3,
    size: [w / 2 + 6, lift + 34],
    cls: `tag ${tone ? 'tag--' + tone : ''}`,
    markup: `
      <line class="s-lead" x1="0" y1="-4" x2="0" y2="${-lift + 13}"/>
      <circle class="tag__dot" r="4"/>
      <rect class="tag__pill" x="${-w / 2}" y="${-lift - 14}" width="${w}" height="27" rx="10"/>
      <text class="t-tag" data-text y="${-lift}">${esc(text)}</text>`,
  };
}

/**
 * How far from a box's floor centre a floor-level line must start so that it
 * clears the box as drawn. The box's outline on screen is a hexagon (the floor
 * diamond plus the same diamond lifted by h), so the answer depends on the
 * direction: short towards the viewer, long where the line tucks behind.
 */
function clearance(ux, uy, { w, d, h }) {
  const a = ((w + d) / 2) * CX, b = ((w + d) / 2) * SY;
  const hex = [[0, b], [a, 0], [a, -h], [0, -b - h], [-a, -h], [-a, 0]];
  let best = Infinity;
  for (let i = 0; i < 6; i++) {
    const [x1, y1] = hex[i], [x2, y2] = hex[(i + 1) % 6];
    const ex = x2 - x1, ey = y2 - y1, den = ux * ey - uy * ex;
    if (Math.abs(den) < 1e-6) continue;
    const t = (x1 * ey - y1 * ex) / den, s = (x1 * uy - y1 * ux) / den;
    if (t > 0 && s >= 0 && s <= 1) best = Math.min(best, t);
  }
  return isFinite(best) ? best : 0;
}

// Traffic beads. The size and spacing are set in app.css (--bead-size,
// --bead-gap); this is only how far before the arrowhead they stop.
const BEAD = { stopShort: 12 };

/**
 * A link between two actors that follows them as they move.
 * Animate `t` from 0 to 1 to draw it in. Add cls 'is-flowing' for traffic
 * (outlined beads run from start to end; with 'is-back' they run the other
 * way in the reply colour) and 'link--dashed' for an occasional or unused
 * path. All of these can change per step.
 * Pass `box: { w, d, h }` (the size of the solids at each end) and the ends
 * stop at the solids' outlines in any direction; otherwise `gap` is used.
 */
export function link(fromId, toId, { lift = 0, gap = 44, box = null, dashed = false, layer = 0 } = {}) {
  return {
    layer, // 0 = on the floor, under solids; 2 = floating over them
    cls: `link ${dashed ? 'link--dashed' : ''}`,
    markup: `<path class="link__line" marker-end="url(#st-head)"/><path class="link__bead-rim"/><path class="link__bead"/>`,
    draw(actor, stage) {
      const a = stage.get(fromId)?.p, b = stage.get(toId)?.p;
      if (!a || !b) return;
      const [ax, ay] = project(a.x, a.y, a.z + lift);
      const [bx, by] = project(b.x, b.y, b.z + lift);
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const ux = (bx - ax) / len, uy = (by - ay) / len;
      const t = actor.p.t ?? 1;
      const g1 = box ? clearance(ux, uy, box) + 6 : gap;
      const g2 = box ? clearance(-ux, -uy, box) + 12 : gap; // a little more room for the arrowhead
      const x1 = ax + ux * g1, y1 = ay + uy * g1;
      const x2 = x1 + (bx - ux * g2 - x1) * t, y2 = y1 + (by - uy * g2 - y1) * t;
      actor.g.children[0].setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`);
      // Beads travel a slightly shorter track, so they fade out before the arrowhead.
      const run = Math.max(0, Math.hypot(x2 - x1, y2 - y1) - BEAD.stopShort);
      const track = `M${x1.toFixed(1)} ${y1.toFixed(1)}L${(x1 + ux * run).toFixed(1)} ${(y1 + uy * run).toFixed(1)}`;
      actor.g.children[1].setAttribute('d', track);
      actor.g.children[2].setAttribute('d', track);
    },
  };
}
