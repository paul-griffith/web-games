// Pure game rules. A tube is an array of color ids, index 0 = bottom.

export const cloneTubes = (tubes) => tubes.map((t) => t.slice());

/** The contiguous run of same-colored units at the top of a tube. */
export function topRun(tube) {
  if (tube.length === 0) return { color: -1, count: 0 };
  const color = tube[tube.length - 1];
  let count = 1;
  while (count < tube.length && tube[tube.length - 1 - count] === color) count++;
  return { color, count };
}

/** How many units would move from `from` to `to` (0 if the pour is illegal). */
export function pourAmount(tubes, from, to, cap) {
  if (from === to) return 0;
  const src = tubes[from];
  const dst = tubes[to];
  if (!src || !dst || src.length === 0) return 0;
  const space = cap - dst.length;
  if (space <= 0) return 0;
  const { color, count } = topRun(src);
  if (dst.length > 0 && dst[dst.length - 1] !== color) return 0;
  return Math.min(count, space);
}

/** Apply a pour in place. Returns { color, count } or null if illegal. */
export function applyPour(tubes, from, to, cap) {
  const n = pourAmount(tubes, from, to, cap);
  if (n === 0) return null;
  const color = tubes[from][tubes[from].length - 1];
  for (let i = 0; i < n; i++) tubes[to].push(tubes[from].pop());
  return { color, count: n };
}

/** True when the tube holds a single color and every unit of that color. */
export function isTubeComplete(tubes, index) {
  const t = tubes[index];
  if (t.length === 0) return false;
  const c = t[0];
  if (!t.every((u) => u === c)) return false;
  for (let i = 0; i < tubes.length; i++) {
    if (i !== index && tubes[i].includes(c)) return false;
  }
  return true;
}

/** Solved: each non-empty tube is a single color, and no color is split across tubes. */
export function isSolved(tubes) {
  const seen = new Set();
  for (const t of tubes) {
    if (t.length === 0) continue;
    const c = t[0];
    for (const u of t) if (u !== c) return false;
    if (seen.has(c)) return false;
    seen.add(c);
  }
  return true;
}

/** True when any non-empty tube contains more than one color. */
export function hasMixedTubes(tubes) {
  return tubes.some((t) => t.length > 1 && t.some((u) => u !== t[0]));
}

/** True when the board is not yet solved and no mixed tubes remain. */
export function canAutoSolve(tubes) {
  return !isSolved(tubes) && !hasMixedTubes(tubes);
}

/** Stateful wrapper: current tubes, undo history, move count, extra-tube usage. */
export class Game {
  constructor({ tubes, cap = 4, initial = null, history = [], moves = 0, extraUsed = false }) {
    this.cap = cap;
    this.tubes = cloneTubes(tubes);
    this.initial = cloneTubes(initial ?? tubes);
    this.history = history.map(cloneTubes);
    this.moves = moves;
    this.extraUsed = extraUsed;
  }

  canPour(from, to) {
    return pourAmount(this.tubes, from, to, this.cap) > 0;
  }

  /** Returns { color, count } on success, else null. */
  pour(from, to) {
    if (!this.canPour(from, to)) return null;
    this.history.push(cloneTubes(this.tubes));
    this.moves++;
    return applyPour(this.tubes, from, to, this.cap);
  }

  canUndo() {
    return this.history.length > 0;
  }

  undo() {
    if (!this.canUndo()) return false;
    this.tubes = this.history.pop();
    this.moves--;
    return true;
  }

  restart() {
    this.tubes = cloneTubes(this.initial);
    this.history = [];
    this.moves = 0;
  }

  /** Adds one empty tube (once per level). It persists through undo/restart. */
  addTube() {
    if (this.extraUsed) return false;
    this.extraUsed = true;
    this.tubes.push([]);
    this.initial.push([]);
    for (const h of this.history) h.push([]);
    return true;
  }

  isSolved() {
    return isSolved(this.tubes);
  }

  toJSON() {
    return {
      cap: this.cap,
      tubes: this.tubes,
      initial: this.initial,
      history: this.history,
      moves: this.moves,
      extraUsed: this.extraUsed,
    };
  }
}
