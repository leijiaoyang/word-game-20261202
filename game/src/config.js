// WORDWELL — tuning constants. One job: every number the game balances on.
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 800;

// The well: 7 columns, 9 rows of letter tiles.
export const COLS = 7;
export const ROWS = 9;
export const TILE = 64;
export const TILE_GAP = 8;
export const WELL_X = 72;
export const WELL_TOP = 118; // y of the top row's top edge
export const WELL_W = COLS * TILE + (COLS - 1) * TILE_GAP;
export const WELL_H = ROWS * TILE + (ROWS - 1) * TILE_GAP;
export const WELL_Y = WELL_TOP + WELL_H; // floor of the well

export const TRAY_MAX = 8;
export const WORD_MIN = 3;
export const START_LIVES = 3;
export const WIN_SCORE = 600;
export const WORDS_PER_LEVEL = 5;

// Falling letters.
export const SPAWN_START_SECONDS = 1.5;
export const SPAWN_MIN_SECONDS = 0.65;
export const SPAWN_PER_LEVEL = 0.12;
export const FALL_START_SPEED = 250; // px per second
export const FALL_PER_LEVEL = 32;

// Letter values: vowels are cheap, rare letters pay.
export const LETTER_VALUES = {
  A: 1, E: 1, I: 1, O: 1, U: 1,
  T: 2, N: 2, S: 2, R: 2, H: 2, L: 2, D: 2, C: 2, M: 2, F: 2,
  P: 2, G: 2, W: 2, Y: 2, B: 2, K: 2,
  V: 3, J: 4, Q: 5, X: 5, Z: 5,
};

// How often each letter rains down (Scrabble-like weights).
export const LETTER_WEIGHTS = {
  E: 12, A: 9, I: 9, O: 8, N: 6, R: 6, T: 6, L: 4, S: 4, U: 4, D: 4,
  G: 3, B: 2, C: 2, M: 2, P: 2, F: 2, H: 2, V: 2, W: 2, Y: 2,
  K: 1, J: 1, X: 1, Q: 1, Z: 1,
};

// Word score = sum of letter values x length multiplier x chain multiplier.
export function lengthMultiplier(len) {
  if (len <= 3) return 1;
  if (len === 4) return 1.5;
  if (len === 5) return 2;
  if (len === 6) return 2.5;
  return 3;
}

// Chain multiplier: 1 + 0.25 per chained word after the first, capped at x3.
export function chainMultiplier(chain) {
  return Math.min(3, 1 + 0.25 * Math.max(0, chain - 1));
}

export function levelForWords(words) {
  return 1 + Math.floor(words / WORDS_PER_LEVEL);
}

export function spawnInterval(level) {
  return Math.max(SPAWN_MIN_SECONDS, SPAWN_START_SECONDS - SPAWN_PER_LEVEL * (level - 1));
}

export function fallSpeed(level) {
  return FALL_START_SPEED + FALL_PER_LEVEL * (level - 1);
}

export const COLORS = {
  bg: '#0d1b2e',
  bgDeep: '#081120',
  panel: '#132642',
  panelEdge: '#24466e',
  well: '#0a1626',
  cream: '#f7ead0',
  creamDim: '#d8c9a3',
  ink: '#22303f',
  inkSoft: '#4a5b6e',
  gold: '#ffd94a',
  teal: '#37e6c8',
  sky: '#6fc3ff',
  coral: '#ff7a6b',
  violet: '#c99aff',
  lime: '#8dff5a',
  white: '#f2f7ff',
  dim: '#8aa0bd',
  danger: '#ff5470',
};
