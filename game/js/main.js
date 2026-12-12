// LANTERNFALL main: game state, input, the frame loop, level flow, event
// handling (sounds, callouts, run log), and the screenshot staging hooks.

import { LAYOUT, TILE, CELL, LEVELS, KEY_NAMES, KEY_COLORS, TUNING, formatTime } from './config.js';
import { generateLevel, findPath, bfsDistances, cellIndex } from './maze-gen.js';
import { createPlayer, updatePlayer, hurtPlayer, TOOLS } from './player.js';
import { createSentries, updateSentries, SENTRY_NAMES } from './sentries.js';
import { drawWorld, updateParticles, burst, ringFx, floater, cellToWorldX, cellToWorldY } from './render.js';
import { drawHUD } from './hud.js';
import { drawTitle, drawLevelCard, drawResults } from './screens.js';
import { initAudio, setMuted, isMuted, sfx, startAmbience, stopAmbience } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const G = {
  screen: 'title', paused: false, time: 0,
  levelIndex: 0, def: LEVELS[0], maze: null, player: null, sentries: [],
  explored: new Uint8Array(0), cam: { x: 0, y: 0 },
  particles: [], rings: [], floaters: [], torchSpots: [],
  oil: 100, lives: TUNING.startLives, score: 0,
  gemsGot: 0, keysGot: 0, exitOpen: false, moves: 0, levelTime: 0,
  objectives: [], log: [], fullLog: [], callout: null,
  shake: 0, flashFx: 0, compassT: 0, compassCd: 0, compassTarget: null,
  breadcrumbs: [], crumbsLeft: TUNING.startBreadcrumbs,
  breakerCharges: TUNING.startBreakerCharges,
  pathTrail: [], damageThisLevel: false, damageTaken: 0,
  oilWarned: false, bumpCooldown: 0, alertCalloutCd: 0, lockedMsgCd: 0,
  keyNames: KEY_NAMES, keyColors: KEY_COLORS,
  mouse: { x: -99, y: -99 }, buttons: [], best: 0, results: null,
  cardT: 0, clearT: 0, runSeed: 1,
  totalTime: 0, totalMoves: 0, totalGems: 0, totalKeys: 0,
  levelsCleared: 0, stunnedTotal: 0, wallsBrokenTotal: 0,
};
try { G.best = Number(localStorage.getItem('lanternfall-best') || 0) || 0; } catch { G.best = 0; }

function saveBest() {
  try { localStorage.setItem('lanternfall-best', String(G.best)); } catch { /* private mode */ }
}

// ---------- log + callouts ----------
function logEvent(text) {
  const entry = { t: formatTime(G.levelTime), text };
  G.log.push(entry);
  G.fullLog.push({ t: formatTime(G.totalTime + G.levelTime), text: `L${G.levelIndex + 1} ${text}` });
  if (G.log.length > 24) G.log.shift();
}

function showCallout(text, sub, color = '#ffe9a8', dur = 2.3) {
  G.callout = { text, sub, color, t: 0, dur };
}

function updateObjectives() {
  const main = G.objectives[0];
  if (!main) return;
  if (G.exitOpen) {
    main.label = 'Reach the golden exit';
  } else {
    main.label = G.maze.keys.length === 1
      ? `Find the ${KEY_NAMES[0]}`
      : `Find the keys (${G.keysGot}/${G.maze.keys.length})`;
  }
  const gemObj = G.objectives[1];
  if (gemObj && !gemObj.done && G.gemsGot >= gemObj.target) {
    gemObj.done = true;
    logEvent('Side objective complete: gems');
  }
}

