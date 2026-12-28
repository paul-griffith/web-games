// Level sources: daily challenge and practice mode.

import { generatePuzzle } from './generator.js';

/** Local calendar date as YYYY-MM-DD. */
export function localDateString(d = new Date()) {
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function dailyLevel(dateString) {
  return generatePuzzle(`daily:${dateString}`);
}

export function practiceLevel(token) {
  return generatePuzzle(`practice:${token}`);
}
