// The word list for WORD TOWER: words.txt (one word per line, # lines skipped)
// is fetched once at boot — the game is static files, so the fetch is same-origin
// and offline-safe. Validation is a Set lookup; the hint finder scans the words
// that start with the required letter for the best one the rack can spell.
import { LETTER_VALUES, MIN_WORD_LEN } from './config.js';

let WORDS = null;
let BY_FIRST = null;

/**
 * Letters whose word family is too small to chain from: only a handful of
 * words start with them, so a word ending in one would dead-end the tower.
 * Computed from the loaded list (fewer than 30 words starting with it).
 * A word ending in a wild letter ends the chain instead: the next word may
 * start with any letter, and the LINK tile is a blank for it.
 */
let WILD_LETTERS = new Set();
export function isWildLetter(ch) {
  return WILD_LETTERS.has(ch);
}

/** Load words.txt; returns the Set. Safe to call twice. */
export async function loadWords() {
  if (WORDS) return WORDS;
  const text = await fetch('words.txt').then((r) => r.text());
  const list = [];
  for (const line of text.split('\n')) {
    const w = line.trim().toLowerCase();
    if (!w || w.startsWith('#')) continue;
    list.push(w);
  }
  WORDS = new Set(list);
  BY_FIRST = new Map();
  for (const w of list) {
    const first = w[0];
    if (!BY_FIRST.has(first)) BY_FIRST.set(first, []);
    BY_FIRST.get(first).push(w);
  }
  WILD_LETTERS = new Set();
  for (const [letter, words] of BY_FIRST) {
    if (words.length < 30) WILD_LETTERS.add(letter);
  }
  return WORDS;
}

/** True once loadWords() has finished. */
export function wordsReady() {
  return WORDS !== null;
}

/** True when the word is in the list and long enough to play. */
export function isWord(word) {
  return word.length >= MIN_WORD_LEN && WORDS !== null && WORDS.has(word);
}

/** Letter counts of a string, as a Map. */
function countsOf(letters) {
  const counts = new Map();
  for (const ch of letters) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  return counts;
}

/** True when every letter of `word` is covered by the rack tiles (multiset). */
export function canForm(word, rackTiles) {
  const have = countsOf(rackTiles);
  for (const ch of word) {
    const left = have.get(ch) ?? 0;
    if (left <= 0) return false;
    have.set(ch, left - 1);
  }
  return true;
}

/**
 * Points a word is worth before the combo multiplier. The first letter is the
 * free LINK tile, so it scores nothing: only the letters after it count,
 * plus a length bonus past the minimum.
 */
export function basePoints(word) {
  let sum = 0;
  for (const ch of word.slice(1)) sum += LETTER_VALUES[ch.toUpperCase()] ?? 1;
  if (word.length > MIN_WORD_LEN) sum += (word.length - MIN_WORD_LEN) * 10;
  return sum;
}

/**
 * The best word the rack can spell that starts with `firstLetter`, or null.
 * The first letter comes from the free LINK tile, so only the rest of the word
 * has to fit the rack. Best means most base points; ties go to the longer
 * word, then the first found. Used by the hint button and by the screenshot
 * autopilot.
 */
export function findWord(rackTiles, firstLetter) {
  if (!BY_FIRST) return null;
  const candidates = BY_FIRST.get(firstLetter) ?? [];
  let best = null;
  let bestPoints = -1;
  for (const w of candidates) {
    if (!canForm(w.slice(1), rackTiles)) continue;
    const points = basePoints(w);
    if (points > bestPoints || (points === bestPoints && w.length > (best ?? '').length)) {
      best = w;
      bestPoints = points;
    }
  }
  return best;
}

/**
 * The best word the rack can spell when the LINK tile is wild — any letter
 * may start it, and the first letter is free, so only the tail has to fit
 * the rack. Used by the hint button and the autopilot after a wild letter.
 */
export function findAnyWord(rackTiles) {
  if (!BY_FIRST) return null;
  let best = null;
  let bestPoints = -1;
  for (const w of WORDS) {
    if (!canForm(w.slice(1), rackTiles)) continue;
    const points = basePoints(w);
    if (points > bestPoints || (points === bestPoints && w.length > (best ?? '').length)) {
      best = w;
      bestPoints = points;
    }
  }
  return best;
}

/** Clean, common base words for the tower's first brick (never an abbreviation). */
const BASE_WORDS = [
  'word', 'play', 'game', 'time', 'book', 'hand', 'land', 'fire', 'wind',
  'star', 'moon', 'fish', 'bird', 'tree', 'rock', 'road', 'door', 'ball',
  'cake', 'rain', 'snow', 'king', 'song', 'love', 'hope', 'mind', 'work',
  'life', 'home', 'town', 'city', 'path', 'lake', 'gold', 'iron', 'wood',
  'sand', 'wave', 'luck', 'fast', 'slow', 'dark', 'deer', 'bear', 'lion',
  'wolf', 'frog', 'duck', 'goat', 'ship', 'boat', 'tent', 'bell', 'drum',
];

/** A random base word of the given length, for the tower's first brick. */
export function randomBaseWord(random, length) {
  if (length === 4) return random.pick(BASE_WORDS);
  const pool = [];
  for (const w of WORDS ?? []) if (w.length === length) pool.push(w);
  if (pool.length === 0) return 'word';
  return random.pick(pool);
}

/** How many words the list holds (for the how-to panel). */
export function wordCount() {
  return WORDS === null ? 0 : WORDS.size;
}