// ---------- events from player / sentries ----------
G.emit = (type, data = {}) => {
  switch (type) {
    case 'step': sfx.step(); break;
    case 'bump': sfx.bump(); break;
    case 'compass':
      sfx.compass();
      G.compassTarget = G.maze.keys.find((k) => !k.taken) || G.maze.exit;
      logEvent('Compass pulse');
      break;
    case 'crumb': sfx.crumb(); break;
    case 'breaker':
      sfx.breaker();
      G._layerDirty = true;
      G.wallsBrokenTotal += 1;
      logEvent('Wall smashed open');
      showCallout('WALL BREACHED!', 'The crash draws every hunter near', '#ffb347', 1.7);
      break;
    case 'flash':
      sfx.flash();
      if (data.stunned > 0) {
        G.stunnedTotal += data.stunned;
        logEvent(`Lantern flash stunned ${data.stunned} hunter${data.stunned > 1 ? 's' : ''}`);
        showCallout('LANTERN FLASH!', `${data.stunned} hunter${data.stunned > 1 ? 's' : ''} stunned — move!`, '#fff3c4', 1.7);
      }
      break;
    case 'denied':
      sfx.denied();
      if (data.text) floater(G, G.player.px, G.player.py - 0.8, data.text, '#ffb3b3');
      break;
    case 'oilLow':
      showCallout('OIL LOW!', 'Find a brazier or an oil flask', '#ffb347', 2.2);
      logEvent('Lantern oil low');
      break;
    case 'alert':
      sfx.alert();
      if (data.kind === 'stalker' && G.alertCalloutCd <= 0) {
        G.alertCalloutCd = 7;
        showCallout('STALKER NEAR!', 'It has your scent — break away', '#ffb3b3', 1.9);
        logEvent('Stalker has your scent');
      } else if (data.kind === 'warden') {
        logEvent('Warden spotted you');
      }
      break;
    case 'hurt':
      sfx.hurt();
      logEvent(`${data.source || 'Something'} hit you — ${G.lives} ${G.lives === 1 ? 'life' : 'lives'} left`);
      if (G.lives > 0) showCallout('CAUGHT!', `${data.source || 'A hunter'} got you — ${G.lives} ${G.lives === 1 ? 'life' : 'lives'} left`, '#ff8a8a', 1.6);
      break;
    default: break;
  }
};

// ---------- cell entry: pickups, traps, exit ----------
function revealAround(cx, cy, radius = TUNING.revealRadius) {
  const r = Math.ceil(radius);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= G.maze.w || y >= G.maze.h) continue;
      if (Math.hypot(x - cx, y - cy) <= radius) G.explored[y * G.maze.w + x] = 1;
    }
  }
}

G.onEnterCell = (x, y) => {
  revealAround(x, y);
  const maze = G.maze;

  for (const gem of maze.gems) {
    if (!gem.taken && gem.x === x && gem.y === y) {
      gem.taken = true;
      G.gemsGot += 1;
      G.score += TUNING.gemScore;
      floater(G, x, y - 0.55, `+${TUNING.gemScore}`, '#6ee7ff');
      burst(G, x, y, 10, '#6ee7ff', 1.7, 0.55);
      sfx.gem();
    }
  }

  for (const key of maze.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      G.keysGot += 1;
      G.score += TUNING.keyScore;
      burst(G, x, y, 30, '#ffd76a', 2.8, 0.9);
      ringFx(G, x, y, 1.7, '#ffd76a');
      logEvent(`${KEY_NAMES[key.id]} found (${G.keysGot}/${maze.keys.length})`);
      if (G.keysGot >= maze.keys.length) {
        G.exitOpen = true;
        sfx.gateOpen();
        showCallout('EXIT OPEN!', 'The golden portal is open — run!', '#ffd76a', 2.6);
        logEvent('Exit portal open');
        burst(G, maze.exit.x, maze.exit.y, 46, '#ffd76a', 3.4, 1.2);
        ringFx(G, maze.exit.x, maze.exit.y, 2.6, '#ffd76a');
      } else {
        sfx.key();
        showCallout('KEY FOUND!', `${KEY_NAMES[key.id]} — ${G.keysGot} of ${maze.keys.length}`, KEY_COLORS[key.id], 2.1);
      }
      updateObjectives();
    }
  }

  for (const item of maze.pickups) {
    if (item.taken || item.x !== x || item.y !== y) continue;
    item.taken = true;
    if (item.kind === 'oil') {
      G.oil = Math.min(100, G.oil + TUNING.oilPerFlask);
      floater(G, x, y - 0.55, '+OIL', '#ffb347');
      sfx.oil();
      logEvent('Oil flask — lantern refilled');
    } else if (item.kind === 'heart') {
      G.lives = Math.min(TUNING.maxLives, G.lives + 1);
      floater(G, x, y - 0.55, '+1 LIFE', '#ff8aa0');
      burst(G, x, y, 16, '#ff8aa0', 2, 0.7);
      sfx.heart();
      logEvent('Heart — extra life');
    } else if (item.kind === 'breaker') {
      G.breakerCharges += 1;
      floater(G, x, y - 0.55, '+BREAKER', '#c9d6ea');
      sfx.key();
      logEvent('Wall breaker charge');
    } else if (item.kind === 'crumbs') {
      G.crumbsLeft += 8;
      floater(G, x, y - 0.55, '+8 CRUMBS', '#7fe8ff');
      sfx.crumb();
      logEvent('Breadcrumb bundle');
    } else if (item.kind === 'hourglass') {
      G.levelTime = Math.max(0, G.levelTime - 15);
      floater(G, x, y - 0.55, '-15 SECONDS', '#ffe9a8');
      sfx.hourglass();
      logEvent('Hourglass — time bends back');
    }
  }

  for (const trap of maze.traps) {
    if (trap.x !== x || trap.y !== y || trap.cooldown > 0) continue;
    if (trap.kind === 'spikes') {
      trap.cooldown = 2.6;
      sfx.spikes();
      if (hurtPlayer(G, 'Spike trap')) logEvent('Spike trap sprung');
    } else if (trap.kind === 'goo') {
      trap.cooldown = 1.2;
      G.player.slowT = 2.4;
      sfx.goo();
      floater(G, x, y - 0.55, 'SLOWED!', '#a8e88a');
      logEvent('Slow goo — boots stuck');
    } else if (trap.kind === 'bell') {
      trap.cooldown = 7;
      sfx.bell();
      for (const s of G.sentries) s.alertCell = { x, y };
      showCallout('ALARM BELL!', 'Every hunter heard that', '#ffb347', 1.8);
      logEvent('Alarm bell rung — hunters coming');
    }
  }

  if (x === maze.exit.x && y === maze.exit.y) {
    if (G.exitOpen) levelClear();
    else if (G.lockedMsgCd <= 0) {
      G.lockedMsgCd = 2.5;
      floater(G, x, y - 0.9, 'LOCKED — FIND THE KEYS', '#ffb3b3');
      sfx.denied();
    }
  }
  updateObjectives();
};

