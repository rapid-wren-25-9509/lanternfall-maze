// Shifting gates and portal pairs: the R4 route systems. Paired iron
// gates sit on corridor edges and alternate open/closed every eight
// seconds — group A open while group B is shut — with a countdown ring
// so the keeper can time a slip through just before the bars fall. A
// gate never closes on an occupant: it waits, rattling, until the cell
// is clear. Portal pairs fold two dead ends together (cyan ⇄ magenta);
// hunters never use them, and a short cooldown stops the bounce-back.

import { TUNING } from './config.js';

// Canonical key for the edge between two adjacent cells.
export function edgeKey(ax, ay, bx, by) {
  return ax < bx || (ax === bx && ay < by)
    ? `${ax},${ay}>${bx},${by}`
    : `${bx},${by}>${ax},${ay}`;
}

// The gate standing on the edge from (x,y) toward dirName, or null.
export function gateOnEdge(maze, x, y, dirName) {
  if (!maze.gates || maze.gates.length === 0) return null;
  const d = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[dirName];
  const key = edgeKey(x, y, x + d[0], y + d[1]);
  return maze.gates.find((g) => g.key === key) || null;
}

// True when a closed gate bars the edge from (x,y) toward dirName.
export function gateBlocked(maze, x, y, dirName) {
  const gate = gateOnEdge(maze, x, y, dirName);
  return !!gate && !gate.open;
}

// Edge keys of every currently-closed gate, for gate-aware pathfinding.
export function closedGateEdges(maze) {
  const out = new Set();
  for (const g of maze.gates || []) if (!g.open) out.add(g.key);
  return out;
}

// Seconds until the next flip (all gates share one clock).
export function gateCountdown(G) {
  return TUNING.gatePeriod - (G.gateClock % TUNING.gatePeriod);
}

// Which group is open right now: group 0 for the first half-period.
export function gateGroupOpen(G, group) {
  const half = Math.floor(G.gateClock / TUNING.gatePeriod) % 2;
  return group === half;
}

function cellOccupied(G, x, y) {
  const p = G.player;
  if ((p.cx === x && p.cy === y) || (p.tx === x && p.ty === y)) return true;
  for (const s of G.sentries) {
    if (s.banished || s.kind === 'wraith') continue;
    if ((s.cx === x && s.cy === y) || (s.tx === x && s.ty === y)) return true;
  }
  return false;
}

// Advance the gate clock. Gates flip on schedule, except a closing gate
// waits while the keeper or a hunter stands in either mouth. Returns
// true on the frame a flip lands (so main.js can call it out).
export function updateGates(G, dt) {
  const gates = G.maze.gates || [];
  if (gates.length === 0) return false;
  const before = Math.floor(G.gateClock / TUNING.gatePeriod);
  G.gateClock += dt;
  const after = Math.floor(G.gateClock / TUNING.gatePeriod);
  let flipped = false;
  for (const gate of gates) {
    const wantOpen = gateGroupOpen(G, gate.group);
    if (wantOpen && !gate.open) {
      gate.open = true;
      flipped = true;
    } else if (!wantOpen && gate.open) {
      const occupied = cellOccupied(G, gate.ax, gate.ay)
        || cellOccupied(G, gate.bx, gate.by);
      if (!occupied) {
        gate.open = false;
        flipped = true;
      }
      // else: the bars rattle and wait — never close on an occupant.
    }
    // Bars slide toward their state for the renderer.
    const target = gate.open ? 1 : 0;
    gate.anim += Math.sign(target - gate.anim) * Math.min(Math.abs(target - gate.anim), dt * 3.2);
  }
  if (after !== before && flipped) {
    // Hunters re-plan around the new bars at once.
    for (const s of G.sentries) if (s.kind !== 'wraith') s.repathT = Math.min(s.repathT, 0.05);
    return true;
  }
  return false;
}

// The portal standing on a cell, or null.
export function portalAt(maze, x, y) {
  if (!maze.portals) return null;
  return maze.portals.find((p) => p.x === x && p.y === y) || null;
}

export function portalPair(maze, portal) {
  if (!maze.portals) return null;
  return maze.portals.find((p) => p !== portal) || null;
}
