import { test } from 'node:test';
import assert from 'node:assert/strict';

import { makeRng, hashString } from '../games/spelling-bee/js/rng.js';
import { getWordEntries, getPangramMasks, letterMask, popcount } from '../games/spelling-bee/js/wordlist.js';
import { generatePuzzle, MIN_WORDS, MAX_WORDS, scoreWord } from '../games/spelling-bee/js/generator.js';
import { dailyLevel, practiceLevel } from '../games/spelling-bee/js/levels.js';
import { Game } from '../games/spelling-bee/js/model.js';

test('spelling-bee rng is deterministic and seed-sensitive', () => {
  const a = makeRng('bee-seed');
  const b = makeRng('bee-seed');
  const c = makeRng('other-seed');
  const sa = Array.from({ length: 5 }, () => a.next());
  assert.deepEqual(sa, Array.from({ length: 5 }, () => b.next()));
  assert.notDeepEqual(sa, Array.from({ length: 5 }, () => c.next()));
  assert.equal(hashString('bee'), hashString('bee'));
});

test('vendored wordlist obeys Spelling Bee constraints', () => {
  const entries = getWordEntries();
  assert.ok(entries.length > 10000);
  for (const e of entries) {
    assert.match(e.word, /^[a-z]{4,}$/);
    assert.ok(!e.word.includes('s'), `word ${e.word} should not contain s`);
    assert.ok(e.unique <= 7, `word ${e.word} has > 7 unique letters`);
    assert.equal(e.mask, letterMask(e.word));
    assert.equal(e.unique, popcount(e.mask));
  }
  assert.ok(getPangramMasks().length > 100);
});

test('puzzle generation is deterministic and meets word count & pangram criteria', () => {
  const d1 = dailyLevel('2026-12-27');
  const d2 = dailyLevel('2026-12-27');
  const d3 = dailyLevel('2026-12-28');
  assert.deepEqual(d1, d2);
  assert.notDeepEqual(d1.words, d3.words);

  const p1 = practiceLevel('alpha');
  const p2 = practiceLevel('beta');
  assert.notDeepEqual(p1.words, p2.words);

  for (const lvl of [d1, d3, p1, p2, generatePuzzle('test-seed-1')]) {
    const allLetters = [lvl.center, ...lvl.outer];
    assert.equal(allLetters.length, 7);
    assert.equal(new Set(allLetters).size, 7);
    assert.ok(!allLetters.includes('s'));
    assert.ok(lvl.words.length >= MIN_WORDS && lvl.words.length <= MAX_WORDS, `word count ${lvl.words.length}`);
    assert.ok(lvl.pangrams.length >= 1, 'at least 1 pangram');
    for (const w of lvl.words) {
      assert.ok(w.includes(lvl.center));
      assert.ok(w.length >= 4);
    }
  }
});

test('Game model validates words, scores pangrams, shuffles, and serializes', () => {
  const lvl = dailyLevel('2026-12-27');
  const g = new Game(lvl);

  // Too short
  for (const ch of lvl.center.repeat(3)) g.addLetter(ch);
  assert.equal(g.submit().reason, 'too-short');

  // Bad letter ('s' is never in any puzzle)
  for (const ch of `s${lvl.center}aa`) g.addLetter(ch);
  assert.equal(g.submit().reason, 'bad-letters');

  // Missing center letter
  for (const ch of lvl.outer.slice(0, 4)) g.addLetter(ch);
  assert.equal(g.submit().reason, 'missing-center');

  // Valid word
  const target = lvl.words[0];
  for (const ch of target) g.addLetter(ch);
  const res1 = g.submit();
  assert.equal(res1.ok, true);
  assert.equal(res1.word, target);
  assert.equal(res1.points, scoreWord(target, lvl.pangrams.includes(target)));

  // Duplicate word
  for (const ch of target) g.addLetter(ch);
  assert.equal(g.submit().reason, 'already-found');

  // Pangram bonus
  const pangram = lvl.pangrams.find((w) => w !== target);
  if (pangram) {
    for (const ch of pangram) g.addLetter(ch);
    const resP = g.submit();
    assert.equal(resP.ok, true);
    assert.equal(resP.pangram, true);
    assert.equal(resP.points, pangram.length + 7);
  }

  // Shuffle outer keeps exact same set of 6 letters
  const before = [...g.outer].sort();
  g.shuffleOuter();
  assert.deepEqual([...g.outer].sort(), before);

  // Serialization round-trip
  const restored = new Game(g.toJSON());
  assert.deepEqual(restored.found, g.found);
  assert.equal(restored.score, g.score);
});
