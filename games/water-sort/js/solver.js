// Weighted A* solver. Used to validate generated levels, compute "par", and give hints.
//
// Heuristic: (number of same-color runs across all tubes) - (number of colors).
// A pour lowers the run count by at most one, so this never overestimates the
// remaining moves; weighting it trades optimality for speed.

import { pourAmount, isSolved, topRun } from './model.js';

const encodeTube = (t) => String.fromCharCode(...t.map((c) => 97 + c));

function stateKey(tubes) {
  return tubes.map(encodeTube).sort().join('|');
}

function heuristic(tubes) {
  let runs = 0;
  const colors = new Set();
  for (const t of tubes) {
    for (let i = 0; i < t.length; i++) {
      colors.add(t[i]);
      if (i === 0 || t[i] !== t[i - 1]) runs++;
    }
  }
  return runs - colors.size;
}

const isUniform = (t) => t.every((u) => u === t[0]);

/** Legal, non-pointless moves from a state, as [from, to] pairs. */
export function candidateMoves(tubes, cap) {
  const moves = [];
  let firstEmpty = -1;
  for (let i = 0; i < tubes.length; i++) {
    if (tubes[i].length === 0) {
      firstEmpty = i;
      break;
    }
  }
  for (let from = 0; from < tubes.length; from++) {
    const src = tubes[from];
    if (src.length === 0) continue;
    const uniform = isUniform(src);
    for (let to = 0; to < tubes.length; to++) {
      if (to === from) continue;
      const dst = tubes[to];
      if (dst.length === 0) {
        // Empty tubes are interchangeable; moving a single-color tube into one is pointless.
        if (to !== firstEmpty || uniform) continue;
      }
      if (pourAmount(tubes, from, to, cap) === 0) continue;
      moves.push([from, to]);
    }
  }
  return moves;
}

// Minimal binary min-heap keyed on [f, -g, seq] for deterministic ordering.
class Heap {
  constructor() {
    this.items = [];
  }
  get size() {
    return this.items.length;
  }
  static less(a, b) {
    if (a.f !== b.f) return a.f < b.f;
    if (a.g !== b.g) return a.g > b.g;
    return a.seq < b.seq;
  }
  push(node) {
    const a = this.items;
    a.push(node);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!Heap.less(a[i], a[p])) break;
      [a[i], a[p]] = [a[p], a[i]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && Heap.less(a[l], a[m])) m = l;
        if (r < a.length && Heap.less(a[r], a[m])) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}

/**
 * Solve from `tubes`. Returns { moves: [[from,to],...], expanded } or
 * { moves: null, expanded, exhausted } when unsolvable (exhausted=true) or over budget.
 */
export function solve(tubes, cap, { maxNodes = 150000, weight = 1.2 } = {}) {
  const start = tubes.map((t) => t.slice());
  if (isSolved(start)) return { moves: [], expanded: 0 };

  const best = new Map([[stateKey(start), 0]]);
  const open = new Heap();
  let seq = 0;
  open.push({ tubes: start, g: 0, f: weight * heuristic(start), parent: null, move: null, seq: seq++ });

  let expanded = 0;
  while (open.size > 0) {
    const node = open.pop();
    if (node.g > (best.get(stateKey(node.tubes)) ?? Infinity)) continue;
    if (++expanded > maxNodes) return { moves: null, expanded, exhausted: false };

    for (const [from, to] of candidateMoves(node.tubes, cap)) {
      const next = node.tubes.slice();
      const src = next[from].slice();
      const dst = next[to].slice();
      const n = Math.min(topRun(src).count, cap - dst.length);
      for (let i = 0; i < n; i++) dst.push(src.pop());
      next[from] = src;
      next[to] = dst;

      const g = node.g + 1;
      const key = stateKey(next);
      if ((best.get(key) ?? Infinity) <= g) continue;
      best.set(key, g);

      const child = { tubes: next, g, f: 0, parent: node, move: [from, to], seq: seq++ };
      if (isSolved(next)) return { moves: pathTo(child), expanded };
      child.f = g + weight * heuristic(next);
      open.push(child);
    }
  }
  return { moves: null, expanded, exhausted: true };
}

function pathTo(node) {
  const path = [];
  for (let n = node; n.parent; n = n.parent) path.push(n.move);
  return path.reverse();
}