// ---------- level flow ----------
function loadLevel(index, seedOverride = null) {
  G.levelIndex = index;
  G.def = LEVELS[index];
  const seed = seedOverride ?? (G.runSeed + index * 7919);
  G.maze = generateLevel(G.def, seed);
  G.player = createPlayer(G.maze.start);
  G.sentries = createSentries(G.maze);
  G.explored = new Uint8Array(G.maze.w * G.maze.h);
  G.particles = [];
  G.rings = [];
  G.floaters = [];
  G.breadcrumbs = [];
  G.pathTrail = [{ ...G.maze.start }];
  G.gemsGot = 0;
  G.keysGot = 0;
  G.exitOpen = false;
  G.moves = 0;
  G.levelTime = 0;
  G.damageThisLevel = false;
  G.compassT = 0;
  G.compassCd = 0;
  G.compassTarget = null;
  G.callout = null;
  G.shake = 0;
  G.flashFx = 0;
  G.oilWarned = false;
  G.oil = Math.max(G.oil, 72);
  const gemTarget = Math.ceil(G.maze.gems.length * 0.6);
  G.objectives = [
    { label: '', done: false, main: true },
    { label: `Collect ${gemTarget} gems`, done: false, target: gemTarget },
    { label: 'Take no damage', done: false },
    { label: `Beat par ${formatTime(G.maze.parTime)}`, done: false },
  ];
  G.log = [];
  revealAround(G.maze.start.x, G.maze.start.y);
  updateObjectives();
  snapCamera();
  startAmbience(G.def.zone);
  statusEl.textContent = `Level ${index + 1}: ${G.def.name}. ${G.def.whatsNew}`;
}

function startRun() {
  G.runSeed = (Math.random() * 900000 + 1000) | 0;
  G.score = 0;
  G.lives = TUNING.startLives;
  G.oil = 100;
  G.crumbsLeft = TUNING.startBreadcrumbs;
  G.breakerCharges = TUNING.startBreakerCharges;
  G.totalTime = 0; G.totalMoves = 0; G.totalGems = 0; G.totalKeys = 0;
  G.levelsCleared = 0; G.damageTaken = 0;
  G.stunnedTotal = 0; G.wallsBrokenTotal = 0;
  G.fullLog = [];
  G.results = null;
  G.paused = false;
  loadLevel(0);
  G.screen = 'card';
  G.cardT = 0;
}

