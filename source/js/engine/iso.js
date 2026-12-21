// Projection and shape helpers for the 2.5D stage.
//
// World space: x runs down-right, y runs down-left, z is straight up.
// A 25 degree dimetric projection reads flatter and calmer than true 30 degree
// isometric, and leaves more room for labels above objects.

const ANGLE = (25 * Math.PI) / 180;
export const CX = Math.cos(ANGLE);
export const SY = Math.sin(ANGLE);

/** World unit. Size everything as a multiple of U so scenes share one rhythm. */
export const U = 28;

const r2 = (n) => Math.round(n * 100) / 100;

/** World (x, y, z) to screen [sx, sy]. */
export function project(x, y, z = 0) {
  return [r2((x - y) * CX), r2((x + y) * SY - z)];
}

const pt = (x, y, z) => project(x, y, z).join(' ');
const poly = (pts) => 'M' + pts.map((p) => pt(...p)).join('L') + 'Z';

/**
 * Face paths for a box centred on its footprint, sitting on z = 0.
 * Returns the three visible faces plus anchor points for labels.
 *
 * `r` rounds the vertical corners. Soft corners are a large part of why these
 * diagrams read as friendly objects rather than CAD: use 6-14 on anything
 * bigger than a small cube, and 0 only when a hard edge is the point.
 */
export function prism({ w, d, h, r = 0 }) {
  const a = w / 2;
  const b = d / 2;
  if (r > 0) return roundedPrism(a, b, h, Math.min(r, a, b));
  return {
    top: poly([[-a, -b, h], [a, -b, h], [a, b, h], [-a, b, h]]),
    right: poly([[a, -b, h], [a, b, h], [a, b, 0], [a, -b, 0]]),
    left: poly([[-a, b, h], [a, b, h], [a, b, 0], [-a, b, 0]]),
    foot: poly([[-a, -b, 0], [a, -b, 0], [a, b, 0], [-a, b, 0]]),
    centers: {
      top: project(0, 0, h),
      left: project(0, b, h / 2),
      right: project(a, 0, h / 2),
    },
  };
}

// Rounded footprint, walked as an angle from -90 to 270 degrees around four
// corner arcs. On screen the box's side is the band between the two points
// where the outline turns back on itself: -45 degrees (far right) and 135
// degrees (far left). The front corner (45 degrees) splits it into the right
// and left faces so they can still be shaded differently.
function roundedPrism(a, b, h, r) {
  const STEP = 15;
  // Corner k is centred here and sweeps from (k * 90 - 90) to (k * 90) degrees.
  const centre = [[a - r, -b + r], [a - r, b - r], [-a + r, b - r], [-a + r, -b + r]];
  const corner = (k, from = k * 90 - 90, to = k * 90) => {
    const pts = [];
    for (let deg = from; deg <= to; deg += STEP) {
      const t = (deg * Math.PI) / 180;
      pts.push([centre[k][0] + r * Math.cos(t), centre[k][1] + r * Math.sin(t)]);
    }
    return pts;
  };
  const band = (pts) => poly([...pts.map(([x, y]) => [x, y, h]), ...[...pts].reverse().map(([x, y]) => [x, y, 0])]);
  const ring = [...corner(0), ...corner(1), ...corner(2), ...corner(3)];
  return {
    top: poly(ring.map(([x, y]) => [x, y, h])),
    right: band([...corner(0, -45, 0), ...corner(1, 0, 45)]),
    left: band([...corner(1, 45, 90), ...corner(2, 90, 135)]),
    foot: poly(ring.map(([x, y]) => [x, y, 0])),
    centers: {
      top: project(0, 0, h),
      left: project(0, b, h / 2),
      right: project(a, 0, h / 2),
    },
  };
}

/**
 * Path through screen points with every corner replaced by a small curve.
 * Rounding on screen (not in the floor plan) softens ALL the corners of a
 * drawn solid at once, top and bottom included, which is what gives a box the
 * cushioned look of a moulded object.
 */
export function roundPath(pts, r, closed = true) {
  const n = pts.length;
  const toward = (p, q, dist) => {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const k = Math.min(dist, len / 2) / len;
    return `${r2(p[0] + (q[0] - p[0]) * k)} ${r2(p[1] + (q[1] - p[1]) * k)}`;
  };
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (!closed && (i === 0 || i === n - 1)) { d += `${i ? 'L' : 'M'}${r2(p[0])} ${r2(p[1])}`; continue; }
    const before = pts[(i - 1 + n) % n], after = pts[(i + 1) % n];
    d += `${i ? 'L' : 'M'}${toward(p, before, r)}Q${r2(p[0])} ${r2(p[1])} ${toward(p, after, r)}`;
  }
  return d + (closed ? 'Z' : '');
}

/**
 * A "pillow" box: the same footprint and height as prism(), drawn as one soft
 * silhouette with a rounded top face and no hard inner edges. Use it for
 * things that are actors in a diagram (a server, a cache, a person's device);
 * keep prism() for countable units such as array cells.
 *
 *   body   the whole outline (fill with the side colour, stroke with ink)
 *   top    the top face
 *   right  the right-hand face, for a faint shading overlay
 *   rim    the front edge of the top face, for a highlight line
 */
const inward = (p, q, dist) => { const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + ((q[0] - p[0]) * dist) / len, p[1] + ((q[1] - p[1]) * dist) / len]; };

export function pillow({ w, d, h, r = 10 }) {
  const a = w / 2;
  const b = d / 2;
  const back = project(-a, -b, h), right = project(a, -b, h), front = project(a, b, h), left = project(-a, b, h);
  const rightFoot = project(a, -b, 0), frontFoot = project(a, b, 0), leftFoot = project(-a, b, 0);
  return {
    body: roundPath([back, right, rightFoot, frontFoot, leftFoot, left], r),
    top: roundPath([back, right, front, left], r),
    right: roundPath([front, right, rightFoot, frontFoot], r),
    rim: roundPath([inward(left, front, r), front, inward(right, front, r)], r, false), // stops short of the rounded corners
    foot: roundPath([project(-a, -b, 0), rightFoot, frontFoot, leftFoot], r),
    centers: {
      top: project(0, 0, h),
      left: project(0, b, h / 2),
      right: project(a, 0, h / 2),
    },
  };
}

/** SVG transform that lays text flat on a face. */
export const faceMatrix = {
  left: ([tx, ty]) => `matrix(${r2(CX)} ${r2(SY)} 0 1 ${tx} ${ty})`,
  right: ([tx, ty]) => `matrix(${r2(CX)} ${r2(-SY)} 0 1 ${tx} ${ty})`,
  top: ([tx, ty]) => `matrix(${r2(CX)} ${r2(-SY)} ${r2(CX)} ${r2(SY)} ${tx} ${ty})`,
};

/** One diamond floor tile, used as an SVG <pattern>. */
export function floorTile() {
  const w = r2(2 * U * CX);
  const h = r2(2 * U * SY);
  return { w, h, d: `M0 ${h / 2}L${w / 2} 0L${w} ${h / 2}L${w / 2} ${h}Z` };
}
