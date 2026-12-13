// The hunters: wardens patrol and chase on sight, stalkers pathfind by
// scent, wraiths drift through walls, and each zone's boss warden hunts
// like a stalker at oversized scale, faster with every flash that cracks
// its guard. Smoke veil blinds them all; oil slicks skid them.

import { TUNING } from './config.js';
import { findPath, cellAt } from './maze-gen.js';
import { hurtPlayer } from './player.js';
import { hasCharm } from './charms.js';
import { BOSS_MAX_GUARD } from './bosses.js';
import { closedGateEdges, gateBlocked } from './gates.js';

export const SENTRY_NAMES = {
  warden: 'Warden', stalker: 'Stalker', wraith: 'Wraith', boss: 'Boss Warden',
};

export function makeSentry(spawn, i = 0) {
  return {
    kind: spawn.kind,
    cx: spawn.x, cy: spawn.y, tx: spawn.x, ty: spawn.y,
    px: spawn.x, py: spawn.y,
    dir: 'W',
    state: spawn.kind === 'stalker' || spawn.kind === 'boss' ? 'hunt' : 'patrol',
    path: [], repathT: i * 0.13, stunT: 0, alertCell: null,
    patrolTarget: null, phase: Math.random() * Math.PI * 2,
    alertedOnce: false, lastKnown: null, slowT: 0,
    guard: spawn.kind === 'boss' ? BOSS_MAX_GUARD : 0,
    bossPhase: 1, summons: 0, banished: false,
    nearMissArmed: false, nearMissCd: 0,
  };
}

export function createSentries(maze) {
  return maze.sentrySpawns.map((spawn, i) => makeSentry(spawn, i));
}

function speedOf(G, s) {
  let base;
  if (s.kind === 'warden') base = s.state === 'chase' ? TUNING.wardenChaseSpeed : TUNING.wardenSpeed;
  else if (s.kind === 'stalker') base = TUNING.stalkerSpeed * (hasCharm(G, 'quiet-step') ? 0.9 : 1);
  else if (s.kind === 'boss') base = TUNING.bossSpeed + (s.bossPhase - 1) * 0.38;
  else base = TUNING.wraithSpeed * (hasCharm(G, 'wraith-ward') ? 0.7 : 1);
  base *= (G.sentrySpeedMul || 1);
  if (s.kind === 'warden') base *= (G.wardenSpeedMul || 1);
  if (s.slowT > 0) base *= 0.45; // skidding through an oil slick
  return base;
}

// Clear line of sight along a row or column, walls checked cell by cell.
function canSeePlayer(G, s) {
  if (G.smokeT > 0) return false; // the veil hides the keeper completely
  if (s.cx < 0 || s.cy < 0 || s.cx >= G.maze.w || s.cy >= G.maze.h) return false;
  const p = G.player;
  const dx = p.cx - s.cx, dy = p.cy - s.cy;
  if (dx !== 0 && dy !== 0) return false;
  const dist = Math.abs(dx) + Math.abs(dy);
  const sight = hasCharm(G, 'quiet-step') ? 3 : 5;
  if (dist === 0 || dist > sight) return false;
  const stepX = Math.sign(dx), stepY = Math.sign(dy);
  const dirName = stepX > 0 ? 'E' : stepX < 0 ? 'W' : stepY > 0 ? 'S' : 'N';
  let x = s.cx, y = s.cy;
  for (let i = 0; i < dist; i++) {
    if (cellAt(G.maze, x, y).walls[dirName]) return false;
    if (gateBlocked(G.maze, x, y, dirName)) return false; // iron bars hide you
    x += stepX; y += stepY;
  }
  return true;
}

function setPath(G, s, gx, gy) {
  // Hunters plan around closed shifting gates; if the bars cut every
  // route they wait for the flip instead of walking through iron.
  const path = findPath(G.maze, s.tx, s.ty, gx, gy, closedGateEdges(G.maze));
  s.path = path ? path.slice(1) : [];
}

function pickPatrolTarget(G, s) {
  for (let tries = 0; tries < 12; tries++) {
    const x = s.cx + Math.floor(Math.random() * 13) - 6;
    const y = s.cy + Math.floor(Math.random() * 13) - 6;
    if (x < 0 || y < 0 || x >= G.maze.w || y >= G.maze.h) continue;
    if (Math.abs(x - s.cx) + Math.abs(y - s.cy) < 3) continue;
    s.patrolTarget = { x, y };
    setPath(G, s, x, y);
    return;
  }
  s.patrolTarget = null;
  s.path = [];
}

function thinkWarden(G, s, dt) {
  const seen = canSeePlayer(G, s);
  if (seen && s.state !== 'chase') {
    s.state = 'chase';
    G.emit('alert', { kind: 'warden' });
  } else if (!seen && s.state === 'chase' && s.path.length === 0) {
    s.state = 'patrol';
    s.patrolTarget = null;
  }
  s.repathT -= dt;
  if (s.state === 'chase' && G.smokeT <= 0 && s.repathT <= 0) {
    s.repathT = 0.4;
    setPath(G, s, G.player.cx, G.player.cy);
  } else if (s.alertCell && s.path.length === 0 && s.state !== 'chase') {
    setPath(G, s, s.alertCell.x, s.alertCell.y);
    s.alertCell = null;
  } else if (s.state === 'patrol' && s.path.length === 0) {
    pickPatrolTarget(G, s);
  }
}

