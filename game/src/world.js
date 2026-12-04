// WORDWELL — the game world. One job: the well, the tray, the word chain,
// scoring, lives and levels. No drawing here; render.js reads this state.
import {
  COLS, ROWS, TILE, TILE_GAP, WELL_X, WELL_TOP, WELL_Y, TRAY_MAX, WORD_MIN,
  START_LIVES, WIN_SCORE, LETTER_VALUES, LETTER_WEIGHTS, lengthMultiplier,
  chainMultiplier, levelForWords, spawnInterval, fallSpeed,
} from './config.js';
import { isWord, isWildAnchor, wordCount } from './words.js';
import { rangeInt, weightedLetter } from './random.js';

let nextTileId = 1;

export function tileRowY(row) {
  return WELL_TOP + row * (TILE + TILE_GAP);
}

export function tileColX(col) {
  return WELL_X + col * (TILE + TILE_GAP);
}

// The row a tile sits in: index 0 in a column is the bottom tile.
export function rowOf(world, col, index) {
  return ROWS - 1 - index;
}

export function createWorld(rng) {
  const world = {
    rng,
    columns: Array.from({ length: COLS }, () => []),
    tray: [], // {letter, value, tileId}
    anchor: null, // last letter of the previous word, or null for the first word
    chain: 0, // consecutive valid words
    maxChain: 0, // longest chain this run
    score: 0,
    lives: START_LIVES,
    level: 1,
    wordsFound: [], // {word, points}
    bestWord: null,
    lastBreakdown: null, // {word, base, lenMult, chainMult, points}
    spawnTimer: 1.0,
    banner: '',
    bannerSub: '',
    bannerTime: 0,
    popups: [], // {x, y, text, color, life, max}
    particles: [], // {x, y, vx, vy, life, max, color, size}
    feedback: { text: 'Grab letters from the well — click a tile or press its letter key.', kind: 'hint' },
    stats: { grabbed: 0, submitted: 0, invalid: 0, overflowed: 0 },
    won: false,
    over: false,
    time: 0,
  };
  return world;
}

export function startRun(world) {
  world.columns = Array.from({ length: COLS }, () => []);
  world.tray = [];
  world.anchor = null;
  world.chain = 0;
  world.maxChain = 0;
  world.score = 0;
  world.lives = START_LIVES;
  world.level = 1;
  world.wordsFound = [];
  world.bestWord = null;
  world.lastBreakdown = null;
  world.spawnTimer = 1.0;
  world.banner = 'LEVEL 1';
  world.bannerSub = 'Catch letters — chain words to score';
  world.bannerTime = 2.2;
  world.popups = [];
  world.particles = [];
  world.stats = { grabbed: 0, submitted: 0, invalid: 0, overflowed: 0 };
  world.won = false;
  world.over = false;
  world.time = 0;
  updateFeedback(world);
}

function makeTile(world, col, letter) {
  const index = world.columns[col].length;
  const row = rowOf(world, col, index);
  return {
    id: nextTileId++,
    letter,
    value: LETTER_VALUES[letter] || 1,
    col,
    x: tileColX(col),
    y: WELL_TOP - TILE - 12,
    targetY: tileRowY(row),
    state: 'falling',
  };
}

// Re-aim every tile in a column at its stack position (after a grab or a landing).
function retargetColumn(world, col) {
  const column = world.columns[col];
  for (let i = 0; i < column.length; i++) {
    const tile = column[i];
    tile.targetY = tileRowY(rowOf(world, col, i));
    if (tile.state === 'landed' && Math.abs(tile.y - tile.targetY) > 1) {
      tile.state = 'falling';
    }
  }
}

function pickSpawnColumn(world) {
  // Prefer a short column so the rain stays fair; retry a few times.
  for (let tries = 0; tries < 4; tries++) {
    const col = rangeInt(world.rng, 0, COLS - 1);
    if (world.columns[col].length < ROWS) return col;
  }
  // Every column we tried is full: the fullest column overflows.
  let fullest = 0;
  for (let c = 1; c < COLS; c++) {
    if (world.columns[c].length > world.columns[fullest].length) fullest = c;
  }
  return world.columns[fullest].length >= ROWS ? -1 : fullest;
}

function spawnTile(world) {
  const col = pickSpawnColumn(world);
  if (col === -1) {
    overflow(world, world.columns.reduce((a, c, i) => (c.length > world.columns[a].length ? i : a), 0));
    return;
  }
  const letter = weightedLetter(world.rng, LETTER_WEIGHTS);
  world.columns[col].push(makeTile(world, col, letter));
}

