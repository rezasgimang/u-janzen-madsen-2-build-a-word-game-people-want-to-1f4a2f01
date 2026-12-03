// Keyboard and mouse for WORD TOWER. Keys type letters, Enter lays a brick,
// Backspace takes a letter back, S swaps tiles, H asks for a hint, Space (or a
// click anywhere) starts a round and restarts after one. Mouse clicks on rack
// tiles type them, clicks on typed letters take them back, and clicks on the
// Swap / Hint buttons press them. The renderer owns the hit areas: main.js
// hands this module a hitTest(x, y) that names what is under the pointer.
import { } from './config.js';

/** Bit flags for the actions a frame may carry. */
export const ACTION_NONE = 0;
export const ACTION_CONFIRM = 1 << 0;
export const ACTION_BACKSPACE = 1 << 1;
export const ACTION_ENTER = 1 << 2;
export const ACTION_SWAP = 1 << 3;
export const ACTION_HINT = 1 << 4;

/**
 * @param canvas the game's canvas (it has keyboard focus via tabindex)
 * @param hitTest(x, y) -> { kind: 'tile'|'typed'|'swap'|'hint'|'start', index? } | null
 */
export function createInput(canvas, hitTest) {
  let actions = ACTION_NONE;
  const letters = [];
  const clicks = [];

  function onKey(event) {
    if (event.repeat) return;
    const key = event.key;
    if (key === ' ' || key === 'Enter') {
      actions |= key === ' ' ? ACTION_CONFIRM : ACTION_ENTER;
      event.preventDefault();
    } else if (key === 'Backspace') {
      actions |= ACTION_BACKSPACE;
      event.preventDefault();
    } else if (key === 's' || key === 'S') {
      actions |= ACTION_SWAP;
    } else if (key === 'h' || key === 'H') {
      actions |= ACTION_HINT;
    } else if (/^[a-zA-Z]$/.test(key)) {
      letters.push(key.toLowerCase());
    }
  }

  function onPointer(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    const hit = hitTest(x, y);
    if (hit === null) {
      actions |= ACTION_CONFIRM;
      return;
    }
    if (hit.kind === 'start') actions |= ACTION_CONFIRM;
    else if (hit.kind === 'swap') actions |= ACTION_SWAP;
    else if (hit.kind === 'hint') actions |= ACTION_HINT;
    else clicks.push(hit);
  }

  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', onKey);
  canvas.addEventListener('pointerdown', onPointer);
  canvas.focus();

  return {
    /** Actions pressed since the last call, then cleared. */
    takeActions() {
      const taken = actions;
      actions = ACTION_NONE;
      return taken;
    },
    /** Letters typed since the last call, then cleared. */
    takeLetters() {
      const taken = letters.splice(0, letters.length);
      return taken;
    },
    /** Clicks since the last call, then cleared. */
    takeClicks() {
      const taken = clicks.splice(0, clicks.length);
      return taken;
    },
  };
}
