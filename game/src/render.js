// WORDWELL — drawing. One job: everything the player sees, on one canvas:
// the well, the tiles, the HUD, the panels and the screens.
import {
  GAME_WIDTH, GAME_HEIGHT, COLS, ROWS, TILE, TILE_GAP, WELL_X, WELL_TOP,
  WELL_W, WELL_H, TRAY_MAX, WIN_SCORE, COLORS,
} from './config.js';
import { tileColX, tileRowY, trayWord } from './world.js';
import { isWildAnchor } from './words.js';
import { mulberry32, range } from './random.js';

export const PANEL_X = 600;
export const PANEL_W = 608;
export const PANEL_Y = 118;

export const BUTTONS = {
  submit: { x: PANEL_X, y: 496, w: 296, h: 58 },
  clear: { x: PANEL_X + 312, y: 496, w: 296, h: 58 },
};

// Mute toggle, top-right corner, clickable in every state.
export const MUTE_BTN = { x: 1218, y: 10, w: 44, h: 44 };

// Tray tiles sit in a row under the YOUR WORD label.
export function trayRects(count) {
  const size = 56;
  const gap = 8;
  const total = TRAY_MAX * size + (TRAY_MAX - 1) * gap;
  const x0 = PANEL_X + (PANEL_W - total) / 2;
  const rects = [];
  for (let i = 0; i < count; i++) {
    rects.push({ x: x0 + i * (size + gap), y: 292, w: size, h: size });
  }
  return rects;
}

// Faint drifting letters behind everything, fixed by a seed so every run
// looks the same.
const DECOR = (() => {
  const rng = mulberry32(20261202);
  const letters = 'WORDWELLCHAINRAINQUIZJUMP';
  const out = [];
  for (let i = 0; i < 42; i++) {
    out.push({
      x: range(rng, 20, GAME_WIDTH - 20),
      y: range(rng, 20, GAME_HEIGHT - 20),
      ch: letters[Math.floor(rng() * letters.length)],
      size: range(rng, 26, 84),
      a: range(rng, 0.03, 0.08),
      spin: range(rng, -0.4, 0.4),
    });
  }
  return out;
})();

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold', font = 'sans-serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function letterColor(value) {
  if (value >= 5) return '#b3541e';
  if (value >= 4) return '#7a3fd1';
  if (value >= 3) return '#6a4fd0';
  if (value >= 2) return '#0d7a6b';
  return COLORS.ink;
}

function drawTile(ctx, x, y, letter, value, falling) {
  const bg = value >= 5 ? '#ffe9a8' : value >= 3 ? '#efe6ff' : COLORS.cream;
  ctx.save();
  if (falling) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
  }
  rr(ctx, x, y, TILE, TILE, 10);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = value >= 5 ? COLORS.gold : 'rgba(34,48,63,0.25)';
  ctx.lineWidth = value >= 5 ? 3 : 1.5;
  rr(ctx, x, y, TILE, TILE, 10);
  ctx.stroke();
  text(ctx, letter, x + TILE / 2, y + TILE / 2 - 4, 36, letterColor(value));
  text(ctx, String(value), x + TILE - 12, y + TILE - 12, 13, COLORS.inkSoft, 'right');
}

function drawWell(ctx, world) {
  // Panel + floor.
  rr(ctx, WELL_X - 14, WELL_TOP - 14, WELL_W + 28, WELL_H + 28, 14);
  ctx.fillStyle = COLORS.well;
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Column guides and danger marks.
  for (let c = 0; c < COLS; c++) {
    const x = tileColX(c);
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(x, WELL_TOP, TILE, WELL_H);
    const tall = world.columns[c].length >= ROWS - 2;
    if (tall) {
      text(ctx, '!', x + TILE / 2, WELL_TOP - 22, 26, COLORS.danger);
      ctx.fillStyle = 'rgba(255,84,112,0.12)';
      ctx.fillRect(x, WELL_TOP, TILE, WELL_H);
    }
  }
  // Tiles.
  for (let c = 0; c < COLS; c++) {
    for (const tile of world.columns[c]) {
      drawTile(ctx, tile.x, tile.y, tile.letter, tile.value, tile.state === 'falling');
    }
  }
  // Floor line.
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(WELL_X - 14, WELL_TOP + WELL_H + 14, WELL_W + 28, 4);
}

