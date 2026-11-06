// Seeded level generation. Same (seed, preset) => same level, as long as
// GENERATOR_VERSION is unchanged. Bump the version if the algorithm changes.

import { makeRng } from './rng.js';
import { solve } from './solver.js';

export const GENERATOR_VERSION = 1;

/**
 * preset: { colors: [min, max], empties, cap, maxAdjacent?, minParPerColor?, maxNodes? }
 * Returns { tubes, cap, par, colors, attempts }.
 */
export function generateLevel(seed, preset) {
  const rng = makeRng(`watersort:v${GENERATOR_VERSION}:${seed}`);
  const cap = preset.cap ?? 4;
  const colors = rng.int(preset.colors[0], preset.colors[1]);
  const maxAdjacent = preset.maxAdjacent ?? Math.floor(colors / 3);
  const minPar = Math.ceil((preset.minParPerColor ?? 0) * colors);

  for (let attempt = 1; attempt <= 500; attempt++) {
    const units = [];
    for (let c = 0; c < colors; c++) for (let i = 0; i < cap; i++) units.push(c);
    rng.shuffle(units);

    const tubes = [];
    for (let t = 0; t < colors; t++) tubes.push(units.slice(t * cap, (t + 1) * cap));
    if (!looksScrambled(tubes, maxAdjacent)) continue;
    for (let e = 0; e < preset.empties; e++) tubes.push([]);

    // Near-optimal search first (gives a good par); fall back to a greedier one.
    let { moves } = solve(tubes, cap, { maxNodes: 40000, weight: 1.2 });
    if (!moves) ({ moves } = solve(tubes, cap, { maxNodes: 40000, weight: 3 }));
    if (!moves || moves.length < minPar) continue;
    return { tubes, cap, par: moves.length, colors, attempts: attempt };
  }
  throw new Error(`Could not generate a level for seed "${seed}"`);
}

/** Reject tubes that are already (nearly) sorted. */
function looksScrambled(tubes, maxAdjacent) {
  let adjacent = 0;
  for (const t of tubes) {
    let same = 0;
    for (let i = 1; i < t.length; i++) if (t[i] === t[i - 1]) same++;
    if (same >= t.length - 2) return false; // 3 of 4 matching in one tube is too easy
    adjacent += same;
  }
  return adjacent <= maxAdjacent;
}
