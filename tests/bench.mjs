// Quick generation benchmark: node tests/bench.mjs [count]
import { DIFFICULTIES, difficultyLevel, TUTORIAL } from '../games/water-sort/js/levels.js';
import { solve } from '../games/water-sort/js/solver.js';

const count = Number(process.argv[2] ?? 30);
for (const t of TUTORIAL) {
  const r = solve(t.tubes, 4, { maxNodes: 50000 });
  console.log('tutorial', JSON.stringify(t.tubes), r.moves?.length ?? 'UNSOLVED', r.expanded);
}
for (const d of Object.keys(DIFFICULTIES)) {
  const times = [];
  let attempts = 0, par = 0;
  for (let n = 1; n <= count; n++) {
    const t0 = performance.now();
    const lvl = difficultyLevel(d, n);
    times.push(performance.now() - t0);
    attempts += lvl.attempts;
    par += lvl.par;
  }
  times.sort((a, b) => a - b);
  console.log(
    d.padEnd(7),
    `median ${times[times.length >> 1].toFixed(0)}ms`,
    `max ${times[times.length - 1].toFixed(0)}ms`,
    `avg attempts ${(attempts / count).toFixed(1)}`,
    `avg par ${(par / count).toFixed(1)}`,
  );
}