function levelClear() {
  const timeBonus = Math.max(0, Math.round((G.maze.parTime - G.levelTime) * 10));
  let bonus = TUNING.clearScore + timeBonus;
  const notes = [];
  if (!G.damageThisLevel) {
    bonus += TUNING.noDamageBonus;
    G.objectives[2].done = true;
    notes.push('no damage');
  }
  if (G.levelTime <= G.maze.parTime) {
    G.objectives[3].done = true;
    notes.push('beat par');
  }
  for (const obj of G.objectives.slice(1)) {
    if (obj.done) bonus += TUNING.objectiveBonus;
  }
  G.objectives[0].done = true;
  G.score += bonus;
  G.levelsCleared += 1;
  G.totalTime += G.levelTime;
  G.totalMoves += G.moves;
  G.totalGems += G.gemsGot;
  G.totalKeys += G.keysGot;
  logEvent(`Level cleared +${bonus}${notes.length ? ` (${notes.join(', ')})` : ''}`);
  sfx.levelClear();
  burst(G, G.player.px, G.player.py, 60, '#ffd76a', 3.8, 1.3);
  burst(G, G.player.px, G.player.py, 34, '#8fe388', 3, 1.1);
  ringFx(G, G.player.px, G.player.py, 3, '#ffd76a');
  showCallout('LEVEL CLEAR!', `+${bonus} — ${formatTime(G.levelTime)} · ${G.moves} moves`, '#8fe388', 2.4);
  G.screen = 'clear';
  G.clearT = 0;
  G.crumbsLeft += 3;
}

function finishRun(escaped) {
  if (!escaped) {
    G.totalTime += G.levelTime;
    G.totalMoves += G.moves;
    G.totalGems += G.gemsGot;
    G.totalKeys += G.keysGot;
  }
  const score = G.score;
  let grade = 'C';
  if (escaped && score >= 14000) grade = 'S';
  else if (escaped || score >= 10000) grade = 'A';
  else if (score >= 6000 || G.levelsCleared >= 6) grade = 'B';
  const newBest = score > G.best;
  if (newBest) { G.best = score; saveBest(); }
  G.results = {
    escaped, grade, score, newBest,
    time: G.totalTime, moves: G.totalMoves, gems: G.totalGems,
    keys: G.totalKeys, damage: G.damageTaken,
    levelsCleared: G.levelsCleared,
    stunned: G.stunnedTotal, wallsBroken: G.wallsBrokenTotal,
  };
  logEvent(escaped ? 'Escaped the labyrinth' : 'The lantern went out');
  if (escaped) sfx.victory(); else sfx.gameOver();
  stopAmbience();
  G.screen = 'results';
  statusEl.textContent = escaped ? 'You escaped the labyrinth.' : 'The dark keeps you.';
}

G.gameOver = () => finishRun(false);

// ---------- camera ----------
function cameraTarget() {
  const view = LAYOUT.maze;
  const mazePxW = (G.maze.w * 2 + 1) * TILE;
  const mazePxH = (G.maze.h * 2 + 1) * TILE;
  let tx = cellToWorldX(G.player.px) - view.w / 2;
  let ty = cellToWorldY(G.player.py) - view.h / 2;
  tx = mazePxW <= view.w ? (mazePxW - view.w) / 2 : Math.max(0, Math.min(mazePxW - view.w, tx));
  ty = mazePxH <= view.h ? (mazePxH - view.h) / 2 : Math.max(0, Math.min(mazePxH - view.h, ty));
  return { x: tx, y: ty };
}
function snapCamera() {
  const t = cameraTarget();
  G.cam.x = t.x; G.cam.y = t.y;
}
function updateCamera(dt) {
  const t = cameraTarget();
  const k = 1 - Math.exp(-dt * 5.5);
  G.cam.x += (t.x - G.cam.x) * k;
  G.cam.y += (t.y - G.cam.y) * k;
}

// ---------- input ----------
const heldDirs = [];
let clickDir = null;
const KEY_DIRS = {
  ArrowUp: 'N', KeyW: 'N', ArrowDown: 'S', KeyS: 'S',
  ArrowLeft: 'W', KeyA: 'W', ArrowRight: 'E', KeyD: 'E',
};

function heldDir() {
  return heldDirs.length > 0 ? heldDirs[heldDirs.length - 1] : clickDir;
}

function descend() {
  if (G.screen === 'card') {
    G.screen = 'play';
    sfx.click();
  }
}

