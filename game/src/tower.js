// WORD TOWER's rules and state: the tower of word bricks, the rack, the score,
// the combo, the clock and every verdict on a word. No drawing here — render.js
// paints this state; main.js drives it; shots.js plays it forward.
import {
  BASE_LEN, COMBO_CAP, COMBO_STEP, FLOOR_BONUS, FLOOR_EVERY, HINT_COST,
  LENGTH_BONUS, LETTER_VALUES, MAX_ROUND_SECONDS, MIN_WORD_LEN, RACK_SIZE,
  ROUND_SECONDS, SWAP_COST, TIME_BONUS,
} from './config.js';
import { createRack, freeLetters, freeTile, refill, releaseTile, spendUsed, swapAll, takeTile } from './rack.js';
import { basePoints, findAnyWord, findWord, isWildLetter, isWord, randomBaseWord } from './words.js';

/** The three screens the game moves between. */
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Feedback kinds: good (green), bad (red), info (gold). */
export const FEED_GOOD = 'good';
export const FEED_BAD = 'bad';
export const FEED_INFO = 'info';

/** How long a feedback line stays up, in seconds. */
const FEED_SECONDS = 2.2;
/** How long a floating "+86" rises, in seconds. */
const FLOAT_SECONDS = 1.4;

/** A fresh game: title screen, an untouched tower, a full rack. */
export function createGame(random) {
  const game = {
    random,
    rack: createRack(random),
    bricks: [],
    baseWord: '',
    score: 0,
    best: 0,
    combo: 0,
    maxCombo: 0,
    wordsPlaced: 0,
    bestWord: '',
    bestPoints: 0,
    longestWord: '',
    timeLeft: ROUND_SECONDS,
    time: 0,
    roundStart: 0,
    screen: SCREEN_TITLE,
    typed: [],
    linkUsed: false,
    hint: null,
    feedback: { text: 'Type a word, press Enter to lay its brick.', kind: FEED_INFO, until: 0 },
    floats: [],
    shakeUntil: 0,
    floor: 0,
    overAt: 0,
  };
  resetTower(game);
  return game;
}

/** Lay the base brick and refill the rack for a new round. */
export function resetTower(game) {
  game.baseWord = randomBaseWord(game.random, BASE_LEN);
  game.bricks = [game.baseWord];
  game.score = 0;
  game.combo = 0;
  game.maxCombo = 0;
  game.wordsPlaced = 0;
  game.bestWord = '';
  game.bestPoints = 0;
  game.longestWord = game.baseWord;
  game.timeLeft = ROUND_SECONDS;
  game.typed = [];
  game.linkUsed = false;
  game.hint = null;
  game.floats = [];
  game.floor = 0;
  game.overAt = 0;
  game.rack = createRack(game.random);
  refill(game.rack);
  const need = requiredLetter(game);
  say(game, need === null
    ? `The tower starts with ${game.baseWord.toUpperCase()}. The chain is open — start with any letter!`
    : `The tower starts with ${game.baseWord.toUpperCase()}. Your word must start with ${need}.`, FEED_INFO);
}

/**
 * The letter the next word must start with: the top brick's last letter —
 * or null when that letter is wild (X, Q, Z, Y: too few words start with
 * them to chain from). Null means the chain is open: any letter starts the
 * next word, and the LINK tile is a blank for it.
 */
export function requiredLetter(game) {
  const top = game.bricks[game.bricks.length - 1];
  const last = top[top.length - 1];
  return isWildLetter(last) ? null : last;
}

/** The word the player has typed so far, lowercase. */
export function typedWord(game) {
  return game.typed.map((t) => t.letter).join('').toLowerCase();
}

/** The current multiplier from the combo streak. */
export function comboMult(game) {
  return Math.min(1 + game.combo * COMBO_STEP, COMBO_CAP);
}

/** Start a round from the title or the end screen. */
export function startRound(game) {
  resetTower(game);
  game.roundStart = game.time;
  game.screen = SCREEN_PLAY;
}

/** One feedback line, shown until game.time passes. */
function say(game, text, kind) {
  game.feedback = { text, kind, until: game.time + FEED_SECONDS };
}

/** A floating score text that rises above the tower. */
function float(game, text, kind) {
  game.floats.push({ text, kind, born: game.time });
  if (game.floats.length > 6) game.floats.shift();
}

/**
 * Type one letter. The word's first letter is free: the gold LINK tile holds
 * the required letter and covers it once per word (rackIndex -1), so the
 * player is never stuck waiting to draw one specific tile. When the chain is
 * open (wild letter), the LINK tile is a blank — any first letter is free.
 * Every other letter reserves a matching free rack tile, or refuses.
 */
export function typeLetter(game, letter) {
  const ch = letter.toLowerCase();
  if (!/^[a-z]$/.test(ch)) return false;
  const need = requiredLetter(game);
  if (game.typed.length === 0 && !game.linkUsed && (need === null || ch === need)) {
    game.linkUsed = true;
    game.typed.push({ letter: ch, rackIndex: -1 });
    game.hint = null;
    return true;
  }
  const index = takeTile(game.rack, ch.toUpperCase());
  if (index < 0) {
    say(game, `No ${ch.toUpperCase()} tile on your rack.`, FEED_BAD);
    game.shakeUntil = game.time + 0.25;
    return false;
  }
  game.typed.push({ letter: ch, rackIndex: index });
  game.hint = null;
  return true;
}

