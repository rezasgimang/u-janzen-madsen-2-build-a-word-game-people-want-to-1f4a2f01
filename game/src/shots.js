// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh game with a seeded autopilot: it looks for the
// best word the rack can spell for the required letter, lays it, and keeps
// going — swapping when no word fits — so every frame is what a real game
// looks like and the same seed always gives the same frame.
// - start: the title screen, untouched.
// - play: a mid-round tower (about ten bricks), the clock near half, a word
//   half-typed and fresh "+points" feedback in the air.
// - end: a tall tower at time's up, with the end screen and its stats.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, backspace, placeWord, requiredLetter, startRound, swap, tick, typeLetter } from './tower.js';
import { findAnyWord, findWord } from './words.js';
import { freeLetters } from './rack.js';

const PLAY_BRICKS = 10;
const END_BRICKS = 24;

/** The best word the rack can spell now: chained to the required letter,
 * or any word at all when the chain is open (wild letter). */
function bestWord(game) {
  const need = requiredLetter(game);
  return need === null ? findAnyWord(freeLetters(game.rack)) : findWord(freeLetters(game.rack), need);
}

/** Play the autopilot forward: lay words until `target` bricks stand. */
function autopilot(game, target) {
  let guard = 0;
  let stuck = 0;
  while (game.bricks.length - 1 < target && guard < 200) {
    guard += 1;
    const word = bestWord(game);
    if (word === null) {
      stuck += 1;
      if (stuck > 6) break;
      swap(game);
      continue;
    }
    stuck = 0;
    for (const ch of word) typeLetter(game, ch);
    placeWord(game);
    tick(game, 2.5);
  }
}

/**
 * Set `game` to the named scene and return the screen to draw. The play scene
 * leaves a word half-typed so the frame shows the typing in progress; the end
 * scene runs the clock out for real.
 */
export function stageShot(name, game) {
  startRound(game);
  if (name !== 'play' && name !== 'end') {
    game.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    autopilot(game, PLAY_BRICKS);
    let word = bestWord(game);
    if (word === null) {
      swap(game);
      word = bestWord(game);
    }
    if (word !== null) {
      const half = word.slice(0, Math.max(2, Math.floor(word.length / 2)));
      for (const ch of half) typeLetter(game, ch);
    }
    // The clock reads mid-round, but the clock is set, not ticked: ticking
    // would age the last placement's feedback and floats out of the frame.
    game.timeLeft = 47;
    game.screen = SCREEN_PLAY;
    return { screen: SCREEN_PLAY, best: game.score };
  }
  autopilot(game, END_BRICKS);
  game.timeLeft = 0.5;
  tick(game, 1);
  game.screen = SCREEN_OVER;
  return { screen: SCREEN_OVER, best: game.score };
}
