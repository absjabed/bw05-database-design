// Declarative diagram scene: no per-lesson scene code needed.
//
// Each step's `state` is the complete picture for that step:
//   {
//     nodes: { id: { x, y, title, sub, tone, cls?, tag?, tagTone?, tagLift? } },
//     links: { id: { from, to, flow?, dashed?, cls? } },      flow: true = requests, 'back' = replies, 'rush' = a crowd
//   }
// x / y are in grid units (1 unit = 4U). Keep an id stable across steps and the
// node glides and recolours; drop it and it sinks out; add it and it drops in.
//
// Live per step:  node x, y, cls, and which tag it carries; link flow, dashed, cls.
// Fixed at first appearance:  node title, sub, tone; a tag's tone; a link's ends.
// (To change a title, use a different id, or say it with a tag.)

import { createStage, MOTION } from './stage.js';
import { node, tag, link } from './parts.js';
import { U } from './iso.js';

const GRID = U * 4;
const NODE = { w: 84, d: 84, h: 54 }; // node()'s default size
const NODE_H = NODE.h;

export function createDiagramScene(host, steps, { label = '', ...stageOptions } = {}) {
  const stage = createStage(host, { label, ...stageOptions }); // pad and maxZoom pass through
  // Register every actor any step will need, once.
  for (const step of steps) {
    const { nodes = {}, links = {} } = step.state;
    for (const [id, n] of Object.entries(nodes)) {
      if (!stage.has(id)) stage.add(id, node({ title: n.title, sub: n.sub, tone: n.tone }));
      if (n.tag && !stage.has(`${id}:tag:${n.tag}`)) stage.add(`${id}:tag:${n.tag}`, tag(n.tag, { tone: n.tagTone || '', ...(n.tagLift ? { lift: n.tagLift } : {}) }));
    }
    for (const [id, l] of Object.entries(links)) {
      if (!stage.has(id)) stage.add(id, link(l.from, l.to, { box: NODE }));
    }
  }

  let seen = new Set();
  function show(state, { animate = true } = {}) {
    const { nodes = {}, links = {} } = state;
    const targets = {};
    const fresh = Object.keys(nodes).filter((id) => !seen.has(id));
    let last = 0;
    for (const [id, n] of Object.entries(nodes)) {
      const pos = { x: n.x * GRID, y: n.y * GRID, z: 0 };
      const i = fresh.indexOf(id);
      const delay = i >= 0 ? 120 + i * 130 : 0;
      last = Math.max(last, delay);
      targets[id] = i >= 0
        ? { ...pos, ...MOTION.dropIn, delay, cls: n.cls || '' }
        : { ...pos, dur: 820, cls: n.cls || '' };
      // The tag stands on the back corner of the top face so it never covers the title.
      if (n.tag) targets[`${id}:tag:${n.tag}`] = { x: pos.x - NODE.w / 2, y: pos.y - NODE.d / 2, z: NODE_H, ...MOTION.popIn, delay: delay + 420 };
    }
    // Links draw after the things they connect have landed.
    let k = 0;
    for (const [id, l] of Object.entries(links)) {
      const isNew = !seen.has(id);
      targets[id] = { t: 1, dur: 560, delay: isNew ? last + 520 + k++ * 90 : 0, from: { t: 0 }, cls: `${l.flow ? 'is-flowing' : ''} ${l.flow === 'back' ? 'is-back' : ''} ${l.flow === 'rush' ? 'is-rush' : ''} ${l.dashed ? 'link--dashed' : ''} ${l.cls || ''}` };
    }
    seen = new Set([...Object.keys(nodes), ...Object.keys(links)]);
    stage.set(targets, { animate });
  }

  return { show, destroy: stage.destroy };
}
