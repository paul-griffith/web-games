// Deterministic Spelling Bee puzzle generator.

import { makeRng } from './rng.js';
import { getWordEntries, getPangramMasks } from './wordlist.js';

export const GENERATOR_VERSION = 1;
export const MIN_WORDS = 20;
export const MAX_WORDS = 120;

export function scoreWord(word, isPangram = new Set(word).size === 7) {
  if (word.length < 4) return 0;
  const base = word.length === 4 ? 1 : word.length;
  return base + (isPangram ? 7 : 0);
}

function lettersFromMask(mask) {
  const letters = [];
  for (let i = 0; i < 26; i++) {
    if (mask & (1 << i)) letters.push(String.fromCharCode(97 + i));
  }
  return letters;
}

/**
 * Generate a 7-letter Spelling Bee puzzle from a seed string.
 * Guarantees at least 1 pangram and between MIN_WORDS and MAX_WORDS valid words.
 */
export function generatePuzzle(seedString) {
  const rng = makeRng(`${seedString}:v${GENERATOR_VERSION}`);
  const pangramMasks = getPangramMasks();
  const entries = getWordEntries();

  for (let attempt = 0; attempt < 500; attempt++) {
    const hiveMask = pangramMasks[rng.int(0, pangramMasks.length - 1)];

    // Collect all words formable from the 7 letters of this hive (regardless of center).
    const hiveWords = [];
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if ((e.mask & hiveMask) === e.mask) {
        hiveWords.push(e);
      }
    }

    if (hiveWords.length < MIN_WORDS) continue;

    const letters = rng.shuffle(lettersFromMask(hiveMask));
    for (const center of letters) {
      const centerBit = 1 << (center.charCodeAt(0) - 97);
      const valid = [];
      const pangrams = [];
      let maxScore = 0;

      for (let i = 0; i < hiveWords.length; i++) {
        const e = hiveWords[i];
        if ((e.mask & centerBit) !== 0) {
          valid.push(e.word);
          const isPangram = e.unique === 7;
          if (isPangram) pangrams.push(e.word);
          maxScore += scoreWord(e.word, isPangram);
        }
      }

      if (valid.length >= MIN_WORDS && valid.length <= MAX_WORDS && pangrams.length >= 1) {
        const outer = letters.filter((ch) => ch !== center);
        return {
          center,
          outer,
          words: valid,
          pangrams,
          maxScore,
        };
      }
    }
  }

  throw new Error(`Failed to generate Spelling Bee puzzle for seed "${seedString}"`);
}