function drawTopBar(ctx, world, best, muted) {
  // Lives as hearts, top left.
  for (let i = 0; i < 3; i++) {
    text(ctx, i < world.lives ? '♥' : '♡', 92 + i * 34, 44, 30, i < world.lives ? COLORS.coral : COLORS.dim);
  }
  text(ctx, 'LIVES', 92, 72, 12, COLORS.dim);
  // Score, top centre.
  text(ctx, String(world.score).padStart(5, '0'), GAME_WIDTH / 2, 40, 44, COLORS.white);
  text(ctx, `TARGET ${WIN_SCORE}`, GAME_WIDTH / 2, 72, 13, COLORS.dim);
  const bw = 260;
  rr(ctx, GAME_WIDTH / 2 - bw / 2, 84, bw, 10, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fill();
  rr(ctx, GAME_WIDTH / 2 - bw / 2, 84, bw * Math.min(1, world.score / WIN_SCORE), 10, 5);
  ctx.fillStyle = COLORS.gold;
  ctx.fill();
  // Level + words + best, top right.
  text(ctx, `LEVEL ${world.level}`, 1180, 32, 24, COLORS.teal, 'right');
  text(ctx, `${world.wordsFound.length} WORDS  •  BEST ${best}`, 1180, 62, 15, COLORS.dim, 'right');
  // Mute toggle.
  drawMuteButton(ctx, muted);
}

export function drawMuteButton(ctx, muted) {
  rr(ctx, MUTE_BTN.x, MUTE_BTN.y, MUTE_BTN.w, MUTE_BTN.h, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, muted ? '✕' : '♪', MUTE_BTN.x + MUTE_BTN.w / 2, MUTE_BTN.y + MUTE_BTN.h / 2 + 1, 22, muted ? COLORS.dim : COLORS.gold);
}

function drawAnchorBox(ctx, world) {
  const y = PANEL_Y;
  rr(ctx, PANEL_X, y, PANEL_W, 128, 12);
  ctx.fillStyle = COLORS.panel;
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'CHAIN LETTER — your next word must start with this', PANEL_X + 24, y + 22, 15, COLORS.dim, 'left');
  const anchor = world.anchor;
  if (!anchor) {
    text(ctx, '★', PANEL_X + 110, y + 76, 64, COLORS.gold);
    text(ctx, 'FIRST WORD — ANY LETTER', PANEL_X + 200, y + 66, 26, COLORS.gold, 'left');
    text(ctx, 'After it, every word must start with', PANEL_X + 200, y + 98, 15, COLORS.dim, 'left');
    text(ctx, 'the last letter of the word before it.', PANEL_X + 200, y + 118, 15, COLORS.dim, 'left');
  } else if (isWildAnchor(anchor)) {
    text(ctx, '★', PANEL_X + 110, y + 76, 64, COLORS.gold);
    text(ctx, `${anchor}  →  WILD`, PANEL_X + 200, y + 66, 30, COLORS.gold, 'left');
    text(ctx, `Few words start with ${anchor} — so ANY letter goes!`, PANEL_X + 200, y + 100, 16, COLORS.dim, 'left');
  } else {
    text(ctx, anchor, PANEL_X + 110, y + 78, 84, COLORS.gold);
    text(ctx, `next word must start with ${anchor}`, PANEL_X + 200, y + 66, 24, COLORS.white, 'left');
    text(ctx, `Chain ×${(1 + 0.25 * Math.max(0, world.chain)).toFixed(2)} — ${world.chain} word${world.chain === 1 ? '' : 's'} in a row`, PANEL_X + 200, y + 100, 16, COLORS.teal, 'left');
  }
}

