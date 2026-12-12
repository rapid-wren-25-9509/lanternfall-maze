// The lantern keeper: buffered cell-to-cell movement, lantern oil, lives,
// and the four route-changing tools (compass, breadcrumbs, wall breaker,
// lantern flash).

import { TUNING } from './config.js';
import { DIR_BY_NAME, isOpen, cellAt } from './maze-gen.js';
import { burst, ringFx } from './render.js';

export function createPlayer(start) {
  return {
    cx: start.x, cy: start.y, tx: start.x, ty: start.y, t: 0,
    px: start.x, py: start.y,
    dir: 'E', facing: 'E', moving: false,
    invulnT: 0, slowT: 0, stepPhase: 0, stepSide: 1,
  };
}

function tryStartMove(G, dirName) {
  const p = G.player;
  if (!isOpen(G.maze, p.cx, p.cy, dirName)) return false;
  const d = DIR_BY_NAME[dirName];
  p.dir = dirName;
  p.facing = dirName;
  p.tx = p.cx + d.dx;
  p.ty = p.cy + d.dy;
  p.t = 0;
  p.moving = true;
  return true;
}

// heldDir is the direction key currently held (or null). Turns are buffered:
// holding a turn before the junction takes it the moment the keeper arrives,
// and pressing the opposite direction reverses instantly.
export function updatePlayer(G, dt, heldDir) {
  const p = G.player;
  if (p.invulnT > 0) p.invulnT -= dt;
  if (p.slowT > 0) p.slowT -= dt;

  // Lantern oil always burns; wrong turns cost light.
  G.oil = Math.max(0, G.oil - G.def.oilDrain * dt);
  if (G.oil < 25 && !G.oilWarned) {
    G.oilWarned = true;
    G.emit('oilLow');
  }
  if (G.oil > 45) G.oilWarned = false;

  // Braziers refill the lantern when the keeper stands beside one.
  const nearBrazier = G.maze.braziers.some(
    (b) => Math.abs(b.x - p.cx) + Math.abs(b.y - p.cy) <= 1,
  );
  if (nearBrazier && G.oil < 100) {
    G.oil = Math.min(100, G.oil + TUNING.brazierRefillRate * dt);
    if (Math.random() < dt * 6) {
      burst(G, p.px, p.py - 0.3, 2, '#ffb347', 0.7, 0.5);
    }
  }

  const speed = TUNING.playerSpeed * (p.slowT > 0 ? 0.45 : 1);

  if (p.moving && heldDir && DIR_BY_NAME[heldDir].opp === p.dir) {
    // Instant reverse: swap origin and target, mirror the progress.
    [p.cx, p.tx] = [p.tx, p.cx];
    [p.cy, p.ty] = [p.ty, p.cy];
    p.t = 1 - p.t;
    p.dir = heldDir;
    p.facing = heldDir;
  }

  if (!p.moving && heldDir) {
    if (!tryStartMove(G, heldDir) && G.bumpCooldown <= 0) {
      G.bumpCooldown = 0.35;
      G.emit('bump');
    }
  }

  if (p.moving) {
    p.t += dt * speed;
    p.stepPhase += dt * speed * 2.1;
    if (p.t >= 1) {
      p.cx = p.tx; p.cy = p.ty; p.t = 0;
      G.moves += 1;
      G.pathTrail.push({ x: p.cx, y: p.cy });
      G.emit('step');
      G.onEnterCell(p.cx, p.cy);
      if (G.screen !== 'play') { p.moving = false; }
      else if (heldDir && tryStartMove(G, heldDir)) { /* buffered turn taken */ }
      else if (!tryStartMove(G, p.dir)) { p.moving = false; }
    }
  }

  p.px = p.cx + (p.tx - p.cx) * p.t;
  p.py = p.cy + (p.ty - p.cy) * p.t;
}

