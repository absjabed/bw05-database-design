// Flat drawing parts: for a real thing drawn realistically (a body, an organ,
// a machine, a building) instead of blocks on an isometric floor. The view is
// whichever flat one shows the lesson best: from the front, from the side, or
// cut open.
//
// The isometric parts in parts.js draw solids around a floor point. These draw
// a FLAT VIEW: markup is written in plain screen coordinates (x right, y down)
// and every actor sits at the origin, so the camera can move from the whole
// drawing into one region and everything stays where it is. The drawing is in
// world units, so a pipe looks like a tube at any zoom; flow marks and labels
// keep one readable size on screen.
//
//   createPlate()  a stage for such a drawing: no floor grid, clear corners, a phone label
//   through()      a smooth curve through measured points; mirror() for the other side
//   form()         the subject's outline, painted: soft rim, light, grooves, shade
//   shape()        an inner region (an organ, a tank, a room) with accent states
//   pipe()         a shaded tube along any path; when flowing it shows small
//                  arrowheads and thin moving streaks; `fade` runs its colour from one tone to another
//   callout()      a label beside the drawing with a leader to its part; the camera makes room for it
//   view()         an invisible box the camera frames (one per camera stop)
//   flat()         the stage position of a screen point (for callouts and views)
//   local()        place markup drawn at another scale (an enlarged detail)
//
// Colour only through tokens (css/tokens.css, "Flat drawing"); no hex values
// in markup. See references/stage-2d.md §6 "Flat drawing of a real thing".

import { CX, SY, project } from './iso.js';
import { createStage } from './stage.js';

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const f = (n) => +n.toFixed(1);
let uid = 0;

/**
 * A stage for a flat drawing. Same options and API as createStage, plus
 *   vignette  false leaves the corners untinted: for a solid, light subject
 *             that fills the stage when the camera is close
 *   stage.say(text)  on a narrow screen the side labels are hidden (they would
 *             run off the stage) and this text is shown in a chip above the picture
 * The colour key (lesson.legend) and the chip are rows of the panel, not
 * overlays, so the picture is never underneath them.
 */
export function createPlate(host, { vignette = true, ...opts } = {}) {
  const panel = host.closest('.stage') || host.parentElement;
  const classes = ['is-plate', ...(vignette ? [] : ['is-plate--clear'])];
  panel.classList.add(...classes);
  const chip = document.createElement('div');
  chip.className = 'stage__say';
  chip.setAttribute('aria-hidden', 'true');
  panel.prepend(chip);
  const stage = createStage(host, opts);
  const destroy = stage.destroy;
  stage.say = (text = '') => { chip.textContent = text; };
  stage.destroy = () => { chip.remove(); panel.classList.remove(...classes); destroy(); };
  return stage;
}

/** The stage position whose projection is the screen point (sx, sy). */
export const flat = (sx, sy) => ({ x: (sx / CX + sy / SY) / 2, y: (sy / SY - sx / CX) / 2, z: 0 });

/** Wrap markup drawn in its own frame (a detail drawn larger than life) into world coordinates. */
export const local = (markup, { at = [0, 0], scale = 1 } = {}) => `<g transform="translate(${at[0]} ${at[1]}) scale(${scale})">${markup}</g>`;

/** An invisible camera stop: the stage frames this box (half width, height above its point). */
export const view = (halfWidth, heightAbove) => ({ layer: 0, size: [halfWidth, heightAbove], cls: 'view', markup: '' });

/**
 * A smooth cubic path through points, without overshoot when the spacing is
 * uneven. Write the subject's measured landmarks as points and let this draw
 * the outline. `[x, y, 1]` marks a sharp corner. `move: false` leaves out the
 * leading M, to continue a path.
 */
