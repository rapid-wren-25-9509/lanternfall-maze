// LANTERNFALL main: game state, input, the frame loop, level flow across
// the four modes, event handling (sounds, callouts, run log), boss
// phases, shrine dilemmas, charms, medals, escape streaks, the ghost
// rival, shifting gates, portal pairs, and the screenshot staging hooks.

import { LAYOUT, TILE, CELL, LEVELS, KEY_NAMES, KEY_COLORS, TUNING, formatTime } from './config.js';
import { generateLevel, findPath, bfsDistances, cellIndex } from './maze-gen.js';
import { createPlayer, updatePlayer, hurtPlayer, TOOLS } from './player.js';
import { createSentries, makeSentry, updateSentries, SENTRY_NAMES, nearestSentry } from './sentries.js';
import { drawWorld, updateParticles, burst, ringFx, floater, cellToWorldX, cellToWorldY } from './render.js';
import { drawHUD } from './hud.js';
import { drawTitle, drawLevelCard, drawResults } from './screens.js';
import { initAudio, setMuted, isMuted, sfx, startAmbience, stopAmbience } from './audio.js';
import { CHARMS, CHARM_BY_ID, hasCharm } from './charms.js';
import { MEDALS, MEDAL_BY_ID } from './medals.js';
import { bossForZone } from './bosses.js';
import { dilemmaFor } from './shrines.js';
import { MODES, defForStage, levelIndexForStage, modeStageCount, seedForStage } from './modes.js';
import { updateGates, gateCountdown, gateOnEdge, gateBlocked, portalAt, portalPair } from './gates.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const G = {
  screen: 'title', paused: false, time: 0,
  mode: 'campaign', stage: 0, whatsNew: '',
  gateClock: 0, portalCd: 0, portalUses: 0, gateSlips: 0,
  levelIndex: 0, def: LEVELS[0], maze: null, player: null, sentries: [],
  explored: new Uint8Array(0), cam: { x: 0, y: 0 },
  particles: [], rings: [], floaters: [], torchSpots: [],
  oil: 100, lives: TUNING.startLives, score: 0,
  gemsGot: 0, keysGot: 0, exitOpen: false, moves: 0, levelTime: 0,
  objectives: [], log: [], fullLog: [], callout: null,
  shake: 0, flashFx: 0, compassT: 0, compassCd: 0, compassTarget: null,
  breadcrumbs: [], crumbsLeft: TUNING.startBreadcrumbs,
  breakerCharges: TUNING.startBreakerCharges,
  toolCharges: {
    leap: TUNING.startLeapCharges, smoke: TUNING.startSmokeCharges,
    echo: TUNING.startEchoCharges, slick: TUNING.startSlickCharges,
  },
  toolCd: { leap: 0, smoke: 0, echo: 0, slick: 0 },
  smokeT: 0, echoT: 0, slicks: [],
  charms: [], medals: [], toasts: [], toolsUsed: new Set(),
  bossDef: null, shrineModal: null, rival: null, playerProgress: 0,
  streakT: 0, streakCount: 0, bestStreak: 0, nearMissTotal: 0,
  firefliesGot: 0, firefliesTotal: 0,
  comboCount: 0, comboMult: 1, comboT: 0, bestComboMult: 1,
  bossStuns: 0, shrineChoices: 0, crumbsDroppedTotal: 0,
  secondWindUsed: false,
  sentrySpeedMul: 1, wardenSpeedMul: 1, oilDrainMul: 1, speedMul: 1, lightMul: 1,
  zoneTimes: [0, 0, 0, 0, 0, 0],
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

function pushToast(toast) {
  G.toasts.push({ t: 0, dur: 3.6, ...toast });
  if (G.toasts.length > 3) G.toasts.shift();
}

// Combo multiplier: gems, keys, near misses and freed fireflies chain
// inside a 4-second window — x2 at 3 chain, x3 at 6, x5 at 10. The
// floater shows the real multiplied score ("+250 x5").
function comboScore(base, x, y, color = '#ffe9a8') {
  G.comboCount = G.comboT > 0 ? G.comboCount + 1 : 1;
  G.comboT = TUNING.comboWindow;
  G.comboMult = G.comboCount >= 10 ? 5
    : G.comboCount >= 6 ? 3
    : G.comboCount >= 3 ? 2 : 1;
  G.bestComboMult = Math.max(G.bestComboMult, G.comboMult);
  if (G.comboMult >= 5) awardMedal('combo-king');
  const added = Math.round(base * G.comboMult);
  G.score += added;
  floater(G, x, y, G.comboMult > 1 ? `+${added} ×${G.comboMult}` : `+${added}`,
    G.comboMult >= 5 ? '#ffd76a' : color);
  return added;
}

function breakCombo() {
  G.comboCount = 0;
  G.comboMult = 1;
  G.comboT = 0;
}

// Medals land live: score, toast, log, jingle — once each per run.
function awardMedal(id) {
  if (G.medals.includes(id)) return;
  const medal = MEDAL_BY_ID[id];
  if (!medal) return;
  G.medals.push(id);
  G.score += TUNING.medalScore;
  sfx.medal();
  pushToast({
    title: `MEDAL — ${medal.name}`,
    sub: `${medal.desc} · +${TUNING.medalScore}`,
    color: medal.color, medal,
  });
  logEvent(`Medal earned: ${medal.name}`);
}

function checkToolboxMedal() {
  if (G.toolsUsed.size >= 8) awardMedal('toolbox');
}

