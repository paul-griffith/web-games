// Seeded Sudoku puzzle generator. Guarantees a unique solution.

import { makeRng } from './rng.js';
import { countSolutions } from './solver.js';

export const GENERATOR_VERSION = 1;

const ALL_DIGITS = 0x1ff;

function boxIndex(r, c) {
  return ((r / 3) | 0) * 3 + ((c / 3) | 0);
}

function generateFullBoard(rng) {
  const grid = new Array(81).fill(0);
  const rows = new Int32Array(9);
  const cols = new Int32Array(9);
  const boxes = new Int32Array(9);

  function fill(pos) {
    if (pos === 81) return true;
    const r = (pos / 9) | 0;
    const c = pos % 9;
    const b = boxIndex(r, c);
    const avail = ALL_DIGITS & ~(rows[r] | cols[c] | boxes[b]);
    if (avail === 0) return false;

    const digits = [];
    for (let d = 0; d < 9; d++) {
      if (avail & (1 << d)) digits.push(d + 1);
    }
    rng.shuffle(digits);

    for (const digit of digits) {
      const bit = 1 << (digit - 1);
      grid[pos] = digit;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;

      if (fill(pos + 1)) return true;

      grid[pos] = 0;
      rows[r] ^= bit;
      cols[c] ^= bit;
      boxes[b] ^= bit;
    }
    return false;
  }

  fill(0);
  return grid;
}

/** Generate a deterministic Sudoku puzzle with a unique solution. */
export function generatePuzzle(seedString, preset) {
  const rng = makeRng(`${seedString}:v${GENERATOR_VERSION}`);
  const solution = generateFullBoard(rng);
  const puzzle = [...solution];
  const targetClues = rng.int(preset.clues[0], preset.clues[1]);

  const indices = Array.from({ length: 81 }, (_, i) => i);
  rng.shuffle(indices);

  let clues = 81;
  for (const idx of indices) {
    if (clues <= targetClues) break;
    const saved = puzzle[idx];
    puzzle[idx] = 0;
    if (countSolutions(puzzle, 2) === 1) {
      clues--;
    } else {
      puzzle[idx] = saved;
    }
  }

  return { puzzle, solution, clues };
}