// Stalkers and bosses hunt by scent — but smoke leaves only the last
// known cell, and they prowl there and lose the trail.
function thinkHunter(G, s, dt) {
  s.state = 'hunt';
  s.repathT -= dt;
  if (s.repathT <= 0 || s.path.length === 0) {
    s.repathT = s.kind === 'boss' ? 0.35 : 0.5;
    if (G.smokeT > 0 && s.lastKnown) {
      setPath(G, s, s.lastKnown.x, s.lastKnown.y);
    } else if (s.alertCell && G.smokeT > 0) {
      setPath(G, s, s.alertCell.x, s.alertCell.y);
    } else {
      setPath(G, s, G.player.cx, G.player.cy);
    }
  }
  if (s.kind === 'stalker') {
    const dist = Math.hypot(s.px - G.player.px, s.py - G.player.py);
    if (dist < 4 && !s.alertedOnce && G.smokeT <= 0) {
      s.alertedOnce = true;
      G.emit('alert', { kind: 'stalker' });
    }
    if (dist > 7) s.alertedOnce = false;
  }
}

// Grid hunters glide cell centre to cell centre along their path.
function moveAlongPath(G, s, dt) {
  const speed = speedOf(G, s);
  let budget = speed * dt;
  while (budget > 0) {
    const dx = s.tx - s.px, dy = s.ty - s.py;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.001) {
      s.cx = s.tx; s.cy = s.ty;
      const next = s.path.shift();
      if (!next) return;
      s.dir = next.x > s.cx ? 'E' : next.x < s.cx ? 'W' : next.y > s.cy ? 'S' : 'N';
      s.tx = next.x; s.ty = next.y;
      continue;
    }
    const step = Math.min(budget, dist);
    s.px += (dx / dist) * step;
    s.py += (dy / dist) * step;
    budget -= step;
    if (step >= dist - 0.001) { s.px = s.tx; s.py = s.ty; }
  }
}

// The wraith ignores walls entirely, drifting straight at the keeper —
// or at the smoke-shrouded spot where the keeper vanished.
function moveWraith(G, s, dt) {
  const p = G.player;
  const target = G.smokeT > 0 && s.lastKnown ? s.lastKnown : p;
  const tx = target === p ? p.px : target.x;
  const ty = target === p ? p.py : target.y;
  const dx = tx - s.px, dy = ty - s.py;
  const dist = Math.hypot(dx, dy) || 1;
  if (dist < 0.3 && G.smokeT > 0) return; // hovering over the empty smoke
  const wobble = Math.sin(G.time * 2.2 + s.phase) * 0.35;
  const vx = (dx / dist) + (-dy / dist) * wobble;
  const vy = (dy / dist) + (dx / dist) * wobble;
  const vlen = Math.hypot(vx, vy) || 1;
  const speed = speedOf(G, s);
  s.px += (vx / vlen) * speed * dt;
  s.py += (vy / vlen) * speed * dt;
  s.cx = Math.round(s.px); s.cy = Math.round(s.py);
  s.tx = s.cx; s.ty = s.cy;
  s.dir = dx >= 0 ? 'E' : 'W';
}

export function updateSentries(G, dt) {
  for (const s of G.sentries) {
    if (s.banished) continue;
    s.phase += dt * 6;
    if (s.slowT > 0) s.slowT -= dt;
    if (s.nearMissCd > 0) s.nearMissCd -= dt;
    // Oil slicks: crossing one leaves the hunter skidding.
    if (G.slicks && G.slicks.some((sl) => Math.abs(sl.x - s.px) < 0.6 && Math.abs(sl.y - s.py) < 0.6)) {
      if (s.slowT <= 0) G.emit('slicked', { kind: s.kind });
      s.slowT = Math.max(s.slowT, TUNING.slickSlowSeconds);
    }
    if (s.stunT > 0) { s.stunT -= dt; continue; }
    if (s.kind === 'warden') thinkWarden(G, s, dt);
    else if (s.kind === 'stalker' || s.kind === 'boss') thinkHunter(G, s, dt);
    if (s.kind === 'wraith') moveWraith(G, s, dt);
    else moveAlongPath(G, s, dt);

    const dist = Math.hypot(s.px - G.player.px, s.py - G.player.py);
    if (dist < 0.52) {
      hurtPlayer(G, s.kind === 'boss' && G.bossDef ? G.bossDef.name : SENTRY_NAMES[s.kind]);
    }
  }
}

// For the HUD threat meter: the closest hunter and how far it is, in cells.
export function nearestSentry(G) {
  let best = null;
  let bestDist = Infinity;
  for (const s of G.sentries) {
    if (s.banished) continue;
    const d = Math.hypot(s.px - G.player.px, s.py - G.player.py);
    if (d < bestDist) { bestDist = d; best = s; }
  }
  return best ? { sentry: best, dist: bestDist } : null;
}

export function bossSentry(G) {
  return G.sentries.find((s) => s.kind === 'boss' && !s.banished) || null;
}
