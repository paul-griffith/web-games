// Level sources: hand-made tutorial, seeded difficulty sequences, daily challenge.

import { generateLevel } from './generator.js';
import { solve } from './solver.js';

export const DIFFICULTIES = {
  easy: { label: 'Easy', colors: [3, 5], empties: 2 },
  medium: { label: 'Medium', colors: [6, 8], empties: 2 },
  hard: { label: 'Hard', colors: [9, 11], empties: 2 },
  expert: { label: 'Expert', colors: [12, 14], empties: 2, maxAdjacent: 0, minParPerColor: 2 },
};

export const DAILY_PRESET = DIFFICULTIES.hard;

// Colors: a=0 b=1 c=2 ... (bottom → top within each tube)
const T = (...tubes) => tubes.map((s) => [...s].map((ch) => ch.charCodeAt(0) - 97));

export const TUTORIAL = [
  {
    tip: 'Tap a tube to pick it up, then tap another tube to pour.',
    tubes: T('aaa', 'a'),
  },
  {
    tip: 'You can only pour onto the same color, or into an empty tube.',
    tubes: T('ab', 'ba', ''),
  },
  {
    tip: 'Matching layers on top pour together — as many as will fit.',
    tubes: T('aabb', 'bbaa', ''),
  },
  {
    tip: 'Stuck? Undo (Z) as often as you like, or ask for a hint (H).',
    tubes: T('abca', 'bcab', 'cabc', '', ''),
  },
  {
    tip: 'Only one spare tube here. If you get stuck, “+ Tube” adds one (once per level).',
    tubes: T('abac', 'cabb', 'bcca', ''),
  },
];

export function tutorialLevel(index) {
  const t = TUTORIAL[index];
  const { moves } = solve(t.tubes, 4, { maxNodes: 50000 });
  return { tubes: t.tubes, cap: 4, par: moves ? moves.length : null, tip: t.tip };
}

export function difficultyLevel(difficulty, n) {
  return generateLevel(`${difficulty}#${n}`, DIFFICULTIES[difficulty]);
}

export function randomLevel(difficulty, token) {
  return generateLevel(`${difficulty}:random:${token}`, DIFFICULTIES[difficulty]);
}

/** Local calendar date as YYYY-MM-DD. */
export function localDateString(d = new Date()) {
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function dailyLevel(dateString) {
  return generateLevel(`daily:${dateString}`, DAILY_PRESET);
}