function burst(world, x, y, color, n, speed = 260) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const v = speed * (0.3 + world.rng() * 0.7);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80,
      life: 0.7 + world.rng() * 0.4, max: 1.1,
      color, size: 3 + world.rng() * 4,
    });
  }
}

export function popup(world, x, y, text, color) {
  world.popups.push({ x, y, text, color, life: 1.6, max: 1.6 });
}

function setBanner(world, text, sub, seconds = 2.2) {
  world.banner = text;
  world.bannerSub = sub;
  world.bannerTime = seconds;
}

// A column overflows: lose a life, the column bursts, the chain breaks.
export function overflow(world, col) {
  const column = world.columns[col];
  const cx = tileColX(col) + TILE / 2;
  burst(world, cx, WELL_TOP + 60, '#ff5470', 26, 320);
  burst(world, cx, WELL_TOP + 200, '#ffd94a', 14, 220);
  world.columns[col] = [];
  world.lives -= 1;
  world.chain = 0;
  world.stats.overflowed += 1;
  if (world.lives <= 0) {
    world.over = true;
    setBanner(world, 'THE WELL OVERFLOWED', 'Out of lives', 99);
  } else {
    setBanner(world, 'OVERFLOW!', `Column ${col + 1} burst — a life lost`, 2.0);
  }
  updateFeedback(world);
}

export function tick(world, dt, audio) {
  world.time += dt;
  if (world.bannerTime > 0) world.bannerTime -= dt;
  for (const p of world.popups) p.life -= dt;
  world.popups = world.popups.filter((p) => p.life > 0);
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 520 * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);

  // Rain a new tile on schedule.
  world.spawnTimer -= dt;
  if (world.spawnTimer <= 0) {
    spawnTile(world);
    world.spawnTimer = spawnInterval(world.level);
  }

  // Falling tiles drop toward their stack slot; landed tiles ease down
  // when the stack below them was grabbed away.
  const speed = fallSpeed(world.level);
  for (let c = 0; c < COLS; c++) {
    for (const tile of world.columns[c]) {
      if (tile.state === 'falling') {
        tile.y += speed * dt;
        if (tile.y >= tile.targetY) {
          tile.y = tile.targetY;
          tile.state = 'landed';
          if (audio) audio.land();
        }
      } else if (Math.abs(tile.y - tile.targetY) > 0.5) {
        tile.y += (tile.targetY - tile.y) * Math.min(1, dt * 14);
        if (Math.abs(tile.y - tile.targetY) <= 0.5) tile.y = tile.targetY;
      }
    }
  }
}

// ---- grabbing letters ----

export function tileAt(world, x, y) {
  for (let c = 0; c < COLS; c++) {
    for (const tile of world.columns[c]) {
      if (x >= tile.x && x < tile.x + TILE && y >= tile.y && y < tile.y + TILE) {
        return tile;
      }
    }
  }
  return null;
}

function removeTile(world, tile) {
  const column = world.columns[tile.col];
  const i = column.indexOf(tile);
  if (i === -1) return false;
  column.splice(i, 1);
  retargetColumn(world, tile.col);
  return true;
}

export function grabTile(world, tile, audio) {
  if (world.tray.length >= TRAY_MAX) {
    world.feedback = { text: `Tray full — submit or clear before grabbing more.`, kind: 'bad' };
    if (audio) audio.bad();
    return false;
  }
  if (!removeTile(world, tile)) return false;
  world.tray.push({ letter: tile.letter, value: tile.value, tileId: tile.id });
  world.stats.grabbed += 1;
  burst(world, tile.x + TILE / 2, tile.y + TILE / 2, '#37e6c8', 6, 160);
  if (audio) audio.grab();
  updateFeedback(world);
  return true;
}

// Press a letter key: grab the lowest matching tile in the well.
export function grabLetter(world, letter, audio) {
  let best = null;
  for (let c = 0; c < COLS; c++) {
    for (const tile of world.columns[c]) {
      if (tile.letter !== letter) continue;
      if (!best || tile.y > best.y) best = tile;
    }
  }
  if (!best) {
    world.feedback = { text: `No ${letter} in the well right now.`, kind: 'bad' };
    if (audio) audio.bad();
    return false;
  }
  return grabTile(world, best, audio);
}

export function removeTrayLetter(world, index, audio) {
  if (index < 0 || index >= world.tray.length) return;
  world.tray.splice(index, 1);
  if (audio) audio.ungrab();
  updateFeedback(world);
}

export function clearTray(world, audio) {
  if (world.tray.length === 0) return;
  world.tray = [];
  if (audio) audio.ungrab();
  updateFeedback(world);
}

