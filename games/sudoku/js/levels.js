// Level sources: seeded difficulty tracks (Easy / Medium / Hard), random, and daily challenge.

import { generatePuzzle } from './generator.js';

export const DIFFICULTIES = {
  easy: { label: 'Easy', clues: [40, 45] },
  medium: { label: 'Medium', clues: [32, 36] },
  hard: { label: 'Hard', clues: [24, 29] },
};

export const DAILY_PRESET = DIFFICULTIES.hard;

export function difficultyLevel(difficulty, n) {
  return generatePuzzle(`${difficulty}#${n}`, DIFFICULTIES[difficulty]);
}

export function randomLevel(difficulty, token) {
  return generatePuzzle(`${difficulty}:random:${token}`, DIFFICULTIES[difficulty]);
}

/** Local calendar date as YYYY-MM-DD. */
export function localDateString(d = new Date()) {
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function dailyLevel(dateString) {
  return generatePuzzle(`daily:${dateString}`, DAILY_PRESET);
}
