// WORD TOWER — boot and the one loop. The word list loads first (the title
// screen waits on it); then the game runs on requestAnimationFrame, the clock
// advancing in real seconds and the renderer painting what is there. The game
// moves between three screens: title, play and game over.
//
// ?seed=N fixes the tile bag and the base word. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { loadWords } from './words.js';
import {
  ACTION_BACKSPACE, ACTION_CONFIRM, ACTION_ENTER, ACTION_HINT, ACTION_SWAP,
  createInput,
} from './input.js';
import {
  SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, backspace, createGame,
  hint, placeWord, requiredLetter, startRound, swap, tick, typeLetter,
} from './tower.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

/** The screenshot scenes: load the words, stage, paint twice, signal ready. */
async function runShot(name) {
  await loadWords();
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.hitTest(x, y, game));
  let best = readBest();
  let last = performance.now();

  function endGame() {
    if (game.score > best) {
      best = game.score;
      saveBest(best);
    }
    announce(`Time's up. Your tower stood ${game.bricks.length} bricks tall. Score ${game.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    for (const letter of input.takeLetters()) {
      if (game.screen === SCREEN_PLAY) typeLetter(game, letter);
    }
    for (const click of input.takeClicks()) {
      if (game.screen !== SCREEN_PLAY) continue;
      if (click.kind === 'tile') {
        if (click.index === -1) {
          // The gold LINK tile: the required starting letter, free — unless
          // the chain is open (wild letter), when it is a blank and the
          // player picks any letter by typing or tapping a rack tile.
          const need = requiredLetter(game);
          if (need !== null) typeLetter(game, need);
        } else {
          const tile = game.rack.tiles[click.index];
          if (tile && !game.rack.used[click.index]) typeLetter(game, tile.toLowerCase());
        }
      } else if (click.kind === 'typed') {
        backspace(game);
      }
    }
    if (actions & ACTION_CONFIRM) {
      if (game.screen === SCREEN_TITLE || game.screen === SCREEN_OVER) {
        startRound(game);
        announce('Playing. Type a word that starts with the shown letter, then press Enter.');
      }
    }
    if (game.screen !== SCREEN_PLAY) return;
    if (actions & ACTION_ENTER) {
      const before = game.bricks.length;
      const result = placeWord(game);
      if (result === 'ok') {
        if (game.bricks.length > before) announce(`${game.bricks[game.bricks.length - 1]} lays a brick. Score ${game.score}.`);
      }
    } else if (actions & ACTION_BACKSPACE) {
      backspace(game);
    } else if (actions & ACTION_SWAP) {
      swap(game);
    } else if (actions & ACTION_HINT) {
      hint(game);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    handleActions();
    const wasOver = game.screen === SCREEN_OVER;
    tick(game, dt);
    if (game.screen === SCREEN_OVER && !wasOver) endGame();
    renderer.draw(game, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.screen === SCREEN_PLAY) {
      // Leaving the tab does not pause the clock — the round is only 90 seconds.
    }
  });

  announce('Word Tower. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) {
  runShot(shot);
} else {
  loadWords().then(() => {
    announce('Word Tower. Press Space or click to start.');
    runGame();
  });
}