/** Take the last typed letter back onto the rack (or free the LINK tile). */
export function backspace(game) {
  const last = game.typed.pop();
  if (!last) return;
  if (last.rackIndex === -1) game.linkUsed = false;
  else releaseTile(game.rack, last.rackIndex);
  game.hint = null;
}

/** Put every typed letter back onto the rack. */
export function clearTyped(game) {
  while (game.typed.length > 0) backspace(game);
}

/**
 * Lay the typed word as the tower's next brick. Returns 'ok' or a reason code:
 * 'short' (under the minimum), 'letter' (wrong first letter), 'word' (not a
 * word), 'tiles' (rack cannot spell it — should not happen, typed letters
 * come from the rack). A success grows the tower, scores, adds time and
 * builds the combo; a failure shakes the tower and breaks the combo.
 */
export function placeWord(game) {
  const word = typedWord(game);
  const need = requiredLetter(game);
  if (word.length < MIN_WORD_LEN) {
    say(game, `Too short — words need at least ${MIN_WORD_LEN} letters.`, FEED_BAD);
    game.shakeUntil = game.time + 0.3;
    game.combo = 0;
    return 'short';
  }
  if (word[0] !== need && need !== null) {
    say(game, `It must start with ${need.toUpperCase()} — the top brick ends in ${need.toUpperCase()}.`, FEED_BAD);
    game.shakeUntil = game.time + 0.3;
    game.combo = 0;
    return 'letter';
  }
  if (!isWord(word)) {
    say(game, `${word.toUpperCase()} is not in the word list.`, FEED_BAD);
    game.shakeUntil = game.time + 0.3;
    game.combo = 0;
    return 'word';
  }
  const points = Math.round(basePoints(word) * comboMult(game));
  game.bricks.push(word);
  game.wordsPlaced += 1;
  game.combo += 1;
  game.maxCombo = Math.max(game.maxCombo, game.combo);
  game.score += points;
  if (points > game.bestPoints) {
    game.bestPoints = points;
    game.bestWord = word;
  }
  if (word.length > game.longestWord.length) game.longestWord = word;
  spendUsed(game.rack);
  game.typed = [];
  game.linkUsed = false;
  game.timeLeft = Math.min(ROUND_SECONDS, game.timeLeft + TIME_BONUS);
  float(game, `+${points}`, FEED_GOOD);
  let text = `${word.toUpperCase()} lays a brick! +${points} points.`;
  if (game.combo >= 2) text += ` Combo x${comboMult(game).toFixed(2).replace(/\.?0+$/, '')}.`;
  if (game.wordsPlaced % FLOOR_EVERY === 0) {
    game.score += FLOOR_BONUS;
    game.floor += 1;
    text += ` Floor ${game.floor} up! +${FLOOR_BONUS}.`;
  }
  say(game, text, FEED_GOOD);
  return 'ok';
}

/** Swap the whole rack for fresh tiles; costs SWAP_COST points. */
export function swap(game) {
  if (game.screen !== SCREEN_PLAY) return false;
  clearTyped(game);
  const count = swapAll(game.rack, game.random);
  game.score = Math.max(0, game.score - SWAP_COST);
  game.combo = 0;
  say(game, `Swapped ${count} tiles for a fresh rack. -${SWAP_COST} points.`, FEED_INFO);
  return true;
}

/** Show the best word the rack can spell for a few seconds; costs HINT_COST. */
export function hint(game) {
  if (game.screen !== SCREEN_PLAY) return false;
  const need = requiredLetter(game);
  const word = need === null
    ? findAnyWord(freeLetters(game.rack))
    : findWord(freeLetters(game.rack), need);
  if (word === null) {
    say(game, 'No word fits this rack — swap your tiles (S).', FEED_BAD);
    return false;
  }
  game.score = Math.max(0, game.score - HINT_COST);
  game.hint = { word, until: game.time + 3 };
  say(game, `Hint: ${word.toUpperCase()} fits! -${HINT_COST} points.`, FEED_INFO);
  return true;
}

/** Advance the clock by dt seconds; the round ends when it runs out, or when
 * the hard cap on a round is reached — a fast player earning +3s a brick
 * could otherwise stretch the clock forever. */
export function tick(game, dt) {
  game.time += dt;
  if (game.screen !== SCREEN_PLAY) return;
  game.timeLeft -= dt;
  if (game.timeLeft <= 0 || game.time - game.roundStart >= MAX_ROUND_SECONDS) {
    game.timeLeft = 0;
    game.screen = SCREEN_OVER;
    game.overAt = game.time;
    game.best = Math.max(game.best, game.score);
    clearTyped(game);
  }
}

/** Points per letter, for the how-to panel. */
export function letterValue(letter) {
  return LETTER_VALUES[letter.toUpperCase()] ?? 1;
}

/** RACK_SIZE letters, for the how-to panel. */
export function rackSize() {
  return RACK_SIZE;
}
