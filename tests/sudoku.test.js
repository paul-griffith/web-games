import { test } from 'node:test';
import assert from 'node:assert/strict';

import { makeRng, hashString } from '../games/sudoku/js/rng.js';
import { solve, countSolutions } from '../games/sudoku/js/solver.js';
import { generatePuzzle } from '../games/sudoku/js/generator.js';
import { DIFFICULTIES, difficultyLevel, dailyLevel, randomLevel } from '../games/sudoku/js/levels.js';
import { Game, PEERS } from '../games/sudoku/js/model.js';

test('sudoku rng is deterministic and seed-sensitive', () => {
  const a = makeRng('sudoku-seed');
  const b = makeRng('sudoku-seed');
  const c = makeRng('other-seed');
  const sa = Array.from({ length: 5 }, () => a.next());
  assert.deepEqual(sa, Array.from({ length: 5 }, () => b.next()));
  assert.notDeepEqual(sa, Array.from({ length: 5 }, () => c.next()));
  assert.equal(hashString('abc'), hashString('abc'));
});

test('solver solves a known puzzle and counts unique solutions', () => {
  const puzzle = [
    5, 3, 0, 0, 7, 0, 0, 0, 0,
    6, 0, 0, 1, 9, 5, 0, 0, 0,
    0, 9, 8, 0, 0, 0, 0, 6, 0,
    8, 0, 0, 0, 6, 0, 0, 0, 3,
    4, 0, 0, 8, 0, 3, 0, 0, 1,
    7, 0, 0, 0, 2, 0, 0, 0, 6,
    0, 6, 0, 0, 0, 0, 2, 8, 0,
    0, 0, 0, 4, 1, 9, 0, 0, 5,
    0, 0, 0, 0, 8, 0, 0, 7, 9,
  ];
  assert.equal(countSolutions(puzzle, 2), 1);
  const { solution } = solve(puzzle);
  assert.ok(solution);
  assert.equal(solution[2], 4);
  assert.equal(solution[80], 9);

  // Removing a bunch of clues yields multiple solutions
  const ambiguous = [...puzzle];
  for (let i = 0; i < 40; i++) ambiguous[i] = 0;
  assert.equal(countSolutions(ambiguous, 2), 2);
});

test('generation is deterministic and produces unique-solution puzzles per difficulty', () => {
  assert.deepEqual(difficultyLevel('easy', 1), difficultyLevel('easy', 1));
  assert.notDeepEqual(difficultyLevel('easy', 1).puzzle, difficultyLevel('easy', 2).puzzle);
  assert.deepEqual(dailyLevel('2026-11-24'), dailyLevel('2026-11-24'));
  assert.notDeepEqual(randomLevel('medium', 'a').puzzle, randomLevel('medium', 'b').puzzle);

  for (const [key, preset] of Object.entries(DIFFICULTIES)) {
    const lvl = generatePuzzle(`test:${key}`, preset);
    assert.equal(lvl.puzzle.length, 81);
    assert.equal(lvl.solution.length, 81);
    const clueCount = lvl.puzzle.filter((v) => v !== 0).length;
    assert.ok(clueCount >= preset.clues[0] && clueCount <= preset.clues[1], `${key} clues ${clueCount} in range`);
    assert.equal(countSolutions(lvl.puzzle, 2), 1, `${key} has unique solution`);
  }
});

test('Game: sure guesses, possibilities, incorrect highlight, peer note cleanup, undo, restart, win', () => {
  const { puzzle, solution } = difficultyLevel('easy', 1);
  const g = new Game({ puzzle, solution });

  const givenIdx = puzzle.findIndex((v) => v !== 0);
  const emptyIdx = puzzle.findIndex((v) => v === 0);
  const correctDigit = solution[emptyIdx];
  const wrongDigit = (correctDigit % 9) + 1;

  // Cannot edit given cell
  assert.equal(g.inputDigit(givenIdx, 1), false);
  assert.equal(g.clearCell(givenIdx), false);

  // Possibilities mode
  g.setMode('notes');
  assert.equal(g.inputDigit(emptyIdx, wrongDigit), true);
  assert.equal(g.board[emptyIdx], 0);
  assert.ok(g.notes[emptyIdx] & (1 << (wrongDigit - 1)));
  assert.equal(g.isIncorrect(emptyIdx), false);

  // Toggle same possibility off
  assert.equal(g.inputDigit(emptyIdx, wrongDigit), true);
  assert.equal(g.notes[emptyIdx], 0);

  // Add note to a peer, then place sure guess on emptyIdx and verify peer note is cleared
  const peerEmpty = PEERS[emptyIdx].find((p) => puzzle[p] === 0);
  assert.ok(peerEmpty !== undefined);
  assert.equal(g.inputDigit(peerEmpty, correctDigit), true);
  assert.ok(g.notes[peerEmpty] & (1 << (correctDigit - 1)));

  // Switch to Sure Guess mode
  g.setMode('guess');
  assert.equal(g.inputDigit(emptyIdx, wrongDigit), true);
  assert.equal(g.isIncorrect(emptyIdx), true);

  // Cannot add possibilities while cell has a sure guess
  g.setMode('notes');
  assert.equal(g.inputDigit(emptyIdx, 1), false);

  // Place correct digit and verify peer note cleared
  g.setMode('guess');
  assert.equal(g.inputDigit(emptyIdx, correctDigit), true);
  assert.equal(g.isIncorrect(emptyIdx), false);
  assert.equal(g.notes[peerEmpty] & (1 << (correctDigit - 1)), 0);

  // Undo restores previous state and peer note
  assert.equal(g.undo(), true);
  assert.equal(g.board[emptyIdx], wrongDigit);
  assert.ok(g.notes[peerEmpty] & (1 << (correctDigit - 1)));

  // JSON round-trip
  const restored = new Game(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(restored.toJSON(), g.toJSON());

  // Restart resets board, notes, history, moves
  g.restart();
  assert.deepEqual(g.board, puzzle);
  assert.equal(g.moves, 0);
  assert.equal(g.history.length, 0);

  // Solve via hints -> isSolved()
  while (!g.isSolved()) {
    assert.ok(g.hint());
  }
  assert.equal(g.isSolved(), true);
});
