// WORD TOWER — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** A round lasts this long, in seconds; each placed word adds TIME_BONUS, capped at ROUND_SECONDS. MAX_ROUND_SECONDS is the hard cap: a fast player earning +3s a brick could otherwise stretch the clock forever. */
export const ROUND_SECONDS = 90;
export const TIME_BONUS = 3;
export const MAX_ROUND_SECONDS = 300;

/** Rack size and swap/hint costs. */
export const RACK_SIZE = 7;
export const SWAP_COST = 10;
export const HINT_COST = 10;

/** Minimum word length; the tower's base word is BASE_LEN letters. */
export const MIN_WORD_LEN = 3;
export const BASE_LEN = 4;

/** Every 5th brick is a floor: bonus points and a banner. */
export const FLOOR_EVERY = 5;
export const FLOOR_BONUS = 25;

/** Combo: each consecutive success adds 0.25 to the multiplier, capped at COMBO_CAP. */
export const COMBO_STEP = 0.25;
export const COMBO_CAP = 3;

/** Length bonus: 10 points per letter past the minimum. */
export const LENGTH_BONUS = 10;

/** Scrabble-style letter values. */
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

/** Tile bag counts (Scrabble distribution, blanks left out — no wildcards). */
export const BAG_COUNTS = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4,
  M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1,
  Y: 2, Z: 1,
};

/** Brick geometry. */
export const BRICK = { width: 260, height: 46, gap: 4 };

export const PALETTE = {
  backdropTop: '#141a2e',
  backdropBottom: '#0c0f1c',
  ground: '#232a42',
  groundLine: '#3a4568',
  brickA: '#c96f3b',
  brickB: '#b85a2e',
  brickTop: '#e8a04c',
  brickEdge: '#7a3d1c',
  mortar: '#0c0f1c',
  panel: '#1d2440',
  panelEdge: '#39415f',
  text: '#f4efe6',
  muted: '#9aa3bd',
  accent: '#f2c94c',
  accentDark: '#8a6d1f',
  good: '#7ddc8a',
  bad: '#ff7a6b',
  tile: '#f4efe6',
  tileEdge: '#b8ac93',
  tileText: '#232338',
  tileUsed: '#3a4059',
  timer: '#7ddc8a',
  timerLow: '#ff7a6b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'word-tower.best';
