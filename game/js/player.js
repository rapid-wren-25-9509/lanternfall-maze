// The lantern keeper: buffered cell-to-cell movement, lantern oil, lives,
// charm-modified stats, and the eight route-changing tools — compass,
// breadcrumbs, wall breaker, lantern flash, leap boots, smoke veil,
// echo bell and oil slick.

import { TUNING } from './config.js';
import { DIR_BY_NAME, isOpen, cellAt } from './maze-gen.js';
import { burst, ringFx } from './render.js';
import { hasCharm } from './charms.js';
import { BOSS_FLASH_DAMAGE } from './bosses.js';
import { gateBlocked } from './gates.js';

export function createPlayer(start) {
  return {
    cx: start.x, cy: start.y, tx: start.x, ty: start.y, t: 0,
    px: start.x, py: start.y,
    dir: 'E', facing: 'E', moving: false,
    invulnT: 0, slowT: 0, stepPhase: 0, stepSide: 1,
    leap: null, // { fx, fy, tx, ty, t } while the leap boots are airborne
  };
}

function tryStartMove(G, dirName) {
  const p = G.player;
  if (!isOpen(G.maze, p.cx, p.cy, dirName)) return false;
  // A closed shifting gate bars the corridor like a wall — until it flips.
  if (gateBlocked(G.maze, p.cx, p.cy, dirName)) return false;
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

  // Lantern oil always burns; wrong turns cost light. Charms and shrine
  // curses bend the drain rate.
  const drainMul = (hasCharm(G, 'deep-lantern') ? 0.75 : 1) * (G.oilDrainMul || 1);
  G.oil = Math.max(0, G.oil - G.def.oilDrain * drainMul * dt);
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
    const refill = TUNING.brazierRefillRate * (hasCharm(G, 'ember-heart') ? 1.6 : 1);
    G.oil = Math.min(100, G.oil + refill * dt);
    if (Math.random() < dt * 6) {
      burst(G, p.px, p.py - 0.3, 2, '#ffb347', 0.7, 0.5);
    }
  }

  // Leap boots: airborne arc over one cell — traps and hunters below
  // cannot touch the keeper mid-leap.
  if (p.leap) {
    p.leap.t += dt / 0.30;
    const k = Math.min(1, p.leap.t);
    p.px = p.leap.fx + (p.leap.tx - p.leap.fx) * k;
    p.py = p.leap.fy + (p.leap.ty - p.leap.fy) * k;
    p.stepPhase += dt * 9;
    if (Math.random() < dt * 26) burst(G, p.px, p.py + 0.25, 1, '#a8e88a', 0.6, 0.4);
    if (k >= 1) {
      p.cx = p.tx = p.leap.tx;
      p.cy = p.ty = p.leap.ty;
      p.px = p.cx; p.py = p.cy;
      p.leap = null;
      p.moving = false;
      G.moves += 2;
      G.pathTrail.push({ x: p.cx, y: p.cy });
      burst(G, p.px, p.py + 0.2, 12, '#a8e88a', 1.6, 0.5);
      G.onEnterCell(p.cx, p.cy);
    }
    return;
  }

  const speed = TUNING.playerSpeed
    * (hasCharm(G, 'swift-wick') ? 1.12 : 1)
    * (G.speedMul || 1)
    * (p.slowT > 0 ? (hasCharm(G, 'soft-boots') ? 0.8 : 0.45) : 1);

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
    // Footstep dust (or floodwater ripples) so the chase reads alive.
    if (Math.random() < dt * 16) {
      const wet = G.def && G.def.zone === 2;
      burst(G, p.px, p.py + 0.32, 1, wet ? '#5ff2d8' : '#c9b896', 0.45, 0.45, 2.6);
    }
    if (p.t >= 1) {
      p.cx = p.tx; p.cy = p.ty; p.t = 0;
      G.moves += 1;
      G.pathTrail.push({ x: p.cx, y: p.cy });
      G.emit('step');
      G.onEnterCell(p.cx, p.cy);
      if (G.screen !== 'play' || G.shrineModal) { p.moving = false; }
      else if (heldDir && tryStartMove(G, heldDir)) { /* buffered turn taken */ }
      else if (!tryStartMove(G, p.dir)) { p.moving = false; }
    }
  }

  p.px = p.cx + (p.tx - p.cx) * p.t;
  p.py = p.cy + (p.ty - p.cy) * p.t;
}