function drawTrayPanel(ctx, world) {
  const y = PANEL_Y + 144;
  text(ctx, 'YOUR WORD', PANEL_X + 24, y + 14, 15, COLORS.dim, 'left');
  const word = trayWord(world);
  // Empty tray slots.
  const rects = trayRects(TRAY_MAX);
  for (let i = 0; i < TRAY_MAX; i++) {
    const r = rects[i];
    rr(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fillStyle = i < world.tray.length ? COLORS.cream : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = i < world.tray.length ? 'rgba(34,48,63,0.3)' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (i < world.tray.length) {
      const t = world.tray[i];
      text(ctx, t.letter, r.x + r.w / 2, r.y + r.h / 2 - 3, 32, letterColor(t.value));
      text(ctx, String(t.value), r.x + r.w - 9, r.y + r.h - 10, 11, COLORS.inkSoft, 'right');
    }
  }
  text(ctx, word || '—', PANEL_X + PANEL_W / 2, y + 116, 40, word ? COLORS.white : COLORS.dim);
  // Feedback line (wraps to two lines when long).
  const fb = world.feedback;
  const color = fb.kind === 'good' ? COLORS.lime : fb.kind === 'bad' ? COLORS.coral : COLORS.dim;
  const lines = wrapText(fb.text, 58);
  lines.slice(0, 2).forEach((line, i) => {
    text(ctx, line, PANEL_X + PANEL_W / 2, y + 160 + i * 22, 16, color);
  });
}

function wrapText(str, maxChars) {
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = (cur + ' ' + w).trim();
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawButtons(ctx, world) {
  const canSubmit = world.tray.length >= 3;
  for (const [key, b] of Object.entries(BUTTONS)) {
    const isSubmit = key === 'submit';
    const enabled = isSubmit ? canSubmit : world.tray.length > 0;
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fillStyle = isSubmit ? (enabled ? COLORS.gold : 'rgba(255,217,74,0.25)') : 'rgba(255,255,255,0.10)';
    ctx.fill();
    ctx.strokeStyle = isSubmit ? COLORS.gold : COLORS.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, isSubmit ? 'SUBMIT  ⏎' : 'CLEAR  (DEL)', b.x + b.w / 2, b.y + b.h / 2, 22,
      isSubmit ? (enabled ? COLORS.ink : 'rgba(34,48,63,0.5)') : COLORS.white);
  }
  text(ctx, 'Click a tray tile to take its letter back.', PANEL_X + PANEL_W / 2, BUTTONS.submit.y + 82, 14, COLORS.dim);
}

function drawWordList(ctx, world) {
  const y = 600;
  text(ctx, 'LAST WORDS', PANEL_X + 24, y, 15, COLORS.dim, 'left');
  const recent = world.wordsFound.slice(-4).reverse();
  if (recent.length === 0) {
    text(ctx, 'No words yet — grab letters and spell your first!', PANEL_X + 24, y + 30, 15, COLORS.dim, 'left');
  }
  recent.forEach((w, i) => {
    text(ctx, `${w.word}`, PANEL_X + 24, y + 30 + i * 24, 18, COLORS.white, 'left');
    text(ctx, `+${w.points}`, PANEL_X + PANEL_W - 24, y + 30 + i * 24, 18, COLORS.gold, 'right');
  });
  if (world.lastBreakdown) {
    const b = world.lastBreakdown;
    text(ctx, `Last word: ${b.base} letter pts × ${b.lenMult} length × ${b.chainMult} chain = ${b.points} pts`, PANEL_X + 24, y + 140, 14, COLORS.dim, 'left');
  }
}

function drawPopups(ctx, world) {
  for (const p of world.popups) {
    const rise = (1 - p.life / p.max) * 44;
    ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.6);
    text(ctx, p.text, p.x, p.y - rise, 30, p.color);
    ctx.globalAlpha = 1;
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, world) {
  if (!world.banner || world.bannerTime <= 0) return;
  const a = Math.min(1, world.bannerTime);
  ctx.globalAlpha = a;
  const cx = WELL_X + WELL_W / 2;
  const cy = 400;
  // A dark plate so the banner always reads over the tiles.
  rr(ctx, cx - 240, cy - 52, 480, world.bannerSub ? 116 : 84, 14);
  ctx.fillStyle = 'rgba(8,17,32,0.82)';
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, world.banner, cx, cy, 52, COLORS.gold);
  if (world.bannerSub) text(ctx, world.bannerSub, cx, cy + 44, 20, COLORS.white);
  ctx.globalAlpha = 1;
}

function drawBottomHint(ctx) {
  text(ctx, 'CLICK a tile or press its LETTER key to grab it  •  ENTER submit  •  BACKSPACE undo  •  DELETE clear  •  ESC pause',
    GAME_WIDTH / 2, 788, 14, COLORS.dim);
}