export function through(pts, { closed = false, move = true } = {}) {
  const n = pts.length;
  const P = (i) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const tangent = (i, chord) => {
    if (P(i)[2]) return chord;
    const a = P(i - 1), b = P(i + 1);
    return unit(b[0] - a[0], b[1] - a[1]);
  };
  let d = move ? `M${f(pts[0][0])} ${f(pts[0][1])}` : '';
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p = P(i), q = P(i + 1);
    const chord = unit(q[0] - p[0], q[1] - p[1]);
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) / 3;
    const t1 = tangent(i, chord), t2 = tangent(i + 1, chord);
    d += `C${f(p[0] + t1[0] * len)} ${f(p[1] + t1[1] * len)} ${f(q[0] - t2[0] * len)} ${f(q[1] - t2[1] * len)} ${f(q[0])} ${f(q[1])}`;
  }
  return d + (closed ? 'Z' : '');
}

/** The same points on the other side of the centre line x = 0. */
export const mirror = (pts) => pts.map(([x, y, c]) => [-x, y, c]);

/**
 * The subject's outline `d`, painted so it has volume instead of looking like
 * a paper cut-out: soft bands of shade just inside the edge, then
 *   light    closed paths over the parts that bulge towards the viewer
 *   groove   open paths along the lines between bulges
 *   shadow   closed paths where shade pools
 * all blurred and clipped to the outline. `detail` is crisp surface lines.
 * The band widths and blurs suit a drawing about 700 world units tall; pass
 * `scale` = its height / 700 for another size. The camera ignores it (size: null).
 * `cls` is a class of your own: a second material (a black motor beside a
 * cream cabinet) sets the --form-* tokens for that class in the stylesheet.
 */
export function form(d, { detail = '', light = '', groove = '', shadow = '', scale = 1, cls = '', layer = 0 } = {}) {
  const id = `form${++uid}`;
  const rim = [56, 38, 24, 13, 6].map((w) => `<path class="form__rim" d="${d}" style="stroke-width:${f(w * scale)}px"/>`).join('');
  const blur = (name, sd) => `<filter id="${id}${name}" x="-10%" y="-5%" width="120%" height="110%"><feGaussianBlur stdDeviation="${(sd * scale).toFixed(2)}"/></filter>`;
  return {
    layer, size: null, cls: `form ${cls}`,
    markup: `<defs><clipPath id="${id}"><path d="${d}"/></clipPath>${blur('a', 3.4)}${blur('b', 1.9)}</defs>
      <path class="form__fill" d="${d}"/>
      <g clip-path="url(#${id})">${rim}
        ${light ? `<g filter="url(#${id}a)"><path class="form__light" d="${light}"/></g>` : ''}
        ${groove || shadow ? `<g filter="url(#${id}b)"><path class="form__groove" d="${groove}" style="stroke-width:${f(3.6 * scale)}px"/><path class="form__shadow" d="${shadow}"/></g>` : ''}
      </g>
      ${detail ? `<path class="form__detail" d="${detail}"/>` : ''}<path class="form__edge" d="${d}"/>`,
  };
}

/**
 * An inner region: fill, optional detail lines, outline, and an accent ring
 * and halo for the states. Give it a class of your own in `cls` and set
 * --shape-fill / --shape-line for that class in the stylesheet. `wrap` places
 * markup drawn in a local frame; `extra` is more markup inside the outline.
 * States: is-active (accent ring), is-found (ring + soft accent halo).
 */
export function shape({ d, cls = '', detail = '', layer = 1, wrap = (m) => m, extra = '' } = {}) {
  return {
    layer, size: null, cls: `shape ${cls}`,
    markup: wrap(`
      <path class="shape__halo" d="${d}"/>
      <path class="shape__fill" d="${d}"/>
      ${detail ? `<path class="shape__detail" d="${detail}"/>` : ''}
      ${extra}
      <path class="shape__edge" d="${d}"/>
      <path class="shape__ring" d="${d}"/>`),
  };
}