// Damage the keeper. Returns true when the hit landed. Smoke veil and a
// leap make the keeper untouchable; Second Wind refuses one fatal hit.
export function hurtPlayer(G, source) {
  const p = G.player;
  if (G.screen !== 'play' || p.invulnT > 0 || p.leap || G.smokeT > 0) return false;
  if (G.lives <= 1 && hasCharm(G, 'second-wind') && !G.secondWindUsed) {
    G.secondWindUsed = true;
    p.invulnT = 2.2;
    G.shake = Math.max(G.shake, 0.4);
    burst(G, p.px, p.py, 34, '#8fe388', 3, 0.9);
    ringFx(G, p.px, p.py, 2, '#8fe388');
    G.emit('secondWind');
    return false;
  }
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

// ---- the eight tools ----
function markToolUsed(G, id) {
  if (!G.toolsUsed) G.toolsUsed = new Set();
  G.toolsUsed.add(id);
}

export function useCompass(G) {
  if (G.compassCd > 0) { G.emit('denied', { text: 'COMPASS RECHARGING' }); return; }
  G.compassT = TUNING.compassSeconds * (hasCharm(G, 'north-star') ? 2 : 1);
  G.compassCd = TUNING.compassCooldown * (hasCharm(G, 'echo-ear') ? 0.5 : 1);
  markToolUsed(G, 'compass');
  G.emit('compass');
}

export function dropBreadcrumb(G) {
  const p = G.player;
  if (G.crumbsLeft <= 0) { G.emit('denied', { text: 'NO BREADCRUMBS LEFT' }); return; }
  if (G.breadcrumbs.some((b) => b.x === p.cx && b.y === p.cy)) return;
  G.breadcrumbs.push({ x: p.cx, y: p.cy });
  G.crumbsLeft -= 1;
  G.crumbsDroppedTotal = (G.crumbsDroppedTotal || 0) + 1;
  burst(G, p.px, p.py + 0.25, 6, '#7fe8ff', 0.8, 0.45);
  markToolUsed(G, 'crumbs');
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
  markToolUsed(G, 'breaker');
  G.emit('breaker');
}

export function useLanternFlash(G) {
  const p = G.player;
  if (G.oil < TUNING.flashOilCost) { G.emit('denied', { text: 'NOT ENOUGH OIL' }); return; }
  G.oil -= TUNING.flashOilCost;
  G.flashFx = 0.55;
  const radius = TUNING.flashRadius * (hasCharm(G, 'thorn-charm') ? 1.3 : 1);
  const stun = TUNING.flashStunSeconds * (hasCharm(G, 'thorn-charm') ? 1.35 : 1);
  ringFx(G, p.px, p.py, radius, '#ffe9a8');
  burst(G, p.px, p.py, 30, '#ffe9a8', 4.2, 0.6);
  let stunned = 0;
  for (const s of G.sentries) {
    const dist = Math.hypot(s.px - p.px, s.py - p.py);
    if (dist > radius) continue;
    s.stunT = Math.max(s.stunT, stun);
    stunned += 1;
    if (s.kind === 'boss') {
      // The flash cracks the boss's guard; main.js handles the phase
      // change, the summoned stalker, and banishment at zero guard.
      s.guard = Math.max(0, (s.guard ?? 99) - BOSS_FLASH_DAMAGE);
      G.emit('bossFlash', { boss: s });
    }
  }
  markToolUsed(G, 'flash');
  G.emit('flash', { stunned });
}

// Leap Boots: jump two cells in the facing direction, over a trap or a
// hunter. Both steps of the arc must be open floor — the boots clear
// hazards, never walls (R3 fix: no more leaping through stone).
export function useLeapBoots(G) {
  const p = G.player;
  if (p.leap) return;
  if (G.toolCd.leap > 0) { G.emit('denied', { text: 'BOOTS RECHARGING' }); return; }
  if (G.toolCharges.leap <= 0) { G.emit('denied', { text: 'NO LEAP CHARGES' }); return; }
  const d = DIR_BY_NAME[p.facing];
  const mx = p.cx + d.dx, my = p.cy + d.dy;
  const lx = p.cx + d.dx * 2, ly = p.cy + d.dy * 2;
  if (lx < 0 || ly < 0 || lx >= G.maze.w || ly >= G.maze.h) {
    G.emit('denied', { text: 'NO ROOM TO LEAP' });
    return;
  }
  if (!isOpen(G.maze, p.cx, p.cy, p.facing) || !isOpen(G.maze, mx, my, p.facing)) {
    G.emit('denied', { text: 'A WALL BLOCKS THE LEAP' });
    return;
  }
  // Nor can the boots clear a closed shifting gate's iron bars.
  if (gateBlocked(G.maze, p.cx, p.cy, p.facing) || gateBlocked(G.maze, mx, my, p.facing)) {
    G.emit('denied', { text: 'THE GATE BARS THE LEAP' });
    return;
  }
  G.toolCharges.leap -= 1;
  G.toolCd.leap = TUNING.leapCooldown;
  p.moving = false;
  p.leap = { fx: p.px, fy: p.py, tx: lx, ty: ly, t: 0 };
  burst(G, p.px, p.py + 0.3, 14, '#a8e88a', 1.8, 0.5);
  markToolUsed(G, 'leap');
  G.emit('leap');
}

// Smoke Veil: four seconds invisible — wardens lose sight, stalkers and
// wraiths drift to where you were, and nothing can touch you.
export function useSmokeVeil(G) {
  const p = G.player;
  if (G.toolCd.smoke > 0) { G.emit('denied', { text: 'VEIL RECHARGING' }); return; }
  if (G.toolCharges.smoke <= 0) { G.emit('denied', { text: 'NO SMOKE CHARGES' }); return; }
  G.toolCharges.smoke -= 1;
  G.toolCd.smoke = TUNING.smokeCooldown;
  G.smokeT = TUNING.smokeSeconds;
  for (const s of G.sentries) {
    s.lastKnown = { x: p.cx, y: p.cy };
    if (s.state === 'chase') s.state = 'patrol';
    s.path = [];
  }
  burst(G, p.px, p.py, 30, '#c9d6ea', 2.2, 0.9, 3.4);
  ringFx(G, p.px, p.py, 1.6, '#c9d6ea');
  markToolUsed(G, 'smoke');
  G.emit('smoke');
}

// Echo Bell: one clear ring lights every key, trap, shrine, charm and
// the exit on the labyrinth map for five seconds.
export function useEchoBell(G) {
  const p = G.player;
  if (G.toolCd.echo > 0) { G.emit('denied', { text: 'BELL RECHARGING' }); return; }
  if (G.toolCharges.echo <= 0) { G.emit('denied', { text: 'NO ECHO CHARGES' }); return; }
  G.toolCharges.echo -= 1;
  G.toolCd.echo = TUNING.echoCooldown * (hasCharm(G, 'echo-ear') ? 0.5 : 1);
  G.echoT = TUNING.echoSeconds;
  ringFx(G, p.px, p.py, 5.5, '#7fe8ff');
  ringFx(G, p.px, p.py, 3.2, '#aee6ff');
  burst(G, p.px, p.py - 0.4, 18, '#7fe8ff', 2.4, 0.7);
  markToolUsed(G, 'echo');
  G.emit('echo');
}

// Oil Slick: pour a rainbow-sheened puddle at your feet; any hunter
// crossing it skids at half speed for three seconds.
export function useOilSlick(G) {
  const p = G.player;
  if (G.toolCd.slick > 0) { G.emit('denied', { text: 'SLICK RECHARGING' }); return; }
  if (G.toolCharges.slick <= 0) { G.emit('denied', { text: 'NO SLICK CHARGES' }); return; }
  if (G.slicks.some((s) => s.x === p.cx && s.y === p.cy)) {
    G.emit('denied', { text: 'ALREADY SLICK HERE' });
    return;
  }
  G.toolCharges.slick -= 1;
  G.toolCd.slick = TUNING.slickCooldown;
  G.slicks.push({ x: p.cx, y: p.cy, t: 14 });
  burst(G, p.px, p.py + 0.3, 12, '#ffb347', 1.4, 0.5);
  markToolUsed(G, 'slick');
  G.emit('slick');
}

export const TOOLS = [
  { id: 'compass', name: 'Compass Pulse', key: 'Q / 1', short: 'COMPASS', use: useCompass },
  { id: 'crumbs',  name: 'Breadcrumbs',   key: 'E / 2', short: 'CRUMBS',  use: dropBreadcrumb },
  { id: 'breaker', name: 'Wall Breaker',  key: 'SPACE / 3', short: 'BREAKER', use: useWallBreaker },
  { id: 'flash',   name: 'Lantern Flash', key: 'F / 4', short: 'FLASH',   use: useLanternFlash },
  { id: 'leap',    name: 'Leap Boots',    key: 'R / 5', short: 'LEAP',    use: useLeapBoots },
  { id: 'smoke',   name: 'Smoke Veil',    key: 'V / 6', short: 'SMOKE',   use: useSmokeVeil },
  { id: 'echo',    name: 'Echo Bell',     key: 'B / 7', short: 'ECHO',    use: useEchoBell },
  { id: 'slick',   name: 'Oil Slick',     key: 'X / 8', short: 'SLICK',   use: useOilSlick },
];
