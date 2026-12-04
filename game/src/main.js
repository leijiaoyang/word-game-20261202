// WORDWELL — the main loop. One job: own the state machine, drain input,
// step the world and draw each frame. Exposes window.wordwell for playtests.
import { GAME_WIDTH, GAME_HEIGHT } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { applyShot } from './shots.js';
import { render, BUTTONS, MUTE_BTN, trayRects } from './render.js';
import { makeRng } from './random.js';
import {
  createWorld, startRun, tick, tileAt, grabTile, grabLetter,
  removeTrayLetter, clearTray, submitWord, overflow,
} from './world.js';

const canvas = document.getElementById('game');
canvas.width = GAME_WIDTH;
canvas.height = GAME_HEIGHT;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const rng = makeRng(seed);
const world = createWorld(rng);
const audio = createAudio();
const input = createInput(canvas);

let state = 'title'; // title | playing | paused | gameover | win
let frozen = false; // a ?shot= preset: stage it and hold the frame still
let best = 0;
try {
  best = Number(localStorage.getItem('wordwell-best') || '0') || 0;
} catch {
  best = 0;
}
function saveBest() {
  if (world.score > best) {
    best = world.score;
    try {
      localStorage.setItem('wordwell-best', String(best));
    } catch {
      // Private mode or no storage: the best score just lives this session.
    }
  }
}

function startGame() {
  audio.unlock();
  startRun(world);
  state = 'playing';
}

function endGame() {
  saveBest();
  state = world.won ? 'win' : 'gameover';
  if (world.won) audio.win();
  else audio.lose();
}

// Controls: letter keys A–Z always grab their letter, so no control may use
// a letter key. Pause is ESC, clear is DELETE, mute is the ♪ button.
function handleKey(press) {
  const { code, key } = press;
  if (state === 'title') {
    if (code === 'Enter' || code === 'Space') startGame();
    return;
  }
  if (state === 'gameover' || state === 'win') {
    if (code === 'Enter' || code === 'Space') startGame();
    return;
  }
  if (state === 'paused') {
    if (code === 'Escape') state = 'playing';
    if (code === 'Enter') startGame();
    return;
  }
  // Playing.
  if (code === 'Escape') {
    state = 'paused';
    return;
  }
  if (code === 'Enter' || code === 'NumpadEnter') {
    const result = submitWord(world, audio);
    if (result.ok && world.won) endGame();
    return;
  }
  if (code === 'Backspace') {
    removeTrayLetter(world, world.tray.length - 1, audio);
    return;
  }
  if (code === 'Delete') {
    clearTray(world, audio);
    return;
  }
  if (/^Key[A-Z]$/.test(code)) {
    grabLetter(world, code.slice(3), audio);
  }
}

function inRect(x, y, r) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

function handleClick(click) {
  audio.unlock();
  const { x, y } = click;
  if (inRect(x, y, MUTE_BTN)) {
    const muted = audio.toggleMute();
    world.feedback = { text: muted ? 'Sound muted — click ♪ to turn it back on.' : 'Sound on.', kind: 'hint' };
    return;
  }
  if (state === 'title') {
    startGame();
    return;
  }
  if (state === 'gameover' || state === 'win') {
    startGame();
    return;
  }
  if (state !== 'playing') return;
  // Buttons first.
  const s = BUTTONS.submit;
  if (inRect(x, y, s)) {
    const result = submitWord(world, audio);
    if (result.ok && world.won) endGame();
    return;
  }
  const c = BUTTONS.clear;
  if (inRect(x, y, c)) {
    clearTray(world, audio);
    return;
  }
  // A tray tile: take its letter back.
  const rects = trayRects(world.tray.length);
  for (let i = 0; i < rects.length; i++) {
    if (inRect(x, y, rects[i])) {
      removeTrayLetter(world, i, audio);
      return;
    }
  }
  // A well tile: grab its letter.
  const tile = tileAt(world, x, y);
  if (tile) grabTile(world, tile, audio);
}

// Screenshot presets: stage the moment and freeze it.
const shot = params.get('shot');
if (shot) {
  const staged = applyShot(world, shot);
  if (staged) {
    state = staged;
    frozen = true;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) {
    world.time += dt;
    const events = input.drain();
    for (const press of events.pressed) handleKey(press);
    for (const click of events.clicks) handleClick(click);
    if (state === 'playing') {
      tick(world, dt, audio);
      if (world.over) endGame();
    }
  }
  render(ctx, state, world, best, audio.muted);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Playtest handle: the tests drive the game through this.
window.wordwell = {
  get state() { return state; },
  get world() { return world; },
  get score() { return world.score; },
  get lives() { return world.lives; },
  get level() { return world.level; },
  get chain() { return world.chain; },
  get anchor() { return world.anchor; },
  get tray() { return world.tray.map((t) => t.letter).join(''); },
  get words() { return world.wordsFound.length; },
  get best() { return best; },
  get muted() { return audio.muted; },
  startGame, endGame,
  // Test-only hooks: force an overflow and force a win.
  forceOverflow() { overflow(world, 0); },
};