// Damage the keeper. Returns true when the hit landed.
export function hurtPlayer(G, source) {
  const p = G.player;
  if (G.screen !== 'play' || p.invulnT > 0) return false;
  G.lives -= 1;
  G.damageTaken += 1;
  G.damageThisLevel = true;
  p.invulnT = TUNING.invulnerableSeconds;
  G.shake = Math.max(G.shake, 0.45);
  burst(G, p.px, p.py, 22, '#ff5a5a', 2.6, 0.7);
  G.emit('hurt', { source });
  if (G.lives <= 0) G.gameOver();
  return true;
}

// ---- the four tools ----
export function useCompass(G) {
  if (G.compassCd > 0) { G.emit('denied', { text: 'COMPASS RECHARGING' }); return; }
  G.compassT = TUNING.compassSeconds;
  G.compassCd = TUNING.compassCooldown;
  G.emit('compass');
}

export function dropBreadcrumb(G) {
  const p = G.player;
  if (G.crumbsLeft <= 0) { G.emit('denied', { text: 'NO BREADCRUMBS LEFT' }); return; }
  if (G.breadcrumbs.some((b) => b.x === p.cx && b.y === p.cy)) return;
  G.breadcrumbs.push({ x: p.cx, y: p.cy });
  G.crumbsLeft -= 1;
  burst(G, p.px, p.py + 0.25, 6, '#7fe8ff', 0.8, 0.45);
  G.emit('crumb');
}

export function useWallBreaker(G) {
  const p = G.player;
  if (G.breakerCharges <= 0) { G.emit('denied', { text: 'NO BREAKER CHARGES' }); return; }
  const d = DIR_BY_NAME[p.facing];
  const nx = p.cx + d.dx, ny = p.cy + d.dy;
  const inside = nx >= 0 && ny >= 0 && nx < G.maze.w && ny < G.maze.h;
  if (!inside || !cellAt(G.maze, p.cx, p.cy).walls[p.facing]) {
    G.emit('denied', { text: inside ? 'NO WALL THERE' : 'SOLID ROCK' });
    return;
  }
  cellAt(G.maze, p.cx, p.cy).walls[p.facing] = false;
  cellAt(G.maze, nx, ny).walls[d.opp] = false;
  G.breakerCharges -= 1;
  G.shake = Math.max(G.shake, 0.55);
  burst(G, p.cx + d.dx * 0.5, p.cy + d.dy * 0.5, 42, '#c9a06a', 3.4, 0.9);
  burst(G, p.cx + d.dx * 0.5, p.cy + d.dy * 0.5, 18, '#8a6a4a', 2.2, 1.1);
  // The crash draws every hunter's attention to the breach.
  for (const s of G.sentries) s.alertCell = { x: p.cx, y: p.cy };
  G.emit('breaker');
}

export function useLanternFlash(G) {
  const p = G.player;
  if (G.oil < TUNING.flashOilCost) { G.emit('denied', { text: 'NOT ENOUGH OIL' }); return; }
  G.oil -= TUNING.flashOilCost;
  G.flashFx = 0.55;
  ringFx(G, p.px, p.py, TUNING.flashRadius, '#ffe9a8');
  burst(G, p.px, p.py, 30, '#ffe9a8', 4.2, 0.6);
  let stunned = 0;
  for (const s of G.sentries) {
    const dist = Math.hypot(s.px - p.px, s.py - p.py);
    if (dist <= TUNING.flashRadius) {
      s.stunT = Math.max(s.stunT, TUNING.flashStunSeconds);
      stunned += 1;
    }
  }
  G.emit('flash', { stunned });
}

export const TOOLS = [
  { id: 'compass', name: 'Compass Pulse', key: 'Q / 1', use: useCompass },
  { id: 'crumbs', name: 'Breadcrumbs', key: 'E / 2', use: dropBreadcrumb },
  { id: 'breaker', name: 'Wall Breaker', key: 'SPACE / 3', use: useWallBreaker },
  { id: 'flash', name: 'Lantern Flash', key: 'F / 4', use: useLanternFlash },
];