export function trayWord(world) {
  return world.tray.map((t) => t.letter).join('');
}

// ---- words, chains and scoring ----

export function validateTray(world) {
  const word = trayWord(world);
  if (word.length === 0) return { ok: false, reason: 'Grab letters from the well — click a tile or press its letter key.', kind: 'hint' };
  if (word.length < WORD_MIN) return { ok: false, reason: `"${word}" is too short — words need ${WORD_MIN}+ letters.`, kind: 'bad' };
  if (!isWord(word)) return { ok: false, reason: `"${word}" is not in the dictionary — try another spelling.`, kind: 'bad' };
  if (world.anchor && !isWildAnchor(world.anchor) && word[0] !== world.anchor) {
    return { ok: false, reason: `The chain needs a word starting with ${world.anchor} — "${word}" starts with ${word[0]}.`, kind: 'bad' };
  }
  const base = world.tray.reduce((s, t) => s + t.value, 0);
  const lenMult = lengthMultiplier(word.length);
  const nextChain = world.chain + 1;
  const mult = chainMultiplier(nextChain);
  const points = Math.round(base * lenMult * mult);
  return {
    ok: true, reason: '', kind: 'good', word, base, lenMult, chainMult: mult, points, nextChain,
  };
}

function updateFeedback(world) {
  const v = validateTray(world);
  if (v.ok) {
    world.feedback = {
      text: `✓ ${v.word} — ${v.base} letter pts × ${v.lenMult} length × ${v.chainMult} chain = ${v.points} pts`,
      kind: 'good',
    };
  } else {
    world.feedback = { text: v.reason, kind: v.kind };
  }
}

export function submitWord(world, audio) {
  const v = validateTray(world);
  world.stats.submitted += 1;
  if (!v.ok) {
    world.stats.invalid += 1;
    world.feedback = { text: v.reason, kind: 'bad' };
    if (audio) audio.bad();
    return { ok: false, reason: v.reason };
  }
  world.score += v.points;
  world.chain = v.nextChain;
  world.maxChain = Math.max(world.maxChain, world.chain);
  world.wordsFound.push({ word: v.word, points: v.points });
  if (!world.bestWord || v.points > world.bestWord.points) {
    world.bestWord = { word: v.word, points: v.points };
  }
  world.lastBreakdown = { word: v.word, base: v.base, lenMult: v.lenMult, chainMult: v.chainMult, points: v.points };
  world.anchor = v.word[v.word.length - 1];
  const cx = WELL_X + 260;
  popup(world, cx, WELL_TOP + 120, `+${v.points}  ${v.word}`, '#ffd94a');
  if (v.nextChain >= 3) popup(world, cx, WELL_TOP + 165, `CHAIN ×${v.chainMult}`, '#37e6c8');
  burst(world, cx, WELL_TOP + 150, '#ffd94a', 22, 280);
  world.tray = [];
  if (audio) (v.nextChain >= 2 ? audio.chain : audio.good)();
  // Level up every WORDS_PER_LEVEL words: faster rain.
  const newLevel = levelForWords(world.wordsFound.length);
  if (newLevel > world.level) {
    world.level = newLevel;
    setBanner(world, `LEVEL ${newLevel}`, 'Faster rain — keep the well clear!', 2.0);
    if (audio) audio.levelUp();
  }
  if (world.score >= WIN_SCORE) {
    world.won = true;
    setBanner(world, 'WELL MASTER!', `You reached ${WIN_SCORE} points`, 99);
    if (audio) audio.win();
  }
  updateFeedback(world);
  return { ok: true, word: v.word, points: v.points };
}

// ---- staging helpers for screenshots (shots.js) ----

// Fill a column with landed tiles spelling the given letters, bottom first.
export function stageColumn(world, col, letters) {
  world.columns[col] = [];
  for (let i = 0; i < letters.length; i++) {
    const letter = letters[i];
    const tile = {
      id: nextTileId++,
      letter,
      value: LETTER_VALUES[letter] || 1,
      col,
      x: tileColX(col),
      y: tileRowY(rowOf(world, col, i)),
      targetY: tileRowY(rowOf(world, col, i)),
      state: 'landed',
    };
    world.columns[col].push(tile);
  }
}

// Put letters straight into the tray (as if the player grabbed them).
export function stageTray(world, letters) {
  world.tray = letters.split('').map((letter) => ({
    letter, value: LETTER_VALUES[letter] || 1, tileId: 0,
  }));
  updateFeedback(world);
}

export function dictionarySize() {
  return wordCount();
}