window.addEventListener('keydown', (e) => {
  initAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  const dir = KEY_DIRS[e.code];
  if (dir && !heldDirs.includes(dir)) heldDirs.push(dir);
  if (dir) clickDir = null;

  if (e.code === 'KeyM') { setMuted(!isMuted()); return; }
  if (G.screen === 'title') {
    if (e.code === 'Enter' || e.code === 'Space') startRun();
    return;
  }
  if (G.screen === 'results') {
    if (e.code === 'Enter') startRun();
    if (e.code === 'Escape') { G.screen = 'title'; stopAmbience(); }
    return;
  }
  if (G.screen === 'card') {
    if (e.code === 'Enter' || e.code === 'Space') descend();
    return;
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (G.screen === 'play') G.paused = !G.paused;
    return;
  }
  if (G.screen !== 'play' || G.paused) return;
  if (e.code === 'KeyQ' || e.code === 'Digit1') TOOLS[0].use(G);
  else if (e.code === 'KeyE' || e.code === 'Digit2') TOOLS[1].use(G);
  else if (e.code === 'Space' || e.code === 'Digit3') TOOLS[2].use(G);
  else if (e.code === 'KeyF' || e.code === 'Digit4') TOOLS[3].use(G);
});

window.addEventListener('keyup', (e) => {
  const dir = KEY_DIRS[e.code];
  if (dir) {
    const i = heldDirs.indexOf(dir);
    if (i >= 0) heldDirs.splice(i, 1);
  }
});

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * 1280,
    y: ((e.clientY - rect.top) / rect.height) * 720,
  };
}

canvas.addEventListener('mousemove', (e) => { G.mouse = canvasPos(e); });
canvas.addEventListener('click', (e) => {
  initAudio();
  const pos = canvasPos(e);
  G.mouse = pos;
  for (const b of G.buttons) {
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
      sfx.click();
      if (b.action === 'start' || b.action === 'restart') startRun();
      else if (b.action === 'menu') { G.screen = 'title'; stopAmbience(); }
      return;
    }
  }
  if (G.screen === 'card') { descend(); return; }
  if (G.screen === 'play' && !G.paused) {
    // Click-to-move: head in the dominant direction of the click.
    const view = LAYOUT.maze;
    if (pos.x >= view.x && pos.x <= view.x + view.w && pos.y >= view.y && pos.y <= view.y + view.h) {
      const px = view.x + (cellToWorldX(G.player.px) - G.cam.x);
      const py = view.y + (cellToWorldY(G.player.py) - G.cam.y);
      const dx = pos.x - px, dy = pos.y - py;
      clickDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'E' : 'W') : (dy > 0 ? 'S' : 'N');
    }
  }
});

// ---------- frame loop ----------
let lastTs = performance.now();
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (ts - lastTs) / 1000);
  lastTs = ts;
  G.time += dt;
  G.buttons = [];

  if (G.callout) {
    G.callout.t += dt;
    if (G.callout.t >= G.callout.dur) G.callout = null;
  }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 1.6);
  if (G.flashFx > 0) G.flashFx = Math.max(0, G.flashFx - dt);
  if (G.bumpCooldown > 0) G.bumpCooldown -= dt;
  if (G.alertCalloutCd > 0) G.alertCalloutCd -= dt;
  if (G.lockedMsgCd > 0) G.lockedMsgCd -= dt;

  if (G.screen === 'card') {
    G.cardT += dt;
    updateParticles(G, dt);
    if (G.cardT >= 3.4) descend();
  } else if (G.screen === 'play' && !G.paused) {
    G.levelTime += dt;
    if (G.compassT > 0) G.compassT -= dt;
    if (G.compassCd > 0) G.compassCd -= dt;
    for (const trap of G.maze.traps) if (trap.cooldown > 0) trap.cooldown -= dt;
    updatePlayer(G, dt, heldDir());
    if (G.screen === 'play') updateSentries(G, dt);
    updateCamera(dt);
    updateParticles(G, dt);
  } else if (G.screen === 'clear') {
    G.clearT += dt;
    updateParticles(G, dt);
    updateCamera(dt);
    if (G.clearT >= 2.2) {
      if (G.levelIndex >= LEVELS.length - 1) finishRun(true);
      else {
        loadLevel(G.levelIndex + 1);
        G.screen = 'card';
        G.cardT = 0;
      }
    }
  }

  if (G.screen === 'title') drawTitle(ctx, G);
  else if (G.screen === 'results') drawResults(ctx, G);
  else {
    drawWorld(ctx, G);
    drawHUD(ctx, G);
    if (G.screen === 'card') drawLevelCard(ctx, G);
  }
}
requestAnimationFrame(frame);