// Small arrowheads set along a path, pointing the way it is drawn (the way the flow goes).
function arrowsAlong(d, w, unit) {
  try {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    const len = p.getTotalLength();
    if (!(len > 18 * unit)) return '';
    const size = Math.min(9.5 * unit, Math.max(4.6 * unit, w * 1.5));
    const n = Math.max(1, Math.round(len / (58 * unit)));
    let out = '';
    for (let i = 0; i < n; i++) {
      const at = (len * (i + 0.5)) / n;
      const p0 = p.getPointAtLength(at - 0.5 * unit), p1 = p.getPointAtLength(at + 0.5 * unit);
      const deg = (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI;
      out += `<path class="pipe__arrow" d="M-0.62 -0.5L0.56 0L-0.62 0.5L-0.3 0Z" transform="translate(${((p0.x + p1.x) / 2).toFixed(1)} ${((p0.y + p1.y) / 2).toFixed(1)}) rotate(${deg.toFixed(1)}) scale(${size.toFixed(2)})"/>`;
    }
    return out;
  } catch { return ''; }
}

/**
 * Something that carries a flow along path `d`: a vessel, a pipe, a duct, a
 * wire. Draw the path in the direction of the flow.
 *   tone    names its colour: the tokens --pipe-<tone> and --pipe-<tone>-edge.
 *           'warm' and 'cool' are defined; add your own pair for other names
 *   w       tube width in the path's units
 *   fade    [x1, y1, x2, y2]: the colour runs from `tone` to `to` between
 *           these points (where the thing flowing changes: gas to liquid,
 *           oxygen-rich to oxygen-poor)
 *   thin    true draws a flat hairline with no shading or arrowheads (a
 *           capillary, a wire): for tubes about 1.5 units wide or less
 *   tube    false draws the flow marks only (for a path inside a drawn part)
 *   arrows  false leaves the arrowheads out
 *   marks   'tone' colours streaks and arrowheads like the tube's edge instead
 *           of white: for a bare path over a LIGHT part, where white vanishes
 *   unit    the path's units per world unit when `wrap` scales it (1 = world)
 * States, as classes on the target: `is-flowing` shows the flow (small
 * arrowheads along the tube, thin light streaks travelling inside it) and
 * `is-active` puts an accent glow along the tube (this step is about it).
 * Both can be set together. Flow marks keep a fine, readable size on screen
 * at any zoom, so they never hide the drawing.
 */
export function pipe(d, { tone = 'warm', to = 'cool', w = 3, fade = null, thin = false, tube = true, arrows = true, marks = 'light', layer = 1, unit = 1, wrap = (m) => m } = {}) {
  const id = fade ? `pg${++uid}` : '';
  const grad = fade ? `<defs>
      <linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${fade[0]}" y1="${fade[1]}" x2="${fade[2]}" y2="${fade[3]}">
        <stop offset="0" style="stop-color:var(--pipe-${tone})"/><stop offset="1" style="stop-color:var(--pipe-${to})"/></linearGradient></defs>` : '';
  const ink = fade ? `;stroke:url(#${id})` : '';
  const tubes = !tube ? '' : thin
    ? `<path class="pipe__cap" d="${d}" style="stroke-width:${w}px${ink}"/>`
    : `<path class="pipe__edge" d="${d}" style="stroke-width:${w}px${ink}"/>
       ${fade ? `<path class="pipe__dim" d="${d}" style="stroke-width:${w}px"/>` : ''}
       <path class="pipe__body" d="${d}" style="stroke-width:${w * 0.68}px${ink}"/>
       <path class="pipe__shine" d="${d}" style="stroke-width:${Math.max(0.3, w * 0.2)}px"/>`;
  let lastK = 0;
  return {
    layer, size: null,
    cls: `pipe pipe--${tone}${thin ? ' pipe--cap' : ''}${marks === 'tone' ? ' pipe--toned' : ''}`,
    markup: wrap(`<g style="--p-body:var(--pipe-${tone});--p-edge:var(--pipe-${tone}-edge,var(--pipe-${tone}))">${grad}<path class="pipe__glow" d="${d}"/>${tubes}<path class="pipe__streak" d="${d}"/>${arrows && !thin ? arrowsAlong(d, w, unit) : ''}</g>`),
    draw(actor) {
      const streak = actor.g.querySelector('.pipe__streak');
      const k = streak?.getScreenCTM?.()?.a || 1; // screen px per unit of this path
      if (Math.abs(k - lastK) / k < 0.01) return;
      lastK = k;
      const width = Math.min(3, Math.max(1.1, w * k * 0.36));
      actor.g.style.setProperty('--streak-w', `${(width / k).toFixed(3)}px`);
      actor.g.style.setProperty('--streak-len', `${(7 / k).toFixed(3)}px`);
      actor.g.style.setProperty('--streak-gap', `${(22 / k).toFixed(3)}px`);
      actor.g.style.setProperty('--glow-w', `${(w + 14 / k).toFixed(3)}px`); // the tube plus 7 px each side
    },
  };
}

let ctx;
function textWidth(text, font) {
  ctx ??= document.createElement('canvas').getContext('2d');
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-sans').trim() || 'sans-serif';
  ctx.font = `${font} ${family}`;
  return ctx.measureText(text).width;
}

/**
 * A label beside the drawing: a dot on the part, a leader running sideways
 * (with an elbow to `dy`), and a pill starting `reach` from the dot. Place it
 * with flat(x, y) of the point it names.
 * It keeps ONE SIZE ON SCREEN at every zoom: `reach` and `dy` are screen px,
 * and one callout serves every camera stop. The camera makes room for it. The
 * picture comes first: on a stage too narrow for the labels at full reach the
 * leaders shorten (to 30% at most), and only then does the view zoom out.
 *   tone     '' dark, 'accent' (this step's subject), 'quiet' (context)
 *   column   instead of `reach`: the x OF THE DRAWING where the pill starts.
 *            Labels given the same column line up at every zoom, as in a
 *            textbook figure with a column of labels down each side.
 *   row      instead of `dy`: the y OF THE DRAWING the pill is centred on.
 * A column or row is a place in the drawing, so it does not shorten: on a
 * narrow stage the view zooms out for it. Leave enough between rows for the
 * pills (30 px high) at the smallest zoom you expect.
 */
export function callout(text, { side = 'right', reach = 120, dy = 0, tone = '', column = null, row = null } = {}) {
  const s = side === 'left' ? -1 : 1;
  const w = Math.max(48, textWidth(text, '600 14.5px') + 24), h = 30, gap = 8;
  // Leader length and drop in screen px, for a point at [px, py] of the drawing seen at zoom k.
  const run = (px, k, r) => (column === null ? reach * r : Math.max(6, s * (column - px) * k));
  const drop = (py, k) => (row === null ? dy : (row - py) * k);
  const lead = (len, d) => `M0 0L${f(s * Math.min(18, len * 0.3))} ${f(d)}L${f(s * len)} ${f(d)}`;
  const tag = (len, d) => `translate(${f(s * len)} ${f(d)})`;
  let last = '';
  return {
    layer: 3, size: null,
    // Room on screen around the point, for a leader `r` of its full reach.
    hold(r = 1, k = 1, [px, py] = [0, 0]) {
      const near = s * run(px, k, r), far = near + s * w, d = drop(py, k);
      return [Math.min(0, near, far) - gap, Math.max(0, near, far) + gap, Math.min(0, d - h / 2) - gap, Math.max(0, d + h / 2) + gap];
    },
    cls: `callout ${tone ? 'callout--' + tone : ''}`,
    markup: `
      <path class="callout__lead" d="${lead(reach, dy)}"/>
      <circle class="callout__dot" r="3.4"/>
      <g class="callout__tag" transform="${tag(reach, dy)}">
        <rect class="callout__pill" x="${s > 0 ? 0 : -w}" y="${-h / 2}" width="${w}" height="${h}" rx="10"/>
        <text class="t-callout" x="${(s * w) / 2}" y="0">${esc(text)}</text>
      </g>`,
    // Drawn in screen px: undo the camera's zoom every frame it changes.
    draw(actor, stage) {
      const { x, y, z, s: pop } = actor.p;
      const [sx, sy] = project(x, y, z), k = stage.zoom();
      actor.g.setAttribute('transform', `translate(${sx.toFixed(2)} ${sy.toFixed(2)}) scale(${(pop / k).toFixed(5)})`);
      const len = run(sx, k, stage.reach()), d = drop(sy, k), now = `${len.toFixed(1)} ${d.toFixed(1)}`;
      if (now === last) return;
      last = now;
      actor.g.querySelector('.callout__lead').setAttribute('d', lead(len, d));
      actor.g.querySelector('.callout__tag').setAttribute('transform', tag(len, d));
    },
  };
}
