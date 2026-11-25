import { test } from 'node:test';
import assert from 'node:assert/strict';

import { makeRng, hashString } from '../games/water-sort/js/rng.js';
import {
  Game, pourAmount, applyPour, isSolved, isTubeComplete, hasMixedTubes, canAutoSolve, topRun, cloneTubes,
} from '../games/water-sort/js/model.js';
import { solve } from '../games/water-sort/js/solver.js';
import { generateLevel } from '../games/water-sort/js/generator.js';
import {
  DIFFICULTIES, TUTORIAL, tutorialLevel, difficultyLevel, dailyLevel, localDateString,
} from '../games/water-sort/js/levels.js';

test('rng is deterministic and seed-sensitive', () => {
  const a = makeRng('seed');
  const b = makeRng('seed');
  const c = makeRng('other');
  const sa = Array.from({ length: 5 }, () => a.next());
  assert.deepEqual(sa, Array.from({ length: 5 }, () => b.next()));
  assert.notDeepEqual(sa, Array.from({ length: 5 }, () => c.next()));
  assert.equal(hashString('abc'), hashString('abc'));
  for (const x of sa) assert.ok(x >= 0 && x < 1);
});

test('topRun counts matching top units', () => {
  assert.deepEqual(topRun([]), { color: -1, count: 0 });
  assert.deepEqual(topRun([0, 1, 1]), { color: 1, count: 2 });
  assert.deepEqual(topRun([2, 2, 2, 2]), { color: 2, count: 4 });
});

test('pour rules: empty target, matching top, capacity, partial pours', () => {
  const tubes = [[0, 1, 1], [1, 1], [], [0, 0, 0, 2], [2]];
  assert.equal(pourAmount(tubes, 0, 2, 4), 2, 'whole run into empty');
  assert.equal(pourAmount(tubes, 0, 1, 4), 2, 'run onto matching color');
  assert.equal(pourAmount(tubes, 0, 4, 4), 0, 'mismatched color');
  assert.equal(pourAmount(tubes, 4, 3, 4), 0, 'target full');
  assert.equal(pourAmount(tubes, 2, 0, 4), 0, 'source empty');
  assert.equal(pourAmount(tubes, 0, 0, 4), 0, 'same tube');

  const partial = [[0, 1, 1, 1], [1, 1, 0, 1]];
  assert.equal(pourAmount(partial, 0, 1, 4), 0, 'full target');
  const partial2 = [[0, 1, 1, 1], [2, 2, 1]];
  assert.deepEqual(applyPour(partial2, 0, 1, 4), { color: 1, count: 1 });
  assert.deepEqual(partial2, [[0, 1, 1], [2, 2, 1, 1]]);
});

test('solved / complete / auto-solve detection', () => {
  assert.ok(isSolved([[0, 0, 0, 0], [], [1, 1, 1, 1]]));
  assert.ok(!isSolved([[0, 0, 1, 1], [1, 1, 0, 0]]));
  assert.ok(!isSolved([[0, 0], [0, 0]]), 'color split across tubes');
  assert.ok(isSolved([[0, 0, 0, 0]]));
  const t = [[0, 0, 0], [0], [1, 1]];
  assert.ok(!isTubeComplete(t, 0));
  assert.ok(isTubeComplete(t, 2));

  assert.ok(hasMixedTubes([[0, 1], [1, 0], []]));
  assert.ok(!hasMixedTubes([[0, 0], [0, 0], [1, 1, 1, 1], []]));
  assert.ok(!hasMixedTubes([[], []]));

  assert.ok(!canAutoSolve([[0, 1], [1, 0], []]), 'mixed tubes remain');
  assert.ok(canAutoSolve([[0, 0], [0, 0], [1, 1, 1, 1], []]), 'unmixed and unsolved');
  assert.ok(!canAutoSolve([[0, 0, 0, 0], [1, 1, 1, 1], []]), 'already solved');
  assert.ok(!canAutoSolve([[], []]), 'empty board is already solved');
});

test('Game: pour, undo, restart, add tube', () => {
  const g = new Game({ tubes: [[0, 1], [1, 0], []], cap: 4 });
  assert.equal(g.pour(0, 1), null, 'illegal pour rejected');
  assert.ok(g.pour(0, 2));
  assert.equal(g.moves, 1);
  assert.ok(g.pour(1, 0));
  assert.ok(g.undo());
  assert.deepEqual(g.tubes, [[0], [1, 0], [1]]);
  assert.equal(g.moves, 1);
  assert.ok(g.addTube());
  assert.ok(!g.addTube(), 'only once');
  assert.equal(g.tubes.length, 4);
  g.undo();
  assert.equal(g.tubes.length, 4, 'extra tube survives undo');
  g.restart();
  assert.deepEqual(g.tubes, [[0, 1], [1, 0], [], []]);
  assert.equal(g.moves, 0);

  const restored = new Game(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(restored.toJSON(), g.toJSON());
});

function replay(tubes, cap, moves) {
  const t = cloneTubes(tubes);
  for (const [f, to] of moves) assert.ok(applyPour(t, f, to, cap), `illegal move ${f}->${to}`);
  return t;
}

test('solver returns valid solutions and detects dead ends', () => {
  const tubes = [[0, 1, 2, 0], [1, 2, 0, 1], [2, 0, 1, 2], [], []];
  const { moves } = solve(tubes, 4);
  assert.ok(moves);
  assert.ok(isSolved(replay(tubes, 4, moves)));

  assert.deepEqual(solve([[0, 0, 0, 0], []], 4).moves, []);

  const stuck = solve([[0, 1, 0, 1], [1, 0, 1, 0]], 4);
  assert.equal(stuck.moves, null);
  assert.equal(stuck.exhausted, true);
});

test('tutorial levels are all solvable', () => {
  TUTORIAL.forEach((_, i) => {
    const lvl = tutorialLevel(i);
    assert.ok(lvl.par !== null, `tutorial ${i + 1} solvable`);
  });
});

test('generation is deterministic', () => {
  assert.deepEqual(difficultyLevel('medium', 7), difficultyLevel('medium', 7));
  assert.notDeepEqual(difficultyLevel('medium', 7).tubes, difficultyLevel('medium', 8).tubes);
  assert.deepEqual(dailyLevel('2026-11-05'), dailyLevel('2026-11-05'));
});

test('generated levels respect presets and are solvable', () => {
  for (const [name, preset] of Object.entries(DIFFICULTIES)) {
    for (let n = 1; n <= 25; n++) {
      const lvl = generateLevel(`test:${name}#${n}`, preset);
      const { tubes, cap, colors, par } = lvl;
      assert.ok(colors >= preset.colors[0] && colors <= preset.colors[1]);
      assert.equal(tubes.length, colors + preset.empties);
      assert.equal(tubes.filter((t) => t.length === 0).length, preset.empties);
      for (let c = 0; c < colors; c++) {
        assert.equal(tubes.flat().filter((u) => u === c).length, cap, `color ${c} count`);
      }
      assert.ok(!isSolved(tubes));
      const { moves } = solve(tubes, cap, { weight: 3 });
      assert.ok(moves, `${name}#${n} solvable`);
      assert.ok(par > 0);
    }
  }
});

test('localDateString formats YYYY-MM-DD', () => {
  assert.equal(localDateString(new Date(2026, 0, 9)), '2026-01-09');
});