// ---------- screenshot staging (deterministic scenes, real game state) ----------
function stageBase(levelIndex, seed) {
  G.runSeed = seed;
  G.score = 0; G.lives = TUNING.startLives; G.oil = 100;
  G.crumbsLeft = TUNING.startBreadcrumbs;
  G.breakerCharges = TUNING.startBreakerCharges;
  G.totalTime = 0; G.totalMoves = 0; G.totalGems = 0; G.totalKeys = 0;
  G.levelsCleared = levelIndex; G.damageTaken = 0;
  G.stunnedTotal = 0; G.wallsBrokenTotal = 0;
  G.fullLog = [];
  G.paused = false;
  loadLevel(levelIndex, seed);
  G.screen = 'play';
}

function placePlayer(cell, facing = 'E') {
  const p = G.player;
  p.cx = p.tx = cell.x; p.cy = p.ty = cell.y;
  p.px = cell.x; p.py = cell.y; p.t = 0; p.moving = false;
  p.dir = facing; p.facing = facing;
  revealAround(cell.x, cell.y);
}

function revealPath(path, radius = TUNING.revealRadius) {
  for (const c of path) revealAround(c.x, c.y, radius);
}

function collectSomeGems(fraction) {
  const gems = G.maze.gems;
  const target = Math.floor(gems.length * fraction);
  gems.forEach((gem, i) => { gem.taken = i < target; });
  G.gemsGot = target;
  if (G.objectives[1] && G.gemsGot >= G.objectives[1].target) G.objectives[1].done = true;
}

function prewarm(seconds = 2.6) {
  const steps = Math.floor(seconds * 30);
  for (let i = 0; i < steps; i++) {
    G.time += 1 / 30;
    updateParticles(G, 1 / 30);
  }
}

function stageCover(seed = 1411) {
  stageBase(2, seed); // Level 3 — The Bell Vault (Ember Halls)
  const maze = G.maze;
  const path = findPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y);
  const playerCell = path[Math.max(0, path.length - 7)];
  // both keys earned, exit open
  maze.keys.forEach((k) => { k.taken = true; });
  G.keysGot = maze.keys.length;
  G.exitOpen = true;
  collectSomeGems(0.62);
  placePlayer(playerCell, 'E');
  revealPath(path.slice(0, path.length - 5), 2.3);
  revealAround(maze.exit.x, maze.exit.y, 3.0);
  // warden chasing two cells behind, another closing from the side
  const behind = path[Math.max(0, path.length - 11)];
  const wardens = G.sentries.filter((s) => s.kind === 'warden');
  if (wardens[0]) {
    Object.assign(wardens[0], {
      cx: behind.x, cy: behind.y, tx: behind.x, ty: behind.y,
      px: behind.x, py: behind.y, state: 'chase', dir: 'E', path: [],
    });
  }
  if (wardens[1]) {
    const side = path[Math.max(0, path.length - 15)];
    Object.assign(wardens[1], {
      cx: side.x, cy: side.y, tx: side.x, ty: side.y,
      px: side.x, py: side.y, state: 'chase', dir: 'E', path: [],
    });
  }
  // breadcrumb trail along the route walked
  G.breadcrumbs = path.filter((_, i) => i % 4 === 2).slice(-7).map((c) => ({ x: c.x, y: c.y }));
  G.crumbsLeft = 7;
  G.oil = 78; G.lives = 3; G.score = 4250;
  G.levelTime = 84; G.moves = 96;
  G.log = [
    { t: '0:31', text: 'Brass Key found (1/2)' },
    { t: '0:52', text: 'Warden spotted you' },
    { t: '1:08', text: 'Silver Key found (2/2)' },
    { t: '1:08', text: 'Exit portal open' },
    { t: '1:19', text: 'Compass pulse' },
    { t: '1:24', text: 'Warden is closing in' },
  ];
  updateObjectives();
  snapCamera();
  burst(G, maze.exit.x, maze.exit.y, 26, '#ffd76a', 2.6, 1.1);
  prewarm();
  showCallout('EXIT OPEN!', 'The golden portal is open — run!', '#ffd76a', 3);
  G.callout.t = 0.55;
}

