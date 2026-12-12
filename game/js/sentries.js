// The hunters: wardens patrol and chase on sight, stalkers pathfind by
// scent, wraiths drift through walls. A wrong turn should cost something —
// these three are why.

import { TUNING } from './config.js';
import { findPath, cellAt } from './maze-gen.js';
import { hurtPlayer } from './player.js';

export const SENTRY_NAMES = { warden: 'Warden', stalker: 'Stalker', wraith: 'Wraith' };

export function createSentries(maze) {
  return maze.sentrySpawns.map((spawn, i) => ({
    kind: spawn.kind,
    cx: spawn.x, cy: spawn.y, tx: spawn.x, ty: spawn.y,
    px: spawn.x, py: spawn.y,
    dir: 'W', state: spawn.kind === 'stalker' ? 'hunt' : 'patrol',
    path: [], repathT: i * 0.13, stunT: 0, alertCell: null,
    patrolTarget: null, phase: Math.random() * Math.PI * 2,
    alertedOnce: false,
  }));
}

function speedOf(s) {
  if (s.kind === 'warden') return s.state === 'chase' ? TUNING.wardenChaseSpeed : TUNING.wardenSpeed;
  if (s.kind === 'stalker') return TUNING.stalkerSpeed;
  return TUNING.wraithSpeed;
}

// Clear line of sight along a row or column, walls checked cell by cell.
function canSeePlayer(G, s) {
  const p = G.player;
  const dx = p.cx - s.cx, dy = p.cy - s.cy;
  if (dx !== 0 && dy !== 0) return false;
  const dist = Math.abs(dx) + Math.abs(dy);
  if (dist === 0 || dist > 5) return false;
  const stepX = Math.sign(dx), stepY = Math.sign(dy);
  const dirName = stepX > 0 ? 'E' : stepX < 0 ? 'W' : stepY > 0 ? 'S' : 'N';
  let x = s.cx, y = s.cy;
  for (let i = 0; i < dist; i++) {
    if (cellAt(G.maze, x, y).walls[dirName]) return false;
    x += stepX; y += stepY;
  }
  return true;
}

function setPath(G, s, gx, gy) {
  const path = findPath(G.maze, s.tx, s.ty, gx, gy);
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
  if (s.state === 'chase' && s.repathT <= 0) {
    s.repathT = 0.4;
    setPath(G, s, G.player.cx, G.player.cy);
  } else if (s.alertCell && s.path.length === 0 && s.state !== 'chase') {
    setPath(G, s, s.alertCell.x, s.alertCell.y);
    s.alertCell = null;
  } else if (s.state === 'patrol' && s.path.length === 0) {
    pickPatrolTarget(G, s);
  }
}

function thinkStalker(G, s, dt) {
  s.state = 'hunt';
  s.repathT -= dt;
  if (s.repathT <= 0 || s.path.length === 0) {
    s.repathT = 0.5;
    setPath(G, s, G.player.cx, G.player.cy);
  }
  const dist = Math.hypot(s.px - G.player.px, s.py - G.player.py);
  if (dist < 4 && !s.alertedOnce) {
    s.alertedOnce = true;
    G.emit('alert', { kind: 'stalker' });
  }
  if (dist > 7) s.alertedOnce = false;
}

// Grid hunters glide cell centre to cell centre along their path.
function moveAlongPath(s, dt) {
  const speed = speedOf(s);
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

// The wraith ignores walls entirely, drifting straight at the keeper.
function moveWraith(G, s, dt) {
  const p = G.player;
  const dx = p.px - s.px, dy = p.py - s.py;
  const dist = Math.hypot(dx, dy) || 1;
  const wobble = Math.sin(G.time * 2.2 + s.phase) * 0.35;
  const vx = (dx / dist) + (-dy / dist) * wobble;
  const vy = (dy / dist) + (dx / dist) * wobble;
  const vlen = Math.hypot(vx, vy) || 1;
  s.px += (vx / vlen) * TUNING.wraithSpeed * dt;
  s.py += (vy / vlen) * TUNING.wraithSpeed * dt;
  s.cx = Math.round(s.px); s.cy = Math.round(s.py);
  s.tx = s.cx; s.ty = s.cy;
  s.dir = dx >= 0 ? 'E' : 'W';
}

export function updateSentries(G, dt) {
  for (const s of G.sentries) {
    s.phase += dt * 6;
    if (s.stunT > 0) { s.stunT -= dt; continue; }
    if (s.kind === 'warden') thinkWarden(G, s, dt);
    else if (s.kind === 'stalker') thinkStalker(G, s, dt);
    if (s.kind === 'wraith') moveWraith(G, s, dt);
    else moveAlongPath(s, dt);

    const dist = Math.hypot(s.px - G.player.px, s.py - G.player.py);
    if (dist < 0.52) hurtPlayer(G, SENTRY_NAMES[s.kind]);
  }
}

// For the HUD threat meter: the closest hunter and how far it is, in cells.
export function nearestSentry(G) {
  let best = null;
  let bestDist = Infinity;
  for (const s of G.sentries) {
    const d = Math.hypot(s.px - G.player.px, s.py - G.player.py);
    if (d < bestDist) { bestDist = d; best = s; }
  }
  return best ? { sentry: best, dist: bestDist } : null;
}