// Grant a charm relic with its immediate effects; duplicates melt to score.
function grantCharm(id, source = 'found') {
  const charm = CHARM_BY_ID[id];
  if (!charm) return false;
  if (G.charms.includes(id)) {
    G.score += 400;
    floater(G, G.player.px, G.player.py - 0.9, `${charm.name} melts +400`, '#ffe9a8');
    logEvent(`Duplicate charm melted: ${charm.name}`);
    return false;
  }
  G.charms.push(id);
  sfx.charm();
  burst(G, G.player.px, G.player.py, 26, charm.color, 2.6, 0.9);
  ringFx(G, G.player.px, G.player.py, 1.8, charm.color);
  if (id === 'iron-heart') G.lives = Math.min(TUNING.maxLives + 1, G.lives + 1);
  if (id === 'miser-knot') {
    G.breakerCharges += 1;
    G.crumbsLeft += 4;
    for (const k of Object.keys(G.toolCharges)) G.toolCharges[k] += 1;
  }
  pushToast({
    title: `CHARM — ${charm.name}`,
    sub: charm.desc,
    color: charm.color, charm,
  });
  logEvent(`Charm ${source}: ${charm.name}`);
  if (G.charms.length >= 4) awardMedal('charm-collector');
  return true;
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
      checkToolboxMedal();
      G.compassTarget = G.maze.keys.find((k) => !k.taken) || G.maze.exit;
      logEvent('Compass pulse');
      break;
    case 'crumb':
      sfx.crumb();
      if (G.crumbsDroppedTotal >= 10) awardMedal('trailblazer');
      checkToolboxMedal();
      break;
    case 'breaker':
      sfx.breaker();
      G._layerDirty = true;
      G.wallsBrokenTotal += 1;
      if (G.wallsBrokenTotal >= 3) awardMedal('breacher');
      checkToolboxMedal();
      logEvent('Wall smashed open');
      showCallout('WALL BREACHED!', 'The crash draws every hunter near', '#ffb347', 1.7);
      break;
    case 'flash':
      sfx.flash();
      checkToolboxMedal();
      if (data.stunned > 0) {
        G.stunnedTotal += data.stunned;
        if (data.stunned >= 3) awardMedal('flash-master');
        logEvent(`Lantern flash stunned ${data.stunned} hunter${data.stunned > 1 ? 's' : ''}`);
        if (!G._bossFlashCallout) {
          showCallout('LANTERN FLASH!', `${data.stunned} hunter${data.stunned > 1 ? 's' : ''} stunned — move!`, '#fff3c4', 1.7);
        }
      }
      G._bossFlashCallout = false;
      break;
    case 'bossFlash': {
      const boss = data.boss;
      G.bossStuns += 1;
      awardMedal('boss-stunner');
      G._bossFlashCallout = true;
      sfx.boss();
      G.shake = Math.max(G.shake, 0.5);
      burst(G, boss.px, boss.py, 40, '#ffd76a', 3.4, 1);
      if (boss.guard <= 0 && !boss.banished) {
        boss.banished = true;
        boss.stunT = 999;
        G.score += TUNING.bossBanishScore;
        awardMedal('boss-banisher');
        burst(G, boss.px, boss.py, 80, '#ffe9a8', 4.2, 1.4);
        ringFx(G, boss.px, boss.py, 3.4, '#ffd76a');
        showCallout('BOSS BANISHED!', `${G.bossDef.name} dissolves · +${TUNING.bossBanishScore}`, '#ffd76a', 2.8);
        logEvent(`Boss banished: ${G.bossDef.name}`);
      } else {
        boss.bossPhase = Math.min(3, boss.bossPhase + 1);
        showCallout('BOSS STUNNED!', `Guard cracked — phase ${boss.bossPhase}, it calls a stalker!`, '#ffb3b3', 2.2);
        logEvent(`Boss guard cracked (phase ${boss.bossPhase})`);
        if (boss.summons < 2) {
          boss.summons += 1;
          const spot = { x: Math.round(boss.px), y: Math.round(boss.py), kind: 'stalker' };
          const summoned = makeSentry(spot, G.sentries.length);
          summoned.alertCell = { x: G.player.cx, y: G.player.cy };
          G.sentries.push(summoned);
          burst(G, boss.px, boss.py, 26, '#b18cff', 2.6, 0.8);
        }
      }
      break;
    }
    case 'leap':
      sfx.leap();
      checkToolboxMedal();
      logEvent('Leap boots — airborne!');
      break;
    case 'smoke':
      sfx.smoke();
      checkToolboxMedal();
      showCallout('SMOKE VEIL!', 'Invisible for 4 seconds — slip away', '#c9d6ea', 1.8);
      logEvent('Smoke veil — hunters blinded');
      break;
    case 'echo':
      sfx.echo();
      checkToolboxMedal();
      showCallout('ECHO BELL!', 'Keys, traps and shrines lit on the map', '#7fe8ff', 1.9);
      logEvent('Echo bell rung');
      break;
    case 'slick':
      sfx.slick();
      checkToolboxMedal();
      logEvent('Oil slick poured');
      break;
    case 'slicked':
      floater(G, G.player.px, G.player.py - 1.1, 'HUNTER SLICKED!', '#ffb347');
      break;
    case 'secondWind':
      showCallout('SECOND WIND!', 'The charm refuses your death — run!', '#8fe388', 2.2);
      logEvent('Second Wind saved the keeper');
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
      G.streakCount = 0;
      G.streakT = 0;
      breakCombo();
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
  revealAround(x, y, TUNING.revealRadius * (hasCharm(G, 'echo-ear') ? 1.25 : 1));
  const maze = G.maze;

  for (const gem of maze.gems) {
    // Gem Magnet: gems in the neighbouring cells fly to the lantern.
    const inReach = gem.x === x && gem.y === y
      || (hasCharm(G, 'gem-magnet') && Math.abs(gem.x - x) + Math.abs(gem.y - y) === 1);
    if (!gem.taken && inReach) {
      gem.taken = true;
      G.gemsGot += 1;
      const value = Math.round(TUNING.gemScore * (hasCharm(G, 'greedy-eye') ? 1.5 : 1));
      comboScore(value, x, y - 0.55, '#6ee7ff');
      burst(G, x, y, 10, '#6ee7ff', 1.7, 0.55);
      sfx.gem();
      if (G.totalGems + G.gemsGot >= 40) awardMedal('gem-hoarder');
    }
  }

  for (const key of maze.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      G.keysGot += 1;
      comboScore(TUNING.keyScore + (hasCharm(G, 'golden-touch') ? 150 : 0), x, y - 0.8, '#ffd76a');
      burst(G, x, y, 30, '#ffd76a', 2.8, 0.9);
      ringFx(G, x, y, 1.7, '#ffd76a');
      awardMedal('first-light');
      logEvent(`${KEY_NAMES[key.id]} found (${G.keysGot}/${maze.keys.length})`);
      if (G.keysGot >= maze.keys.length) {
        G.exitOpen = true;
        awardMedal('portal-keeper');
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
      const refill = TUNING.oilPerFlask * (hasCharm(G, 'ember-heart') ? 1.6 : 1);
      G.oil = Math.min(100, G.oil + refill);
      floater(G, x, y - 0.55, '+OIL', '#ffb347');
      sfx.oil();
      logEvent('Oil flask — lantern refilled');
    } else if (item.kind === 'heart') {
      G.lives = Math.min(TUNING.maxLives + (hasCharm(G, 'iron-heart') ? 1 : 0), G.lives + 1);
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
    } else if (['leap', 'smoke', 'echo', 'slick'].includes(item.kind)) {
      G.toolCharges[item.kind] += 1;
      const names = { leap: '+LEAP BOOTS', smoke: '+SMOKE VEIL', echo: '+ECHO BELL', slick: '+OIL SLICK' };
      floater(G, x, y - 0.55, names[item.kind], '#a8e88a');
      burst(G, x, y, 14, '#a8e88a', 1.9, 0.6);
      sfx.key();
      logEvent(`Tool charge: ${item.kind}`);
    }
  }

  // Charm relic in its dead end.
  for (const spot of maze.charms || []) {
    if (!spot.taken && spot.x === x && spot.y === y) {
      spot.taken = true;
      grantCharm(spot.id, 'found');
      showCallout('CHARM FOUND!', `${CHARM_BY_ID[spot.id].name} — ${CHARM_BY_ID[spot.id].desc}`, '#ffe9a8', 2.2);
    }
  }

  // Caged firefly: freeing it adds a glowing follower orbiting the
  // keeper for the rest of the level, plus combo-multiplied score.
  for (const fly of maze.fireflies || []) {
    if (!fly.taken && fly.x === x && fly.y === y) {
      fly.taken = true;
      G.firefliesGot += 1;
      G.firefliesTotal += 1;
      comboScore(TUNING.fireflyScore, x, y - 0.85, '#d8ff8a');
      burst(G, x, y - 0.2, 26, '#d8ff8a', 2.4, 0.9);
      ringFx(G, x, y, 1.6, '#d8ff8a');
      sfx.charm();
      logEvent(`Firefly freed (${G.firefliesGot}/${maze.fireflies.length})`);
      if (G.firefliesGot >= maze.fireflies.length) {
        showCallout('ALL FIREFLIES FREE!', 'The whole swarm lights your way', '#d8ff8a', 2.2);
      }
    }
  }

  // Shrine altar: stepping up opens the dilemma modal (hunters freeze).
  for (const shrine of maze.shrines || []) {
    if (!shrine.used && shrine.x === x && shrine.y === y && !G.shrineModal) {
      shrine.used = true;
      G.shrineModal = {
        shrine,
        dilemma: dilemmaFor(maze.seed + shrine.x * 7 + shrine.y * 13, G.levelIndex),
      };
      sfx.shrine();
      burst(G, x, y - 0.4, 30, '#b18cff', 2.4, 0.9);
      ringFx(G, x, y, 2, '#b18cff');
      logEvent('A shrine offers a bargain');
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
      G.player.slowT = hasCharm(G, 'soft-boots') ? 0.9 : 2.4;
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

  // Gate slip: crossing a shifting gate in its last moments before the
  // bars fall pays a bonus (the previous trail cell names the edge).
  const prevCell = G.pathTrail[G.pathTrail.length - 2];
  if (prevCell && Math.abs(prevCell.x - x) + Math.abs(prevCell.y - y) === 1) {
    const dirName = x > prevCell.x ? 'E' : x < prevCell.x ? 'W' : y > prevCell.y ? 'S' : 'N';
    const gate = gateOnEdge(maze, prevCell.x, prevCell.y, dirName);
    if (gate && gate.open && gateCountdown(G) <= TUNING.gateSlipWindow) {
      G.gateSlips += 1;
      const base = TUNING.gateSlipScore * (hasCharm(G, 'gate-warden') ? 2 : 1);
      const value = comboScore(base, x, y - 0.9, '#8fe388');
      floater(G, x, y - 1.5, 'SLIPPED THROUGH!', '#8fe388');
      sfx.nearMiss();
      logEvent(`Slipped a closing gate +${value}`);
      if (G.gateSlips >= 3) awardMedal('gate-runner');
    }
  }

  // Portal pair: stepping in folds the keeper to the twin dead end.
  const portal = portalAt(maze, x, y);
  if (portal && G.portalCd <= 0 && G.screen === 'play') {
    const twin = portalPair(maze, portal);
    if (twin) {
      G.portalCd = hasCharm(G, 'portal-pearl') ? 0.8 : TUNING.portalCooldown;
      G.portalUses += 1;
      burst(G, x, y - 0.2, 34, portal.color === 'cyan' ? '#35e0ff' : '#ff5fd2', 3, 0.9);
      ringFx(G, x, y, 1.9, portal.color === 'cyan' ? '#35e0ff' : '#ff5fd2');
      const p = G.player;
      p.cx = p.tx = twin.x; p.cy = p.ty = twin.y;
      p.px = twin.x; p.py = twin.y; p.moving = false; p.t = 0;
      G.pathTrail.push({ x: twin.x, y: twin.y });
      revealAround(twin.x, twin.y, TUNING.revealRadius * 1.2);
      burst(G, twin.x, twin.y - 0.2, 34, twin.color === 'cyan' ? '#35e0ff' : '#ff5fd2', 3, 0.9);
      ringFx(G, twin.x, twin.y, 1.9, twin.color === 'cyan' ? '#35e0ff' : '#ff5fd2');
      const base = TUNING.portalScore * (hasCharm(G, 'portal-pearl') ? 2 : 1);
      comboScore(base, twin.x, twin.y - 0.9, twin.color === 'cyan' ? '#aef4ff' : '#ffd2f2');
      sfx.portal();
      showCallout('PORTAL!', 'Cyan ⇄ magenta — the maze folds in on itself',
        twin.color === 'cyan' ? '#aef4ff' : '#ffd2f2', 1.9);
      logEvent(`Portal fold (${portal.color} → ${twin.color})`);
      if (G.portalUses >= 3) awardMedal('portal-hopper');
      snapCamera();
      // Pickups/traps at the far end still trigger (cooldown stops bounce).
      G.onEnterCell(twin.x, twin.y);
      return;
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

// ---------- shrine dilemmas ----------
function chooseShrine(index) {
  const modal = G.shrineModal;
  if (!modal) return;
  const choice = modal.dilemma.choices[index];
  G.shrineModal = null;
  G.shrineChoices += 1;
  if (G.shrineChoices >= 3) awardMedal('shrine-devotee');
  const p = G.player;
  switch (choice.effect) {
    case 'oil-wardens':
      G.oil = 100;
      G.wardenSpeedMul *= 1.15;
      floater(G, p.px, p.py - 0.9, 'LANTERN FULL', '#ffb347');
      break;
    case 'heal-darken':
      G.lives = Math.min(TUNING.maxLives + (hasCharm(G, 'iron-heart') ? 1 : 0), G.lives + 1);
      G.explored.fill(0);
      revealAround(p.cx, p.cy);
      floater(G, p.px, p.py - 0.9, '+1 LIFE · MAP DARK', '#ff8aa0');
      break;
    case 'charm-stalker': {
      const missing = CHARMS.filter((c) => !G.charms.includes(c.id));
      if (missing.length) grantCharm(missing[Math.floor(Math.random() * missing.length)].id, 'granted by shrine');
      const summoned = makeSentry({ x: Math.min(G.maze.w - 1, p.cx + 6), y: p.cy, kind: 'stalker' }, G.sentries.length);
      G.sentries.push(summoned);
      showCallout('A STALKER JOINS!', 'The shrine collects its price', '#ffb3b3', 2);
      break;
    }
    case 'tools-oil':
      G.breakerCharges += 2;
      G.crumbsLeft += 6;
      for (const k of Object.keys(G.toolCharges)) G.toolCharges[k] += 2;
      G.oil = Math.max(0, G.oil - 30);
      floater(G, p.px, p.py - 0.9, '+2 ALL TOOLS · -30 OIL', '#a8e88a');
      break;
    case 'gold-hunters':
      G.score += 1200;
      G.sentrySpeedMul *= 1.1;
      burst(G, p.px, p.py, 44, '#ffd76a', 3.2, 1);
      floater(G, p.px, p.py - 0.9, '+1,200', '#ffd76a');
      break;
    case 'map-alert': {
      // Reveal half the maze (checker of explored cells), hunters converge.
      for (let i = 0; i < G.explored.length; i++) {
        const cx = i % G.maze.w, cy = Math.floor(i / G.maze.w);
        if ((cx + cy) % 2 === 0) G.explored[i] = 1;
      }
      for (const s of G.sentries) s.alertCell = { x: p.cx, y: p.cy };
      showCallout('THE MAP BLOOMS!', 'And every hunter heard it', '#7fe8ff', 2);
      break;
    }
    case 'breaker-traps':
      G.breakerCharges += 3;
      for (const trap of G.maze.traps) trap.cooldown = 0;
      floater(G, p.px, p.py - 0.9, '+3 BREAKERS · TRAPS ARMED', '#c9d6ea');
      break;
    case 'life-drain':
      G.lives = Math.min(TUNING.maxLives + (hasCharm(G, 'iron-heart') ? 1 : 0), G.lives + 1);
      G.oil = 100;
      G.oilDrainMul *= 1.4;
      floater(G, p.px, p.py - 0.9, '+1 LIFE · OIL BURNS FAST', '#ff8aa0');
      break;
    case 'speed-dark':
      G.speedMul *= 1.18;
      G.lightMul *= 0.78;
      floater(G, p.px, p.py - 0.9, 'SWIFT · DIM', '#a8e88a');
      break;
    case 'stun-score':
      for (const s of G.sentries) if (!s.banished) s.stunT = Math.max(s.stunT, 5);
      G.score = Math.max(0, G.score - 500);
      showCallout('HUNTERS FROZEN!', 'Five seconds — run! (-500)', '#fff3c4', 2);
      break;
    case 'echo-bell':
      G.echoT = TUNING.echoSeconds;
      for (const s of G.sentries) s.alertCell = { x: p.cx, y: p.cy };
      sfx.echo();
      sfx.bell();
      showCallout('ECHO + ALARM!', 'The map lights up — so do the hunters', '#7fe8ff', 2);
      break;
    case 'crumbs-rival':
      G.crumbsLeft += 8;
      G.toolCharges.leap += 2;
      if (G.rival && !G.rival.done) G.rival.dist = Math.min(G.rival.path.length - 1, G.rival.dist + 6);
      floater(G, p.px, p.py - 0.9, '+8 CRUMBS · RIVAL SURGES', '#7fe8ff');
      break;
    default: break;
  }
  sfx.shrine();
  burst(G, p.px, p.py, 30, '#b18cff', 2.6, 0.9);
  logEvent(`Shrine choice: ${choice.blessing} / ${choice.curse}`);
  statusEl.textContent = `Shrine: ${choice.blessing}. Curse: ${choice.curse}.`;
}
G.chooseShrine = chooseShrine;

// ---------- ghost rival + escape streak ----------
// The rival races the shortest route to the exit at a steady ghost pace.
function setupRival() {
  if (!G.def.rival) { G.rival = null; return; }
  const path = findPath(G.maze, G.maze.start.x, G.maze.start.y, G.maze.exit.x, G.maze.exit.y) || [G.maze.start];
  G.rival = {
    path, dist: 0, px: G.maze.start.x, py: G.maze.start.y,
    dir: 'E', progress: 0, done: false,
    speed: Math.max(1.15, (path.length - 1) / Math.max(30, G.maze.parTime * 1.25)),
  };
}

function updateRival(dt) {
  const rival = G.rival;
  // Player progress: keys gathered plus closing distance to the exit.
  const distField = bfsDistances(G.maze, G.maze.exit.x, G.maze.exit.y);
  const myDist = distField[cellIndex(G.maze, G.player.cx, G.player.cy)];
  const startDist = Math.max(1, distField[cellIndex(G.maze, G.maze.start.x, G.maze.start.y)]);
  const keyFrac = G.maze.keys.length ? G.keysGot / G.maze.keys.length : 1;
  G.playerProgress = Math.max(0, Math.min(1,
    keyFrac * 0.55 + (1 - Math.max(0, myDist) / startDist) * 0.45));
  if (!rival || rival.done) return;
  rival.dist += rival.speed * dt;
  const total = Math.max(1, rival.path.length - 1);
  rival.progress = Math.min(1, rival.dist / total);
  const i = Math.min(total - 1, Math.floor(rival.dist));
  const a = rival.path[i];
  const b = rival.path[Math.min(rival.path.length - 1, i + 1)];
  const k = Math.min(1, rival.dist - i);
  rival.px = a.x + (b.x - a.x) * k;
  rival.py = a.y + (b.y - a.y) * k;
  if (b.x !== a.x) rival.dir = b.x > a.x ? 'E' : 'W';
  if (rival.progress >= 1) {
    rival.done = true;
    G.score = Math.max(0, G.score - 300);
    sfx.rival();
    showCallout('RIVAL ESCAPED FIRST!', 'Wren slips out ahead of you · -300', '#aee6ff', 2.4);
    logEvent('Ghost rival reached the exit first');
  }
}

// Escape streak: danger close by without a catch builds the multiplier;
// a hunter that nearly touches you then falls away is a near miss.
function updateStreak(dt) {
  const near = nearestSentry(G);
  const dist = near ? near.dist : 99;
  if (dist < 1.7 && dist > 0.55 && G.smokeT <= 0) {
    G.streakT += dt;
    if (G.streakT >= 1.15) {
      G.streakT = 0;
      G.streakCount += 1;
      G.bestStreak = Math.max(G.bestStreak, G.streakCount);
      const bonus = 50 * G.streakCount;
      G.score += bonus;
      floater(G, G.player.px, G.player.py - 1.05, `STREAK x${G.streakCount} +${bonus}`, '#ffd76a');
      if (G.streakCount >= 5) awardMedal('escape-artist');
    }
  } else if (dist > 3.2) {
    G.streakT = Math.max(0, G.streakT - dt * 0.7);
    if (G.streakCount > 0 && dist > 5) G.streakCount = 0;
  }
  for (const s of G.sentries) {
    if (s.banished || s.stunT > 0) continue;
    const d = Math.hypot(s.px - G.player.px, s.py - G.player.py);
    if (d < 0.92 && d > 0.52 && G.smokeT <= 0 && !G.player.leap) s.nearMissArmed = true;
    if (s.nearMissArmed && d > 1.55 && s.nearMissCd <= 0) {
      s.nearMissArmed = false;
      s.nearMissCd = 6;
      G.nearMissTotal += 1;
      const base = Math.round(TUNING.nearMissScore * (hasCharm(G, 'lucky-coin') ? 1.5 : 1));
      const value = comboScore(base, G.player.px, G.player.py - 1.1, '#ffb3d9');
      sfx.nearMiss();
      awardMedal('close-shave');
      showCallout(`NEAR MISS +${value}`, 'Felt its breath — and kept running', '#ffb3d9', 1.9);
      logEvent(`Near miss +${value}`);
      burst(G, G.player.px, G.player.py, 18, '#ffb3d9', 2.4, 0.7);
    }
    if (d > 2.6) s.nearMissArmed = false;
  }
}

// ---------- level flow ----------
// Load one gate of the current mode: the mode picks the definition,
// campaign index and seed (daily is date-locked, endless synthesises
// depths past level 24, boss rush jumps gate to gate).
function loadStage(stage, seedOverride = null) {
  G.stageFrozen = false;
  G.stage = stage;
  G.levelIndex = levelIndexForStage(G.mode, stage);
  G.def = defForStage(G.mode, stage);
  const seed = seedOverride ?? seedForStage(G.mode, stage, G.runSeed);
  G.maze = generateLevel(G.def, seed, G.levelIndex);
  if (G.mode === 'endless' && stage >= 7) awardMedal('deep-diver');
  G.gateClock = 0;
  G.portalCd = 0;
  const extras = [];
  if ((G.maze.gates || []).length > 0) extras.push(`${G.maze.gates.length} shifting gates`);
  if (G.maze.portals) extras.push('a cyan ⇄ magenta portal pair');
  G.whatsNew = extras.length
    ? `${G.def.whatsNew} Watch for ${extras.join(' and ')}.`
    : G.def.whatsNew;
  G.player = createPlayer(G.maze.start);
  G.sentries = createSentries(G.maze);
  G.bossDef = G.def.boss ? bossForZone(G.def.zone) : null;
  G.explored = new Uint8Array(G.maze.w * G.maze.h);
  G.particles = [];
  G.rings = [];
  G.floaters = [];
  G.breadcrumbs = [];
  G.slicks = [];
  G.smokeT = 0;
  G.echoT = 0;
  G.shrineModal = null;
  G.streakT = 0;
  G.streakCount = 0;
  G.firefliesGot = 0;
  breakCombo();
  G.playerProgress = 0;
  // Shrine curses are level-scoped; the next descent starts clean.
  G.sentrySpeedMul = 1;
  G.wardenSpeedMul = 1;
  G.oilDrainMul = 1;
  G.speedMul = 1;
  G.lightMul = 1;
  for (const k of Object.keys(G.toolCd)) G.toolCd[k] = 0;
  setupRival();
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
    G.def.boss
      ? { label: 'Stun or banish the boss', done: false, bossObj: true }
      : G.def.rival
        ? { label: 'Beat rival Wren to exit', done: false, rivalObj: true }
        : { label: `Beat par ${formatTime(G.maze.parTime)}`, done: false },
  ];
  G.log = [];
  if (G.def.boss) logEvent(`${G.bossDef.name} holds the gate`);
  if (G.def.rival) logEvent('Ghost rival Wren is racing you');
  revealAround(G.maze.start.x, G.maze.start.y);
  updateObjectives();
  snapCamera();
  startAmbience(G.def.zone);
  statusEl.textContent = `${G.def.name}. ${G.whatsNew}`;
}

// Direct campaign load (staging + playtests): stage == level index.
function loadLevel(index, seedOverride = null) {
  G.mode = 'campaign';
  loadStage(index, seedOverride);
}

function resetRunSystems() {
  G.charms = [];
  G.medals = [];
  G.toasts = [];
  G.toolsUsed = new Set();
  G.toolCharges = {
    leap: TUNING.startLeapCharges, smoke: TUNING.startSmokeCharges,
    echo: TUNING.startEchoCharges, slick: TUNING.startSlickCharges,
  };
  G.toolCd = { leap: 0, smoke: 0, echo: 0, slick: 0 };
  G.smokeT = 0; G.echoT = 0; G.slicks = [];
  G.shrineModal = null;
  G.streakT = 0; G.streakCount = 0; G.bestStreak = 0; G.nearMissTotal = 0;
  G.firefliesGot = 0; G.firefliesTotal = 0;
  G.comboCount = 0; G.comboMult = 1; G.comboT = 0; G.bestComboMult = 1;
  G.bossStuns = 0; G.shrineChoices = 0; G.crumbsDroppedTotal = 0;
  G.portalUses = 0; G.gateSlips = 0; G.portalCd = 0; G.gateClock = 0;
  G.secondWindUsed = false;
  G.zoneTimes = [0, 0, 0, 0, 0, 0];
}

function startRun(mode = G.mode || 'campaign') {
  G.mode = mode;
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
  resetRunSystems();
  loadStage(0);
  G.screen = 'card';
  G.cardT = 0;
}

function levelClear() {
  const timeBonus = Math.max(0, Math.round((G.maze.parTime - G.levelTime) * 10));
  let bonus = TUNING.clearScore + timeBonus
    + (hasCharm(G, 'golden-touch') ? 200 : 0);
  const notes = [];
  if (!G.damageThisLevel) {
    bonus += TUNING.noDamageBonus;
    G.objectives[2].done = true;
    notes.push('no damage');
    awardMedal('untouched');
  }
  if (G.levelTime <= G.maze.parTime) {
    notes.push('beat par');
    awardMedal('speedrunner');
    if (!G.objectives[3].bossObj && !G.objectives[3].rivalObj) G.objectives[3].done = true;
  }
  if (G.oil >= 70) awardMedal('oil-keeper');
  if (G.def.boss) {
    awardMedal('zone-clear');
    const boss = G.sentries.find((s) => s.kind === 'boss');
    if (boss && (boss.banished || boss.guard < 99)) G.objectives[3].done = true;
    notes.push('boss gate escaped');
  }
  if (G.rival && !G.rival.done) {
    bonus += TUNING.rivalBeatScore;
    notes.push('beat the rival');
    awardMedal('ghost-beater');
    if (G.objectives[3].rivalObj) G.objectives[3].done = true;
    G.rival.done = true;
  }
  for (const obj of G.objectives.slice(1)) {
    if (obj.done) bonus += TUNING.objectiveBonus;
  }
  G.objectives[0].done = true;
  G.score += bonus;
  G.levelsCleared += 1;
  if (G.mode === 'bossrush' && G.levelsCleared >= 3) awardMedal('rush-royalty');
  G.totalTime += G.levelTime;
  G.zoneTimes[G.def.zone] += G.levelTime;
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
  G.shrineModal = null;
  // The descent restocks the keeper a little between gates.
  G.crumbsLeft += 3;
  G.breakerCharges += G.levelIndex % 3 === 2 ? 1 : 0;
  for (const k of Object.keys(G.toolCharges)) {
    G.toolCharges[k] = Math.min(6, G.toolCharges[k] + 1);
  }
}

function finishRun(escaped) {
  if (!escaped) {
    G.totalTime += G.levelTime;
    G.zoneTimes[G.def.zone] += G.levelTime;
    G.totalMoves += G.moves;
    G.totalGems += G.gemsGot;
    G.totalKeys += G.keysGot;
  }
  if (escaped && G.mode === 'daily') awardMedal('daily-keeper');
  const score = G.score;
  // Grade bars scale with the mode's length (6-gate modes score less).
  const sBar = G.mode === 'campaign' || G.mode === 'endless' ? 30000 : 11000;
  const aBar = G.mode === 'campaign' || G.mode === 'endless' ? 20000 : 7000;
  let grade = 'C';
  if (escaped && score >= sBar) grade = 'S';
  else if (escaped || score >= aBar) grade = 'A';
  else if (score >= aBar / 2 || G.levelsCleared >= 3) grade = 'B';
  const newBest = score > G.best;
  if (newBest) { G.best = score; saveBest(); }
  G.results = {
    escaped, grade, score, newBest,
    time: G.totalTime, moves: G.totalMoves, gems: G.totalGems,
    keys: G.totalKeys, damage: G.damageTaken,
    levelsCleared: G.levelsCleared,
    stunned: G.stunnedTotal, wallsBroken: G.wallsBrokenTotal,
    medals: [...G.medals], charms: [...G.charms],
    bossStuns: G.bossStuns, nearMisses: G.nearMissTotal,
    shrineChoices: G.shrineChoices, bestStreak: G.bestStreak,
    fireflies: G.firefliesTotal, bestCombo: G.bestComboMult,
    mode: G.mode, portals: G.portalUses, gateSlips: G.gateSlips,
    zoneTimes: [...G.zoneTimes],
  };
  G.shrineModal = null;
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
  // Slight lookahead toward the keeper's facing so the corridor ahead
  // (and the exit pillar) reads before the hunter behind does.
  const look = { N: [0, -0.9], S: [0, 0.9], W: [-1.1, 0], E: [1.1, 0] }[G.player.facing] || [0, 0];
  let tx = cellToWorldX(G.player.px + look[0]) - view.w / 2;
  let ty = cellToWorldY(G.player.py + look[1]) - view.h / 2;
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
    const modePick = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[e.code];
    if (modePick !== undefined) { G.mode = MODES[modePick].id; sfx.click(); }
    else if (e.code === 'Enter' || e.code === 'Space') startRun(G.mode);
    return;
  }
  if (G.screen === 'results') {
    if (e.code === 'Enter') startRun(G.mode);
    if (e.code === 'Escape') { G.screen = 'title'; stopAmbience(); }
    return;
  }
  if (G.screen === 'card') {
    if (e.code === 'Enter' || e.code === 'Space') descend();
    return;
  }
  if (G.shrineModal && G.screen === 'play') {
    if (e.code === 'Digit1') chooseShrine(0);
    else if (e.code === 'Digit2') chooseShrine(1);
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
  else if (e.code === 'KeyR' || e.code === 'Digit5') TOOLS[4].use(G);
  else if (e.code === 'KeyV' || e.code === 'Digit6') TOOLS[5].use(G);
  else if (e.code === 'KeyB' || e.code === 'Digit7') TOOLS[6].use(G);
  else if (e.code === 'KeyX' || e.code === 'Digit8') TOOLS[7].use(G);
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
      if (b.action === 'start' || b.action === 'restart') startRun(G.mode);
      else if (b.action.startsWith('mode:')) G.mode = b.action.slice(5);
      else if (b.action === 'menu') { G.screen = 'title'; stopAmbience(); }
      else if (b.action === 'shrine0') chooseShrine(0);
      else if (b.action === 'shrine1') chooseShrine(1);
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
  const dt = Math.min(0.2, (ts - lastTs) / 1000);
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

  for (const toast of G.toasts) toast.t += dt;
  G.toasts = G.toasts.filter((t) => t.t < t.dur);

  if (G.screen === 'card') {
    G.cardT += dt;
    updateParticles(G, dt);
    if (G.cardT >= 3.4) descend();
  } else if (G.screen === 'play' && !G.paused && (G.shrineModal || G.stageFrozen)) {
    // The dilemma (or a staged screenshot) freezes the maze; only
    // particles drift behind it.
    updateParticles(G, dt);
  } else if (G.screen === 'play' && !G.paused) {
    G.levelTime += dt;
    if (G.comboT > 0) {
      G.comboT -= dt;
      if (G.comboT <= 0) breakCombo();
    }
    if (G.compassT > 0) G.compassT -= dt;
    if (G.compassCd > 0) G.compassCd -= dt;
    if (G.smokeT > 0) {
      G.smokeT -= dt;
      if (Math.random() < dt * 18) {
        burst(G, G.player.px, G.player.py, 1, '#c9d6ea', 0.7, 0.7, 3.2);
      }
    }
    if (G.echoT > 0) G.echoT -= dt;
    for (const k of Object.keys(G.toolCd)) {
      if (G.toolCd[k] > 0) G.toolCd[k] -= dt;
    }
    for (const slick of G.slicks) slick.t -= dt;
    G.slicks = G.slicks.filter((s) => s.t > 0);
    for (const trap of G.maze.traps) if (trap.cooldown > 0) trap.cooldown -= dt;
    if (G.portalCd > 0) G.portalCd -= dt;
    if (updateGates(G, dt)) {
      sfx.gateShift();
      const nearGate = (G.maze.gates || []).some((gate) =>
        Math.hypot((gate.ax + gate.bx) / 2 - G.player.px,
          (gate.ay + gate.by) / 2 - G.player.py) <= 8);
      if (nearGate) {
        showCallout('GATES SHIFTING!', 'The iron bars trade places — mind the countdown', '#ffb347', 1.8);
        logEvent('Shifting gates flipped');
      }
    }
    updatePlayer(G, dt, heldDir());
    if (G.screen === 'play' && !G.shrineModal) {
      updateSentries(G, dt);
      updateRival(dt);
      updateStreak(dt);
    }
    updateCamera(dt);
    updateParticles(G, dt);
  } else if (G.screen === 'clear') {
    G.clearT += dt;
    updateParticles(G, dt);
    updateCamera(dt);
    if (G.clearT >= 2.2) {
      if (G.stage + 1 >= modeStageCount(G.mode)) finishRun(true);
      else {
        loadStage(G.stage + 1);
        G.screen = 'card';
        G.cardT = 0;
      }
    }
  }

  ctx.fillStyle = '#070912';
  ctx.fillRect(0, 0, 1280, 720);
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
function stageBase(mode, stage, seed) {
  G.mode = mode;
  G.runSeed = seed;
  G.score = 0; G.lives = TUNING.startLives; G.oil = 100;
  G.crumbsLeft = TUNING.startBreadcrumbs;
  G.breakerCharges = TUNING.startBreakerCharges;
  G.totalTime = 0; G.totalMoves = 0; G.totalGems = 0; G.totalKeys = 0;
  G.levelsCleared = stage; G.damageTaken = 0;
  G.stunnedTotal = 0; G.wallsBrokenTotal = 0;
  G.fullLog = [];
  G.paused = false;
  resetRunSystems();
  loadStage(stage, seed);
  G.screen = 'play';
  G.stageFrozen = true; // frozen moment: hunters hold their marks
}

// Give the staged keeper a believable run history: charms carried, medals
// earned, tool charges spent down a little, gates slipped, portals used.
function stageHistory({
  charms = [], medals = [], nearMisses = 0, bossStuns = 0, shrines = 0,
  bestStreak = 0, portalUses = 0, gateSlips = 0,
}) {
  G.charms = [...charms];
  G.medals = [...medals];
  G.nearMissTotal = nearMisses;
  G.bossStuns = bossStuns;
  G.shrineChoices = shrines;
  G.bestStreak = bestStreak;
  G.portalUses = portalUses;
  G.gateSlips = gateSlips;
  G.toolCharges = { leap: 2, smoke: 2, echo: 2, slick: 3 };
  G.crumbsDroppedTotal = 9;
}

function placeSentry(s, cell, state, dir = 'E') {
  if (!s || !cell) return;
  Object.assign(s, {
    cx: cell.x, cy: cell.y, tx: cell.x, ty: cell.y,
    px: cell.x, py: cell.y, state, dir, path: [], stunT: 0,
  });
}

// Place a hunter at a fractional offset from the keeper so the chase
// composition is exact and nobody clips the frame edge.
function placeSentryOffset(s, playerCell, dx, dy, state, dir = 'E') {
  if (!s) return;
  const cell = clampCell({ x: playerCell.x + dx, y: playerCell.y + dy });
  Object.assign(s, {
    px: playerCell.x + dx, py: playerCell.y + dy,
    cx: cell.x, cy: cell.y, tx: cell.x, ty: cell.y,
    dir, stunT: 0, state, path: [],
  });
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

// Ink the minimap to a target fraction, nearest-to-the-route cells first,
// so staged shots show an honestly-explored map at a known coverage.
function revealToFraction(path, fraction) {
  const maze = G.maze;
  const cells = [];
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      let best = Infinity;
      for (const c of path) best = Math.min(best, Math.abs(c.x - x) + Math.abs(c.y - y));
      cells.push({ x, y, best });
    }
  }
  cells.sort((a, b) => a.best - b.best);
  const target = Math.floor(maze.w * maze.h * fraction);
  let count = 0;
  for (let i = 0; i < G.explored.length; i++) count += G.explored[i];
  for (const c of cells) {
    if (count >= target) break;
    if (!G.explored[c.y * maze.w + c.x]) count += 1;
    G.explored[c.y * maze.w + c.x] = 1;
  }
}

// Stage fireflies already freed (orbiting swarm), one cage still waiting
// near the action, and a live combo chain.
function stageFirefliesCombo(freed, comboCount, cageCell = null) {
  const flies = G.maze.fireflies || [];
  flies.forEach((fly, i) => { fly.taken = i < freed; });
  G.firefliesGot = Math.min(freed, flies.length);
  G.firefliesTotal = G.firefliesGot + 14;
  if (cageCell && flies[freed]) {
    flies[freed].x = cageCell.x;
    flies[freed].y = cageCell.y;
    flies[freed].taken = false;
    revealAround(cageCell.x, cageCell.y, 2.4);
  }
  G.comboCount = comboCount;
  G.comboMult = comboCount >= 10 ? 5 : comboCount >= 6 ? 3 : comboCount >= 3 ? 2 : 1;
  G.comboT = 3.4;
  G.bestComboMult = Math.max(G.bestComboMult, G.comboMult);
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

function dirBetween(a, b) {
  if (!a || !b) return 'E';
  return b.x > a.x ? 'E' : b.x < a.x ? 'W' : b.y > a.y ? 'S' : 'N';
}

// Pick the keeper's staged cell along the exit route: the first cell
// (searching back from the exit) where the zoomed camera frames the
// keeper centre-stage with room for hunters on every side — and, when
// asked, the exit portal itself inside the frame.
function pickStageCell(path, minBack, maxBack, needExit = true) {
  const screenX = (cx) => LAYOUT.maze.x + cellToWorldX(cx) - G.cam.x;
  const screenY = (cy) => LAYOUT.maze.y + cellToWorldY(cy) - G.cam.y;
  for (let back = minBack; back <= maxBack; back++) {
    const cell = path[Math.max(0, path.length - 1 - back)];
    const next = path[Math.min(path.length - 1, path.length - back)];
    placePlayer(cell, dirBetween(cell, next));
    snapCamera();
    const px = screenX(cell.x), py = screenY(cell.y);
    const ex = screenX(G.maze.exit.x), ey = screenY(G.maze.exit.y);
    const keeperFramed = px >= 560 && px <= 730 && py >= 330 && py <= 460;
    const exitFramed = ex >= 340 && ex <= 990 && ey >= 170 && ey <= 550
      && (Math.abs(ex - 640) > 280 || ey > 280);
    if (keeperFramed && (!needExit || exitFramed)) return cell;
  }
  const cell = path[Math.max(0, path.length - 1 - minBack)];
  const next = path[Math.min(path.length - 1, path.length - minBack)];
  placePlayer(cell, dirBetween(cell, next));
  snapCamera();
  return cell;
}

function clampCell(cell) {
  return {
    x: Math.max(0, Math.min(G.maze.w - 1, Math.round(cell.x))),
    y: Math.max(0, Math.min(G.maze.h - 1, Math.round(cell.y))),
  };
}

// Move the first shifting gate onto a real open corridor edge near a
// target cell, frozen mid-flip or counting down, for the screenshot.
function stageGateNear(target, { open = true, anim = 1, countdown = 3 } = {}) {
  const maze = G.maze;
  if (!maze.gates || maze.gates.length === 0) return;
  let best = null;
  let bestDist = Infinity;
  for (const c of maze.cells) {
    for (const d of [{ name: 'E', dx: 1, dy: 0 }, { name: 'S', dx: 0, dy: 1 }]) {
      const nx = c.x + d.dx, ny = c.y + d.dy;
      if (nx >= maze.w || ny >= maze.h || c.walls[d.name]) continue;
      const dist = Math.hypot((c.x + nx) / 2 - target.x, (c.y + ny) / 2 - target.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = { ax: c.x, ay: c.y, bx: nx, by: ny, dir: d.name };
      }
    }
  }
  if (!best) return;
  const gate = maze.gates[0];
  Object.assign(gate, best, { group: 0, open, anim });
  gate.key = `${Math.min(best.ax, best.bx)},${Math.min(best.ay, best.by)}>${Math.max(best.ax, best.bx)},${Math.max(best.ay, best.by)}`;
  // Shared clock: group 0 open for the first half-period.
  G.gateClock = open
    ? TUNING.gatePeriod - countdown
    : TUNING.gatePeriod + (TUNING.gatePeriod - countdown);
  revealAround(Math.round((best.ax + best.bx) / 2), Math.round((best.ay + best.by) / 2), 2.2);
}

// Pin the portal pair to chosen cells so both folds read in frame.
function stagePortals(cyanCell, magentaCell) {
  G.maze.portals = [
    { ...clampCell(cyanCell), color: 'cyan' },
    { ...clampCell(magentaCell), color: 'magenta' },
  ];
  G.portalCd = 0;
  for (const portal of G.maze.portals) revealAround(portal.x, portal.y, 2.4);
}

// COVER — Ember Halls boss gate, warm copper and gold: big keeper, the
// Cinder Tyrant close behind, a shifting gate mid-flip, the portal pair,
// exit pillar lit, combo x5. Pops warm against the teal clone field.
function stageCover(seed = 2739) {
  stageBase('campaign', 3, seed); // Level 4 — Gate of Cinders (boss)
  const maze = G.maze;
  const path = findPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y);
  maze.keys.forEach((k) => { k.taken = true; });
  G.keysGot = maze.keys.length;
  G.exitOpen = true;
  collectSomeGems(0.62);
  const playerCell = pickStageCell(path, 3, 20, true);
  G.pathTrail = path.slice(0, path.indexOf(playerCell)).map((c) => ({ ...c }));
  revealToFraction(path, 0.80);
  revealAround(maze.exit.x, maze.exit.y, 3.6);
  const boss = G.sentries.find((s) => s.kind === 'boss');
  placeSentryOffset(boss, playerCell, -3.1, 1.4, 'hunt', 'E');
  if (boss) { boss.guard = 65; boss.bossPhase = 2; }
  const stalkers = G.sentries.filter((s) => s.kind === 'stalker');
  placeSentryOffset(stalkers[0], playerCell, -4.3, -1.8, 'hunt', 'E');
  for (const s of stalkers) if (s) s.alertedOnce = true;
  G.alertCalloutCd = 99;
  const wardens = G.sentries.filter((s) => s.kind === 'warden');
  placeSentryOffset(wardens[0], playerCell, 3.2, -2.2, 'chase', 'W');
  placeSentryOffset(wardens[1], playerCell, -4.2, 0.0, 'chase', 'E');
  for (const sh of maze.shrines) sh.used = true;
  stageGateNear({ x: playerCell.x + 1.6, y: playerCell.y + 1.4 },
    { open: true, anim: 0.45, countdown: 1 });
  stagePortals(
    { x: playerCell.x + 4.2, y: playerCell.y + 0.9 },
    { x: playerCell.x + 3.3, y: playerCell.y + 2.4 },
  );
  G.breadcrumbs = path.filter((_, i) => i % 4 === 2).slice(-8).map((c) => ({ x: c.x, y: c.y }));
  G.crumbsLeft = 6;
  G.breakerCharges = 2;
  G.slicks = [{ x: playerCell.x - 2, y: playerCell.y + 2, t: 12 }];
  stageFirefliesCombo(3, 11, clampCell({ x: playerCell.x - 1.4, y: playerCell.y + 2.6 }));
  stageHistory({
    charms: ['swift-wick', 'iron-heart', 'greedy-eye', 'deep-lantern', 'portal-pearl', 'gate-warden'],
    medals: ['first-light', 'portal-keeper', 'untouched', 'speedrunner', 'boss-stunner', 'close-shave', 'charm-collector', 'gate-runner', 'combo-king'],
    nearMisses: 5, bossStuns: 1, shrines: 2, bestStreak: 6, portalUses: 4, gateSlips: 4,
  });
  G.streakCount = 6;
  G.oil = 78; G.lives = 4; G.score = 12450;
  G.levelTime = 41; G.moves = 118;
  G.objectives[3].done = true;
  G.log = [
    { t: '0:14', text: 'Silver Key found (2/2)' },
    { t: '0:20', text: 'Portal fold (cyan → magenta)' },
    { t: '0:27', text: 'Boss guard cracked (phase 2)' },
    { t: '0:33', text: 'Slipped a closing gate +300' },
    { t: '0:38', text: 'Firefly freed (3/5)' },
    { t: '0:41', text: 'Near miss +1250 · combo ×5' },
  ];
  updateObjectives();
  snapCamera();
  burst(G, maze.exit.x, maze.exit.y, 34, '#ffd76a', 2.8, 1.2);
  burst(G, playerCell.x, playerCell.y, 20, '#ffb347', 2.2, 0.9);
  prewarm(3);
  floater(G, playerCell.x + 0.7, playerCell.y - 1.15, '+250 ×5', '#ffd76a');
  pushToast({
    title: 'MEDAL — Gate Runner',
    sub: 'Slip 3 closing gates · +150',
    color: '#ffb3b3', medal: MEDAL_BY_ID['gate-runner'],
  });
  G.toasts[0].t = 0.8;
  showCallout('EXIT OPEN!', 'Combo ×5 — Tyrant right behind you', '#ffd76a', 3);
  G.callout.t = 0.55;
}

// FLOODED — teal crypt in the rain: the keeper has just folded through
// the magenta portal, wraith and stalker closing with alert badges,
// rival Wren racing, a shifting gate counting down.
function stageFlooded(seed = 1074) {
  stageBase('campaign', 9, seed); // Level 10 — Lilywater Maze (rival)
  const maze = G.maze;
  const path = findPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y);
  maze.keys[0].taken = true;
  maze.keys[1].taken = true;
  G.keysGot = 2;
  collectSomeGems(0.55);
  const playerCell = pickStageCell(path, 5, 22, false);
  G.pathTrail = path.slice(0, path.indexOf(playerCell)).map((c) => ({ ...c }));
  revealToFraction(path, 0.72);
  revealAround(maze.keys[2].x, maze.keys[2].y, 3.2);
  G.compassT = 2.6;
  G.compassCd = 6;
  G.compassTarget = maze.keys[2];
  stagePortals(
    { x: playerCell.x - 4.2, y: playerCell.y + 2.3 },
    { x: playerCell.x, y: playerCell.y },
  );
  stageGateNear({ x: playerCell.x + 2.4, y: playerCell.y - 1.6 },
    { open: true, anim: 1, countdown: 3 });
  const wraiths = G.sentries.filter((s) => s.kind === 'wraith');
  placeSentryOffset(wraiths[0], playerCell, 2.7, -2.0, 'hunt', 'W');
  const stalkers = G.sentries.filter((s) => s.kind === 'stalker');
  placeSentryOffset(stalkers[0], playerCell, -3.4, 1.6, 'hunt', 'E');
  placeSentryOffset(stalkers[1], playerCell, 3.6, 2.3, 'hunt', 'W');
  for (const s of stalkers) if (s) s.alertedOnce = true;
  G.alertCalloutCd = 99;
  const wardens = G.sentries.filter((s) => s.kind === 'warden');
  placeSentryOffset(wardens[0], playerCell, -4.2, -2.3, 'chase', 'E');
  placeSentryOffset(wardens[1], playerCell, 4.0, -0.3, 'patrol', 'W');
  if (G.rival) {
    G.rival.px = playerCell.x - 3.8;
    G.rival.py = playerCell.y - 0.1;
    G.rival.dir = 'E';
    G.rival.progress = 0.62;
    G.rival.dist = Math.floor(G.rival.path.length * 0.62);
  }
  G.playerProgress = 0.58;
  G.breadcrumbs = path.filter((_, i) => i % 3 === 1).slice(-8).map((c) => ({ x: c.x, y: c.y }));
  G.crumbsLeft = 5;
  G.slicks = [{ x: playerCell.x - 2, y: playerCell.y + 1, t: 11 }];
  stageFirefliesCombo(2, 6, clampCell({ x: playerCell.x + 4.0, y: playerCell.y - 2.4 }));
  stageHistory({
    charms: ['swift-wick', 'greedy-eye', 'soft-boots', 'echo-ear', 'portal-pearl', 'north-star', 'gem-magnet'],
    medals: ['first-light', 'portal-keeper', 'speedrunner', 'gem-hoarder', 'boss-stunner', 'close-shave', 'flash-master', 'breacher', 'toolbox', 'portal-hopper'],
    nearMisses: 8, bossStuns: 2, shrines: 4, bestStreak: 7, portalUses: 6, gateSlips: 3,
  });
  G.streakCount = 3;
  G.oil = 64; G.lives = 3; G.score = 18900;
  G.levelTime = 52; G.moves = 143;
  G.damageThisLevel = true;
  G.log = [
    { t: '0:16', text: 'Silver Key found (2/3)' },
    { t: '0:25', text: 'Wraith drifted through a wall' },
    { t: '0:34', text: 'Shifting gates flipped' },
    { t: '0:42', text: 'Slipped a closing gate +150' },
    { t: '0:48', text: 'Firefly freed (2/5)' },
    { t: '0:52', text: 'Portal fold (cyan → magenta)' },
  ];
  updateObjectives();
  snapCamera();
  burst(G, playerCell.x, playerCell.y - 0.2, 36, '#ff5fd2', 3, 1);
  ringFx(G, playerCell.x, playerCell.y, 2.1, '#ff5fd2');
  burst(G, playerCell.x - 4.2, playerCell.y + 2.3, 22, '#35e0ff', 2.4, 0.9);
  prewarm(3.6);
  floater(G, playerCell.x + 0.8, playerCell.y - 1.2, '+300 ×3', '#ffd2f2');
  pushToast({
    title: 'MEDAL — Portal Hopper',
    sub: 'Fold through 3 portals · +150',
    color: '#5ff2ff', medal: MEDAL_BY_ID['portal-hopper'],
  });
  G.toasts[0].t = 0.8;
  showCallout('PORTAL!', 'Cyan ⇄ magenta folds the maze', '#ffd2f2', 3);
  G.callout.t = 0.55;
}

// OBSERVATORY — BOSS RUSH gate 5: the Starless Astronomer, a gate
// mid-flip, both portals in frame, mode chip up top. Bright and tidy.
function stageObservatory(seed = 1037) {
  stageBase('bossrush', 4, seed); // Gate 5 — The Starless Dome (boss)
  const maze = G.maze;
  const path = findPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y);
  maze.keys[0].taken = true;
  maze.keys[1].taken = true;
  G.keysGot = 2;
  collectSomeGems(0.6);
  const playerCell = pickStageCell(path, 3, 20, false);
  G.pathTrail = path.slice(0, path.indexOf(playerCell)).map((c) => ({ ...c }));
  revealToFraction(path, 0.78);
  revealAround(maze.keys[2].x, maze.keys[2].y, 3.2);
  const boss = G.sentries.find((s) => s.kind === 'boss');
  placeSentryOffset(boss, playerCell, -3.2, 1.3, 'hunt', 'E');
  if (boss) { boss.guard = 65; boss.bossPhase = 2; }
  const wraiths = G.sentries.filter((s) => s.kind === 'wraith');
  placeSentryOffset(wraiths[0], playerCell, 3.2, 2.0, 'hunt', 'W');
  placeSentryOffset(wraiths[1], playerCell, 4.1, -0.2, 'hunt', 'W');
  const stalkers = G.sentries.filter((s) => s.kind === 'stalker');
  placeSentryOffset(stalkers[0], playerCell, -4.1, -2.3, 'hunt', 'E');
  placeSentryOffset(stalkers[1], playerCell, 4.0, -2.0, 'hunt', 'W');
  for (const s of stalkers) if (s) s.alertedOnce = true;
  G.alertCalloutCd = 99;
  const wardens = G.sentries.filter((s) => s.kind === 'warden');
  placeSentryOffset(wardens[0], playerCell, -0.9, 2.7, 'chase', 'N');
  if (G.rival) {
    G.rival.px = playerCell.x - 4.0;
    G.rival.py = playerCell.y - 0.6;
    G.rival.dir = 'E';
    G.rival.progress = 0.71;
    G.rival.dist = Math.floor(G.rival.path.length * 0.71);
  }
  G.playerProgress = 0.66;
  stageGateNear({ x: playerCell.x + 1.7, y: playerCell.y + 1.3 },
    { open: true, anim: 0.5, countdown: 8 });
  stagePortals(
    { x: playerCell.x - 4.3, y: playerCell.y + 2.2 },
    { x: playerCell.x + 1.7, y: playerCell.y + 2.2 },
  );
  G.breadcrumbs = path.filter((_, i) => i % 4 === 1).slice(-7).map((c) => ({ x: c.x, y: c.y }));
  G.crumbsLeft = 7;
  G.breakerCharges = 3;
  stageFirefliesCombo(4, 11, clampCell({ x: playerCell.x - 2.2, y: playerCell.y - 2.6 }));
  stageHistory({
    charms: ['iron-heart', 'deep-lantern', 'second-wind', 'miser-knot', 'thorn-charm', 'gate-warden', 'wraith-ward', 'ember-heart'],
    medals: ['first-light', 'portal-keeper', 'untouched', 'gem-hoarder', 'boss-stunner', 'boss-banisher', 'close-shave', 'escape-artist', 'charm-collector', 'gate-runner', 'combo-king', 'rush-royalty'],
    nearMisses: 9, bossStuns: 5, shrines: 3, bestStreak: 8, portalUses: 7, gateSlips: 6,
  });
  G.streakCount = 5;
  G.oil = 82; G.lives = 3; G.score = 26400;
  G.levelTime = 47; G.moves = 132;
  G.log = [
    { t: '0:12', text: 'Silver Key found (2/3)' },
    { t: '0:21', text: 'Boss guard cracked (phase 2)' },
    { t: '0:29', text: 'Portal fold (magenta → cyan)' },
    { t: '0:36', text: 'Slipped a closing gate +300' },
    { t: '0:42', text: 'Firefly freed (4/5)' },
    { t: '0:47', text: 'Shifting gates flipped' },
  ];
  updateObjectives();
  snapCamera();
  burst(G, playerCell.x, playerCell.y, 22, '#ffd76a', 2.4, 0.9);
  ringFx(G, playerCell.x + 1.7, playerCell.y + 1.3, 2, '#ffb347');
  prewarm(3);
  floater(G, playerCell.x + 0.7, playerCell.y - 1.15, '+750 ×5', '#ffd76a');
  pushToast({
    title: 'MEDAL — Rush Royalty',
    sub: 'Clear 3 Boss Rush gates · +150',
    color: '#ff8aa0', medal: MEDAL_BY_ID['rush-royalty'],
  });
  G.toasts[0].t = 0.8;
  showCallout('GATES SHIFTING!', 'Gate 5 — the Astronomer hunts', '#ffb347', 3);
  G.callout.t = 0.55;
}

function stageResults() {
  stageBase('campaign', 23, 7817); // Level 24 — Lanternfall, for THE ESCAPE map
  const maze = G.maze;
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
  G.score = 36840;
  G.best = 29140;
  G.levelsCleared = 24;
  G.totalTime = 2146; G.totalMoves = 4318; G.totalGems = 412;
  G.totalKeys = 61; G.damageTaken = 5;
  G.stunnedTotal = 48; G.wallsBrokenTotal = 11;
  stageHistory({
    charms: ['swift-wick', 'iron-heart', 'greedy-eye', 'deep-lantern', 'soft-boots',
      'second-wind', 'miser-knot', 'echo-ear', 'thorn-charm', 'portal-pearl', 'gate-warden'],
    medals: ['first-light', 'portal-keeper', 'untouched', 'speedrunner', 'gem-hoarder',
      'boss-stunner', 'boss-banisher', 'close-shave', 'escape-artist', 'flash-master',
      'breacher', 'toolbox', 'charm-collector', 'gate-runner', 'portal-hopper', 'combo-king'],
    nearMisses: 14, bossStuns: 9, shrines: 11, bestStreak: 8,
    portalUses: 9, gateSlips: 7,
  });
  G.zoneTimes = [286, 324, 371, 358, 392, 415];
  G.firefliesTotal = 94;
  G.bestComboMult = 5;
  G.fullLog = [
    { t: '4:12', text: 'L4 Boss banished: Cinder Tyrant' },
    { t: '9:03', text: 'L8 Slipped a closing gate +300' },
    { t: '13:47', text: 'L12 Near miss +1250 · combo ×5' },
    { t: '18:22', text: 'L16 Portal fold (cyan → magenta)' },
    { t: '23:15', text: 'L19 Echo bell rung — map lit' },
    { t: '27:40', text: 'L21 Ghost rival beaten +400' },
    { t: '32:08', text: 'L24 Crystal Key found (3/3)' },
    { t: '35:46', text: 'L24 Escaped the labyrinth' },
  ];
  G.results = {
    escaped: true, grade: 'S', score: 36840, newBest: true,
    time: 2146, moves: 4318, gems: 412, keys: 61, damage: 5,
    levelsCleared: 24, stunned: 48, wallsBroken: 11,
    medals: [...G.medals], charms: [...G.charms],
    bossStuns: 9, nearMisses: 14, shrineChoices: 11, bestStreak: 8,
    fireflies: 94, bestCombo: 5, mode: 'campaign',
    portals: 9, gateSlips: 7,
    zoneTimes: [...G.zoneTimes],
  };
  G.screen = 'results';
}

const STAGES = {
  cover: stageCover, flooded: stageFlooded,
  observatory: stageObservatory, results: stageResults,
};
window.__stage = (name, seed) => { if (STAGES[name]) STAGES[name](seed); };
window.__game = G;
window.__lanternfall = {
  G, startRun, loadLevel, loadStage, TOOLS, chooseShrine, awardMedal,
  grantCharm, MODES, CHARMS, MEDALS, gateBlocked, updateGates, gateCountdown,
  findPath,
};

const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam && STAGES[shotParam]) STAGES[shotParam]();
