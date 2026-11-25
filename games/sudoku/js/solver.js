// Fast 9x9 Sudoku solver and solution counter using bitmask constraint propagation + MRV.

const ALL_DIGITS = 0x1ff; // 9 bits: 1..9

function boxIndex(r, c) {
  return ((r / 3) | 0) * 3 + ((c / 3) | 0);
}

function initState(board) {
  const grid = Array.from(board);
  const rows = new Int32Array(9);
  const cols = new Int32Array(9);
  const boxes = new Int32Array(9);

  for (let i = 0; i < 81; i++) {
    const v = grid[i];
    if (v === 0) continue;
    if (v < 1 || v > 9) return null;
    const r = (i / 9) | 0;
    const c = i % 9;
    const b = boxIndex(r, c);
    const bit = 1 << (v - 1);
    if ((rows[r] & bit) || (cols[c] & bit) || (boxes[b] & bit)) return null;
    rows[r] |= bit;
    cols[c] |= bit;
    boxes[b] |= bit;
  }

  return { grid, rows, cols, boxes };
}

function popcount(x) {
  let n = 0;
  while (x) {
    x &= x - 1;
    n++;
  }
  return n;
}

function findBestCell(grid, rows, cols, boxes) {
  let bestIdx = -1;
  let bestMask = 0;
  let bestCount = 10;

  for (let i = 0; i < 81; i++) {
    if (grid[i] !== 0) continue;
    const r = (i / 9) | 0;
    const c = i % 9;
    const b = boxIndex(r, c);
    const used = rows[r] | cols[c] | boxes[b];
    const avail = ALL_DIGITS & ~used;
    if (avail === 0) return { idx: i, mask: 0 };
    const count = popcount(avail);
    if (count < bestCount) {
      bestCount = count;
      bestIdx = i;
      bestMask = avail;
      if (count === 1) break;
    }
  }

  return bestIdx === -1 ? null : { idx: bestIdx, mask: bestMask };
}

/** Solve a 9x9 board. Returns { solution: number[] | null }. */
export function solve(board) {
  const state = initState(board);
  if (!state) return { solution: null };
  const { grid, rows, cols, boxes } = state;

  function search() {
    const best = findBestCell(grid, rows, cols, boxes);
    if (best === null) return true;
    if (best.mask === 0) return false;

    const { idx } = best;
    const r = (idx / 9) | 0;
    const c = idx % 9;
    const b = boxIndex(r, c);
    let mask = best.mask;

    while (mask) {
      const bit = mask & -mask;
      mask ^= bit;
      const digit = Math.clz32(bit) ^ 31; // 0..8
      grid[idx] = digit + 1;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;

      if (search()) return true;

      grid[idx] = 0;
      rows[r] ^= bit;
      cols[c] ^= bit;
      boxes[b] ^= bit;
    }
    return false;
  }

  return { solution: search() ? grid : null };
}

/** Count solutions up to `limit` (default 2, to check uniqueness). */
export function countSolutions(board, limit = 2) {
  const state = initState(board);
  if (!state) return 0;
  const { grid, rows, cols, boxes } = state;
  let count = 0;

  function search() {
    if (count >= limit) return;
    const best = findBestCell(grid, rows, cols, boxes);
    if (best === null) {
      count++;
      return;
    }
    if (best.mask === 0) return;

    const { idx } = best;
    const r = (idx / 9) | 0;
    const c = idx % 9;
    const b = boxIndex(r, c);
    let mask = best.mask;

    while (mask && count < limit) {
      const bit = mask & -mask;
      mask ^= bit;
      const digit = Math.clz32(bit) ^ 31;
      grid[idx] = digit + 1;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;

      search();

      grid[idx] = 0;
      rows[r] ^= bit;
      cols[c] ^= bit;
      boxes[b] ^= bit;
    }
  }

  search();
  return count;
}