function drawBackground(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
  g.addColorStop(0, COLORS.bg);
  g.addColorStop(1, COLORS.bgDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  for (const d of DECOR) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.spin);
    ctx.globalAlpha = d.a;
    text(ctx, d.ch, 0, 0, d.size, COLORS.white);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---- screens ----

function drawTitle(ctx, world, best, muted) {
  drawWell(ctx, world);
  ctx.fillStyle = 'rgba(8,17,32,0.86)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  drawMuteButton(ctx, muted);
  const px = 170, py = 48, pw = GAME_WIDTH - 340, ph = 704;
  rr(ctx, px, py, pw, ph, 18);
  ctx.fillStyle = '#10233d';
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.stroke();

  text(ctx, 'WORDWELL', GAME_WIDTH / 2, py + 66, 88, COLORS.gold);
  text(ctx, 'Catch falling letters. Chain words. Don’t let the well fill.', GAME_WIDTH / 2, py + 128, 24, COLORS.white);

  const colW = (pw - 96) / 2;
  const lx = px + 48;
  const rx = px + 48 + colW + 24;
  const ty = py + 178;
  text(ctx, 'HOW TO PLAY', lx, ty, 22, COLORS.teal, 'left');
  const rules = [
    '1. Letters rain into the well. Click a tile — or press its letter key — to grab it into your word.',
    '2. Press ENTER (or SUBMIT) to play the word. It must be 3+ letters and in the dictionary.',
    '3. THE TWIST: every word must START with the last letter of the word before it. Chain them!',
    '4. A full column overflows and costs a life. Reach 600 points to become WELL MASTER.',
  ];
  rules.forEach((r, i) => {
    wrapText(r, 44).forEach((line, j) => {
      text(ctx, line, lx, ty + 36 + i * 62 + j * 22, 17, COLORS.white, 'left', 'normal');
    });
  });
  text(ctx, 'CONTROLS', rx, ty, 22, COLORS.teal, 'left');
  const controls = [
    'Click / letter keys — grab a letter',
    'ENTER — submit the word',
    'Backspace — take a letter back',
    'DELETE — clear the tray',
    'ESC — pause    Click ♪ (top right) — mute',
  ];
  controls.forEach((c, i) => {
    text(ctx, c, rx, ty + 36 + i * 30, 17, COLORS.white, 'left', 'normal');
  });
  text(ctx, 'WHY IT’S DIFFERENT', rx, ty + 216, 22, COLORS.teal, 'left');
  wrapText('No fixed board, no word list to guess: the letters fall, the chain forces you to think ahead, and every grab clears space in a well that keeps filling.', 44)
    .forEach((line, j) => {
      text(ctx, line, rx, ty + 252 + j * 22, 17, COLORS.white, 'left', 'normal');
    });

  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) text(ctx, 'PRESS ENTER OR CLICK TO START', GAME_WIDTH / 2, py + 596, 26, COLORS.gold);
  text(ctx, `BEST SCORE ${best}  •  A 600-POINT WORD GAME  •  NO TWO GAMES RAIN THE SAME`, GAME_WIDTH / 2, py + 644, 15, COLORS.dim);
}

function drawEndPanel(ctx, world, best, won, muted) {
  drawPlaying(ctx, world, best, muted);
  ctx.fillStyle = 'rgba(8,17,32,0.82)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  const px = 340, py = 150, pw = 600, ph = 540;
  rr(ctx, px, py, pw, ph, 18);
  ctx.fillStyle = '#10233d';
  ctx.fill();
  ctx.strokeStyle = won ? COLORS.gold : COLORS.coral;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, won ? 'WELL MASTER!' : 'GAME OVER', GAME_WIDTH / 2, py + 62, 56, won ? COLORS.gold : COLORS.coral);
  text(ctx, won ? `You reached ${WIN_SCORE} points — the well is yours!` : 'The well overflowed — out of lives.', GAME_WIDTH / 2, py + 116, 19, COLORS.white);
  text(ctx, String(world.score), GAME_WIDTH / 2, py + 200, 72, COLORS.white);
  text(ctx, 'FINAL SCORE', GAME_WIDTH / 2, py + 248, 15, COLORS.dim);
  const rows = [
    ['Words played', String(world.wordsFound.length)],
    ['Best word', world.bestWord ? `${world.bestWord.word}  (+${world.bestWord.points})` : '—'],
    ['Level reached', String(world.level)],
    ['Longest chain', String(world.maxChain)],
    ['Best score', String(Math.max(best, world.score))],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, px + 60, py + 300 + i * 34, 18, COLORS.dim, 'left', 'normal');
    text(ctx, v, px + pw - 60, py + 300 + i * 34, 18, COLORS.white, 'right');
  });
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) text(ctx, 'PRESS ENTER TO PLAY AGAIN', GAME_WIDTH / 2, py + 486, 22, COLORS.gold);
}

function drawPaused(ctx, world, best, muted) {
  drawPlaying(ctx, world, best, muted);
  ctx.fillStyle = 'rgba(8,17,32,0.75)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  text(ctx, 'PAUSED', GAME_WIDTH / 2, 360, 64, COLORS.white);
  text(ctx, 'ESC to resume  •  ENTER to restart  •  Click ♪ to mute', GAME_WIDTH / 2, 420, 20, COLORS.dim);
}

function drawPlaying(ctx, world, best, muted) {
  drawBackground(ctx);
  drawWell(ctx, world);
  drawTopBar(ctx, world, best, muted);
  drawAnchorBox(ctx, world);
  drawTrayPanel(ctx, world);
  drawButtons(ctx, world);
  drawWordList(ctx, world);
  drawParticles(ctx, world);
  drawPopups(ctx, world);
  drawBanner(ctx, world);
  drawBottomHint(ctx);
}

export function render(ctx, state, world, best, muted = false) {
  ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  if (state === 'title') {
    drawBackground(ctx);
    drawTitle(ctx, world, best, muted);
  } else if (state === 'playing') {
    drawPlaying(ctx, world, best, muted);
  } else if (state === 'paused') {
    drawPaused(ctx, world, best, muted);
  } else if (state === 'gameover') {
    drawEndPanel(ctx, world, best, false, muted);
  } else if (state === 'win') {
    drawEndPanel(ctx, world, best, true, muted);
  }
}
