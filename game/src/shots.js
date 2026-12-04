// WORDWELL — screenshot presets. One job: stage a named moment (?shot=…)
// through the game's own state, then freeze it so the frame is stable.
import { popup, stageColumn, stageTray, startRun } from './world.js';

// A busy well for the title backdrop: a few tiles in every column.
function demoWell(world) {
  const cols = [
    'CATDOG', 'SUNRAIN', 'WORD', 'PLAYFUN', 'CHAIN', 'LETTER', 'GAMEWIN',
  ];
  cols.forEach((letters, c) => stageColumn(world, c, letters));
}

function stagePlay(world) {
  startRun(world);
  world.score = 240;
  world.chain = 2;
  world.anchor = 'R';
  world.wordsFound = [
    { word: 'SUN', points: 5 },
    { word: 'RAIN', points: 14 },
  ];
  world.bestWord = { word: 'RAIN', points: 14 };
  world.lastBreakdown = { word: 'RAIN', base: 6, lenMult: 1.5, chainMult: 1.5, points: 14 };
  stageTray(world, 'RING');
  stageColumn(world, 0, 'CATDOG');
  stageColumn(world, 1, 'SUNRAIN');
  stageColumn(world, 2, 'WORDPLA');
  stageColumn(world, 3, 'PLAYFUN');
  stageColumn(world, 4, 'CHAINGO');
  stageColumn(world, 5, 'LETTER');
  stageColumn(world, 6, 'GAMEWIN');
  world.banner = '';
  world.bannerTime = 0;
  popup(world, 330, 205, '+14  RAIN', '#ffd94a');
}

function stageChaos(world) {
  startRun(world);
  world.level = 4;
  world.score = 520;
  world.chain = 5;
  world.anchor = 'Q';
  world.wordsFound = [
    { word: 'SUN', points: 5 },
    { word: 'NEST', points: 13 },
    { word: 'TRAIN', points: 24 },
    { word: 'NIGHT', points: 32 },
    { word: 'TIGER', points: 32 },
  ];
  world.bestWord = { word: 'TIGER', points: 32 };
  world.lastBreakdown = { word: 'TIGER', base: 8, lenMult: 2, chainMult: 2, points: 32 };
  stageTray(world, 'QUIZ');
  // A well about to burst: tall stacks everywhere.
  stageColumn(world, 0, 'CATDOGSUN');
  stageColumn(world, 1, 'SUNRAINQZ');
  stageColumn(world, 2, 'WORDPLAYJ');
  stageColumn(world, 3, 'PLAYFUNXK');
  stageColumn(world, 4, 'CHAINGOLD');
  stageColumn(world, 5, 'LETTERBVQ');
  stageColumn(world, 6, 'GAMEWINZJ');
  world.banner = 'LEVEL 4';
  world.bannerSub = 'Faster rain — keep the well clear!';
  world.bannerTime = 99;
  popup(world, 330, 205, 'CHAIN ×2.25', '#37e6c8');
}

function stageEnd(world) {
  startRun(world);
  world.score = 486;
  world.lives = 0;
  world.level = 3;
  world.chain = 0;
  world.anchor = 'G';
  world.wordsFound = [
    { word: 'SUN', points: 5 },
    { word: 'NEST', points: 13 },
    { word: 'TRAIN', points: 24 },
    { word: 'NIGHT', points: 32 },
    { word: 'TIGER', points: 32 },
    { word: 'RIVER', points: 41 },
    { word: 'RANGE', points: 40 },
  ];
  world.bestWord = { word: 'RIVER', points: 41 };
  world.maxChain = 7;
  world.over = true;
  world.banner = '';
  world.bannerTime = 0;
}

// Apply a preset; returns the state the game should show, or null.
export function applyShot(world, shot) {
  if (shot === 'start') {
    startRun(world);
    demoWell(world);
    return 'title';
  }
  if (shot === 'play') {
    stagePlay(world);
    return 'playing';
  }
  if (shot === 'chaos') {
    stageChaos(world);
    return 'playing';
  }
  if (shot === 'end') {
    stageEnd(world);
    return 'gameover';
  }
  return null;
}
