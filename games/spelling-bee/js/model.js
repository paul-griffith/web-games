// Spelling Bee game state, word validation, scoring, and rank progression.

import { scoreWord } from './generator.js';

export const RANKS = [
  { name: 'Beginner', pct: 0 },
  { name: 'Good Start', pct: 0.02 },
  { name: 'Moving Up', pct: 0.05 },
  { name: 'Good', pct: 0.08 },
  { name: 'Solid', pct: 0.15 },
  { name: 'Nice', pct: 0.25 },
  { name: 'Great', pct: 0.4 },
  { name: 'Amazing', pct: 0.5 },
  { name: 'Genius', pct: 0.7 },
  { name: 'Queen Bee', pct: 1.0 },
];

export function rankThresholds(maxScore) {
  return RANKS.map((r) => ({
    name: r.name,
    minScore: r.pct === 1 ? maxScore : Math.round(maxScore * r.pct),
  }));
}

export class Game {
  constructor({ center, outer, words, pangrams, maxScore, found = [] }) {
    this.center = center;
    this.outer = [...outer];
    this.words = [...words];
    this.pangrams = [...pangrams];
    this.maxScore = maxScore;

    this.allowedSet = new Set([center, ...outer]);
    this.wordSet = new Set(words);
    this.pangramSet = new Set(pangrams);
    this.thresholds = rankThresholds(maxScore);

    this.found = [];
    this.foundSet = new Set();
    this.score = 0;
    this.input = '';

    for (const w of found) {
      if (this.wordSet.has(w) && !this.foundSet.has(w)) {
        this.foundSet.add(w);
        this.found.push(w);
        this.score += scoreWord(w, this.pangramSet.has(w));
      }
    }
  }

  get rank() {
    let current = this.thresholds[0];
    for (const t of this.thresholds) {
      if (this.score >= t.minScore) current = t;
    }
    return current;
  }

  get geniusScore() {
    return this.thresholds.find((t) => t.name === 'Genius').minScore;
  }

  isGenius() {
    return this.score >= this.geniusScore;
  }

  isQueenBee() {
    return this.found.length === this.words.length;
  }

  addLetter(ch) {
    const lower = String(ch).toLowerCase();
    if (!/^[a-z]$/.test(lower)) return false;
    if (this.input.length >= 24) return false;
    this.input += lower;
    return true;
  }

  backspace() {
    if (!this.input.length) return false;
    this.input = this.input.slice(0, -1);
    return true;
  }

  clearInput() {
    this.input = '';
  }

  shuffleOuter() {
    for (let i = this.outer.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.outer[i], this.outer[j]] = [this.outer[j], this.outer[i]];
    }
  }

  submit() {
    const word = this.input;
    this.input = '';

    if (word.length < 4) {
      return { ok: false, reason: 'too-short', message: 'Too short' };
    }
    for (let i = 0; i < word.length; i++) {
      if (!this.allowedSet.has(word[i])) {
        return { ok: false, reason: 'bad-letters', message: 'Bad letters' };
      }
    }
    if (!word.includes(this.center)) {
      return { ok: false, reason: 'missing-center', message: 'Missing center letter' };
    }
    if (!this.wordSet.has(word)) {
      return { ok: false, reason: 'not-in-list', message: 'Not in word list' };
    }
    if (this.foundSet.has(word)) {
      return { ok: false, reason: 'already-found', message: 'Already found' };
    }

    const wasGenius = this.isGenius();
    const isPangram = this.pangramSet.has(word);
    const points = scoreWord(word, isPangram);

    this.foundSet.add(word);
    this.found.push(word);
    this.score += points;

    return {
      ok: true,
      word,
      points,
      pangram: isPangram,
      reachedGenius: !wasGenius && this.isGenius(),
      reachedQueenBee: this.isQueenBee(),
    };
  }

  toJSON() {
    return {
      center: this.center,
      outer: [...this.outer],
      words: [...this.words],
      pangrams: [...this.pangrams],
      maxScore: this.maxScore,
      found: [...this.found],
    };
  }
}