function stageCrystal(seed = 7165) {
  stageBase(6, seed); // Level 7 — Crystal Deep
  const maze = G.maze;
  const keyPath = findPath(maze, maze.start.x, maze.start.y, maze.keys[1].x, maze.keys[1].y);
  const playerCell = keyPath[Math.max(0, keyPath.length - 6)];
  maze.keys[0].taken = true;
  G.keysGot = 1;
  collectSomeGems(0.5);
  placePlayer(playerCell, 'E');
  revealPath(keyPath.slice(0, keyPath.length - 4));
  revealAround(maze.keys[1].x, maze.keys[1].y, 3);
  // compass pointing at the remaining key
  G.compassT = 2.6;
  G.compassCd = 8;
  G.compassTarget = maze.keys[1];
  G.breadcrumbs = keyPath.filter((_, i) => i % 3 === 1).slice(-8).map((c) => ({ x: c.x, y: c.y }));
  G.crumbsLeft = 6;
  // stalker behind, wraith drifting in through the wall ahead-side
  const stalker = G.sentries.find((s) => s.kind === 'stalker');
  if (stalker) {
    const behind = keyPath[Math.max(0, keyPath.length - 12)];
    Object.assign(stalker, {
      cx: behind.x, cy: behind.y, tx: behind.x, ty: behind.y,
      px: behind.x, py: behind.y, state: 'hunt', dir: 'E', path: [],
    });
  }
  const wraith = G.sentries.find((s) => s.kind === 'wraith');
  if (wraith) {
    Object.assign(wraith, {
      px: playerCell.x + 2.6, py: playerCell.y - 2.2,
      cx: playerCell.x + 3, cy: playerCell.y - 2,
      tx: playerCell.x + 3, ty: playerCell.y - 2, dir: 'W',
    });
  }
  const warden = G.sentries.find((s) => s.kind === 'warden');
  if (warden) {
    const spot = keyPath[Math.max(0, keyPath.length - 15)];
    Object.assign(warden, {
      cx: spot.x, cy: spot.y, tx: spot.x, ty: spot.y,
      px: spot.x, py: spot.y, state: 'patrol', dir: 'E', path: [],
    });
  }
  G.oil = 64; G.lives = 2; G.score = 7860;
  G.levelTime = 112; G.moves = 143;
  G.damageThisLevel = true;
  G.log = [
    { t: '0:44', text: 'Brass Key found (1/2)' },
    { t: '1:02', text: 'Wraith drifted through a wall' },
    { t: '1:21', text: 'Stalker hit you — 2 lives left' },
    { t: '1:38', text: 'Lantern flash stunned 1 hunter' },
    { t: '1:47', text: 'Compass pulse' },
    { t: '1:52', text: 'Stalker has your scent' },
  ];
  updateObjectives();
  snapCamera();
  prewarm();
  showCallout('STALKER NEAR!', 'It has your scent — break away', '#ffb3b3', 3);
  G.callout.t = 0.55;
}

function stageVoid(seed = 4836) {
  stageBase(8, seed); // Level 9 — Void Below
  const maze = G.maze;
  // stand near a trap cluster so spikes/goo/bell read in frame
  let playerCell = null;
  let bestScore = -1;
  for (const trap of maze.traps) {
    const near = maze.traps.filter((t) => Math.hypot(t.x - trap.x, t.y - trap.y) <= 5).length;
    const distStart = Math.abs(trap.x - maze.start.x) + Math.abs(trap.y - maze.start.y);
    const score = near * 10 + Math.min(distStart, 18);
    if (score > bestScore) { bestScore = score; playerCell = { x: trap.x, y: trap.y }; }
  }
  const path = findPath(maze, maze.start.x, maze.start.y, playerCell.x, playerCell.y) || [playerCell];
  maze.keys[0].taken = true;
  maze.keys[1].taken = true;
  G.keysGot = 2;
  collectSomeGems(0.68);
  placePlayer(playerCell, 'E');
  revealPath(path);
  revealAround(playerCell.x, playerCell.y, 5.2);
  revealAround(maze.keys[2].x, maze.keys[2].y, 3);
  // two hunters caught in the lantern flash, stars circling
  const hunters = G.sentries.slice(0, 3);
  const spots = [
    { x: playerCell.x - 2.6, y: playerCell.y - 1.9 },
    { x: playerCell.x - 2.4, y: playerCell.y + 1.2 },
    { x: playerCell.x + 3.4, y: playerCell.y + 2.4 },
  ];
  hunters.forEach((s, i) => {
    Object.assign(s, {
      px: spots[i].x, py: spots[i].y,
      cx: Math.round(spots[i].x), cy: Math.round(spots[i].y),
      tx: Math.round(spots[i].x), ty: Math.round(spots[i].y),
      stunT: i < 2 ? 3.1 : 0, dir: i === 1 ? 'E' : 'W', path: [],
      state: s.kind === 'stalker' ? 'hunt' : 'chase',
    });
  });
  G.breadcrumbs = path.filter((_, i) => i % 4 === 1).slice(-6).map((c) => ({ x: c.x, y: c.y }));
  G.crumbsLeft = 4;
  G.breakerCharges = 1;
  G.oil = 17; G.lives = 3; G.score = 11240;
  G.levelTime = 156; G.moves = 201;
  G.log = [
    { t: '1:12', text: 'Silver Key found (2/3)' },
    { t: '1:47', text: 'Alarm bell rung — hunters coming' },
    { t: '2:05', text: 'Wall smashed open' },
    { t: '2:21', text: 'Lantern oil low' },
    { t: '2:33', text: 'Lantern flash stunned 2 hunters' },
    { t: '2:36', text: 'Crystal Key still hidden' },
  ];
  updateObjectives();
  snapCamera();
  ringFx(G, playerCell.x, playerCell.y, 3.6, '#ffe9a8');
  burst(G, playerCell.x, playerCell.y, 34, '#ffe9a8', 3.6, 0.9);
  G.flashFx = 0.32;
  prewarm(1.1);
  G.flashFx = 0.30; // keep the flash glow in frame
  showCallout('OIL LOW!', 'Find a brazier or an oil flask', '#ffb347', 3);
  G.callout.t = 0.55;
}

function stageResults() {
  stageBase(9, 7817); // Level 10 — Lanternfall, for THE ESCAPE map
  const maze = G.maze;
  // trace an honest route: start -> each key -> exit, with the walked cells
  const trail = [{ ...maze.start }];
  let cursor = maze.start;
  for (const key of [...maze.keys, maze.exit]) {
    const leg = findPath(maze, cursor.x, cursor.y, key.x, key.y) || [];
    for (const c of leg.slice(1)) trail.push({ x: c.x, y: c.y });
    cursor = key;
  }
  G.pathTrail = trail;
  maze.keys.forEach((k) => { k.taken = true; });
  G.keysGot = maze.keys.length;
  G.exitOpen = true;
  G.score = 15230;
  G.best = 12840;
  G.levelsCleared = 10;
  G.totalTime = 877; G.totalMoves = 1842; G.totalGems = 164;
  G.totalKeys = 22; G.damageTaken = 3;
  G.stunnedTotal = 17; G.wallsBrokenTotal = 6;
  G.fullLog = [
    { t: '0:31', text: 'L1 Brass Key found (1/1)' },
    { t: '1:04', text: 'L1 Level cleared +940 (no damage)' },
    { t: '2:18', text: 'L3 Exit portal open' },
    { t: '3:02', text: 'L3 Warden hit you — 2 lives left' },
    { t: '4:47', text: 'L5 Stalker has your scent' },
    { t: '5:31', text: 'L5 Lantern flash stunned 2 hunters' },
    { t: '7:09', text: 'L7 Wraith drifted through a wall' },
    { t: '8:26', text: 'L8 Wall smashed open' },
    { t: '10:14', text: 'L9 Alarm bell rung — hunters coming' },
    { t: '11:58', text: 'L9 Level cleared +1,120 (beat par)' },
    { t: '13:41', text: 'L10 Crystal Key found (3/3)' },
    { t: '14:37', text: 'L10 Escaped the labyrinth' },
  ];
  G.results = {
    escaped: true, grade: 'S', score: 15230, newBest: true,
    time: 877, moves: 1842, gems: 164, keys: 22, damage: 3,
    levelsCleared: 10, stunned: 17, wallsBroken: 6,
  };
  G.screen = 'results';
}

const STAGES = { cover: stageCover, crystal: stageCrystal, void: stageVoid, results: stageResults };
window.__stage = (name, seed) => { if (STAGES[name]) STAGES[name](seed); };
window.__game = G;
window.__lanternfall = { G, startRun, loadLevel, TOOLS };

const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam && STAGES[shotParam]) STAGES[shotParam]();
