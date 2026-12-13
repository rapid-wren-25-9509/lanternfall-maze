// Maze generation: recursive backtracker, braiding for route choices, and
// placement of keys, exit, treasure, traps, shrines, charms and sentries
// (including the zone boss guarding its gate). Also the BFS helpers every
// hunter and the par-time calculation rely on.

import { mulberry32, TUNING } from './config.js';
import { charmForLevel } from './charms.js';
import { edgeKey } from './gates.js';

export const DIRS = [
  { name: 'N', dx: 0, dy: -1, opp: 'S' },
  { name: 'E', dx: 1, dy: 0, opp: 'W' },
  { name: 'S', dx: 0, dy: 1, opp: 'N' },
  { name: 'W', dx: -1, dy: 0, opp: 'E' },
];
export const DIR_BY_NAME = Object.fromEntries(DIRS.map((d) => [d.name, d]));

export function cellIndex(maze, x, y) { return y * maze.w + x; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.w && y < maze.h; }
export function cellAt(maze, x, y) { return maze.cells[cellIndex(maze, x, y)]; }

// Open neighbours of a cell (no wall between), as {x, y, dir}. The
// optional blocked set holds closed shifting-gate edges (hunters plan
// around the bars; the keeper's own route maths ignores them).
export function openNeighbours(maze, x, y, blocked = null) {
  const cell = cellAt(maze, x, y);
  const out = [];
  for (const d of DIRS) {
    if (!cell.walls[d.name] && inBounds(maze, x + d.dx, y + d.dy)) {
      if (blocked && blocked.has(edgeKey(x, y, x + d.dx, y + d.dy))) continue;
      out.push({ x: x + d.dx, y: y + d.dy, dir: d.name });
    }
  }
  return out;
}

export function isOpen(maze, x, y, dirName) {
  return inBounds(maze, x, y) && !cellAt(maze, x, y).walls[dirName];
}

// Breadth-first distances from one cell to everywhere reachable.
export function bfsDistances(maze, sx, sy, blocked = null) {
  const dist = new Int32Array(maze.w * maze.h).fill(-1);
  const queue = [[sx, sy]];
  dist[cellIndex(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    const d = dist[cellIndex(maze, x, y)];
    for (const n of openNeighbours(maze, x, y, blocked)) {
      const i = cellIndex(maze, n.x, n.y);
      if (dist[i] === -1) { dist[i] = d + 1; queue.push([n.x, n.y]); }
    }
  }
  return dist;
}

// Shortest path as a list of cells from (sx,sy) to (tx,ty), inclusive.
export function findPath(maze, sx, sy, tx, ty, blocked = null) {
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
  const prev = new Int32Array(maze.w * maze.h).fill(-2);
  const queue = [[sx, sy]];
  prev[cellIndex(maze, sx, sy)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const n of openNeighbours(maze, x, y, blocked)) {
      const i = cellIndex(maze, n.x, n.y);
      if (prev[i] !== -2) continue;
      prev[i] = cellIndex(maze, x, y);
      if (n.x === tx && n.y === ty) {
        const path = [];
        let cur = i;
        while (cur !== -1) {
          path.push({ x: cur % maze.w, y: Math.floor(cur / maze.w) });
          cur = prev[cur];
        }
        return path.reverse();
      }
      queue.push([n.x, n.y]);
    }
  }
  return null;
}

// Carve a perfect maze, then braid: knock out extra walls so loops exist
// and the keeper has real route choices (and escapes from hunters).
function carveMaze(w, h, rng, braidChance) {
  const cells = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      cells.push({ x, y, walls: { N: true, E: true, S: true, W: true } });
    }
  }
  const maze = { w, h, cells };
  const visited = new Uint8Array(w * h);
  const stack = [[0, 0]];
  visited[0] = 1;
  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return inBounds(maze, nx, ny) && !visited[cellIndex(maze, nx, ny)];
    });
    if (options.length === 0) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const nx = x + d.dx, ny = y + d.dy;
    cellAt(maze, x, y).walls[d.name] = false;
    cellAt(maze, nx, ny).walls[d.opp] = false;
    visited[cellIndex(maze, nx, ny)] = 1;
    stack.push([nx, ny]);
  }
  // Braiding: remove a share of remaining internal walls.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (const d of [DIR_BY_NAME.E, DIR_BY_NAME.S]) {
        const nx = x + d.dx, ny = y + d.dy;
        if (!inBounds(maze, nx, ny)) continue;
        if (cellAt(maze, x, y).walls[d.name] && rng() < braidChance) {
          cellAt(maze, x, y).walls[d.name] = false;
          cellAt(maze, nx, ny).walls[d.opp] = false;
        }
      }
    }
  }
  return maze;
}

function deadEnds(maze) {
  const out = [];
  for (const c of maze.cells) {
    const open = DIRS.filter((d) => !c.walls[d.name]).length;
    if (open === 1) out.push({ x: c.x, y: c.y });
  }
  return out;
}

function shuffled(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Pick a cell far from the given anchors, preferring dead ends for treasure.
function pickFarCell(maze, dist, anchors, used, rng, preferDeadEnd) {
  const ends = new Set(deadEnds(maze).map((c) => cellIndex(maze, c.x, c.y)));
  let best = null;
  let bestScore = -Infinity;
  for (const c of maze.cells) {
    const i = cellIndex(maze, c.x, c.y);
    if (used.has(i)) continue;
    let nearest = Infinity;
    for (const a of anchors) {
      nearest = Math.min(nearest, Math.abs(c.x - a.x) + Math.abs(c.y - a.y));
    }
    const score = dist[i] * 1.0 + nearest * 1.6
      + (preferDeadEnd && ends.has(i) ? 14 : 0) + rng() * 6;
    if (score > bestScore) { bestScore = score; best = { x: c.x, y: c.y }; }
  }
  return best;
}

// Build one full level: maze plus everything placed inside it.
export function generateLevel(def, seed, levelIndex = 0) {
  const rng = mulberry32(seed);
  const maze = carveMaze(def.w, def.h, rng, def.braid);
  const start = { x: 0, y: def.h - 1 };
  const distFromStart = bfsDistances(maze, start.x, start.y);
  const used = new Set([cellIndex(maze, start.x, start.y)]);

  // Exit: the far corner region, as far from the start as the maze allows.
  const exit = pickFarCell(maze, distFromStart, [start], used, rng, false);
  used.add(cellIndex(maze, exit.x, exit.y));

  // Keys: spread far from start, exit and each other; dead ends preferred.
  const keys = [];
  for (let k = 0; k < def.keys; k++) {
    const anchors = [start, exit, ...keys];
    const spot = pickFarCell(maze, distFromStart, anchors, used, rng, true);
    keys.push({ x: spot.x, y: spot.y, id: k, taken: false });
    used.add(cellIndex(maze, spot.x, spot.y));
  }

  const ends = shuffled(deadEnds(maze).filter((c) => !used.has(cellIndex(maze, c.x, c.y))), rng);
  const freeCells = shuffled(
    maze.cells.filter((c) => !used.has(cellIndex(maze, c.x, c.y))
      && distFromStart[cellIndex(maze, c.x, c.y)] > 3)
      .map((c) => ({ x: c.x, y: c.y })),
    rng,
  );
  const take = (pool) => {
    while (pool.length > 0) {
      const c = pool.pop();
      const i = cellIndex(maze, c.x, c.y);
      if (!used.has(i)) { used.add(i); return c; }
    }
    return null;
  };

  // Gems scattered through corridors, a few tucked into dead ends.
  const gems = [];
  for (let i = 0; i < def.gems; i++) {
    const spot = take(i % 4 === 0 && ends.length > 0 ? ends : freeCells) || take(freeCells);
    if (spot) gems.push({ x: spot.x, y: spot.y, taken: false });
  }

  // Helpful pickups: oil, hearts, tool charges for all eight tools,
  // breadcrumbs and the hourglass.
  const pickups = [];
  const pickupPlan = ['oil', 'oil', 'heart', 'breaker', 'crumbs', 'hourglass',
    'leap', 'smoke', 'echo', 'slick', 'oil'];
  for (const kind of pickupPlan) {
    const spot = take(freeCells);
    if (spot) pickups.push({ x: spot.x, y: spot.y, kind, taken: false });
  }

  // One charm relic per level, tucked into a dead end worth the detour.
  const charms = [];
  {
    const spot = take(ends.length > 0 ? ends : freeCells) || take(freeCells);
    if (spot) charms.push({ x: spot.x, y: spot.y, id: charmForLevel(levelIndex), taken: false });
  }

  // Caged fireflies: five per level, hidden in dead ends and far corners.
  // Freeing one adds a glowing follower that orbits the keeper (and score).
  const fireflies = [];
  for (let i = 0; i < TUNING.firefliesPerLevel; i++) {
    const anchors = [start, exit, ...fireflies];
    const spot = pickFarCell(maze, distFromStart, anchors, used, rng, true);
    if (spot) {
      fireflies.push({ x: spot.x, y: spot.y, taken: false });
      used.add(cellIndex(maze, spot.x, spot.y));
    }
  }

  // Shrine altars: dilemma stones placed away from the start so the
  // choice arrives once the keeper has something to bargain with.
  const shrines = [];
  for (let i = 0; i < (def.shrines || 0); i++) {
    const anchors = [start, exit, ...shrines];
    const spot = pickFarCell(maze, distFromStart, anchors, used, rng, false);
    if (spot) { shrines.push({ x: spot.x, y: spot.y, used: false }); used.add(cellIndex(maze, spot.x, spot.y)); }
  }

  // Traps haunt the dead ends first: a wrong turn should cost something.
  const trapKinds = ['spikes', 'goo', 'bell'];
  const traps = [];
  for (let i = 0; i < def.traps; i++) {
    const spot = take(ends.length > 0 ? ends : freeCells) || take(freeCells);
    if (spot) traps.push({ x: spot.x, y: spot.y, kind: trapKinds[i % trapKinds.length], armed: true, cooldown: 0 });
  }

  // Braziers: oil refills spread across the maze.
  const braziers = [];
  for (let i = 0; i < def.braziers; i++) {
    const anchors = [start, ...braziers];
    const spot = pickFarCell(maze, distFromStart, anchors, used, rng, false);
    if (spot) { braziers.push({ x: spot.x, y: spot.y }); used.add(cellIndex(maze, spot.x, spot.y)); }
  }

  // Sentry spawns: away from the start so the opening seconds are safe.
  const sentrySpawns = [];
  const spawnKinds = [
    ...Array(def.wardens).fill('warden'),
    ...Array(def.stalkers).fill('stalker'),
    ...Array(def.wraiths).fill('wraith'),
  ];
  for (const kind of spawnKinds) {
    const anchors = [start, ...sentrySpawns];
    const spot = pickFarCell(maze, distFromStart, anchors, new Set(), rng, false);
    if (spot) sentrySpawns.push({ x: spot.x, y: spot.y, kind });
  }

  // The zone boss holds the gate: it spawns a short prowl from the exit,
  // close enough to guard it, far enough that the opening is survivable.
  if (def.boss) {
    const distFromExit = bfsDistances(maze, exit.x, exit.y);
    let best = null;
    let bestScore = -Infinity;
    for (const c of maze.cells) {
      const dExit = distFromExit[cellIndex(maze, c.x, c.y)];
      if (dExit < 3 || dExit > 6) continue;
      const score = distFromStart[cellIndex(maze, c.x, c.y)] + rng() * 8;
      if (score > bestScore) { bestScore = score; best = { x: c.x, y: c.y }; }
    }
    if (best) sentrySpawns.push({ x: best.x, y: best.y, kind: 'boss' });
  }

  // Shifting gates (level 3+): 2-4 paired iron gates on corridor edges,
  // alternating open/closed every eight seconds. They never sit on the
  // start, exit or key mouths, and because they always reopen, the
  // key-to-exit route can be delayed but never broken.
  const gates = [];
  if (levelIndex >= 2) {
    const gateCount = 2 + (levelIndex >= 10 ? 1 : 0) + (levelIndex >= 18 ? 1 : 0);
    const degree = (c) => DIRS.filter((d) => !cellAt(maze, c.x, c.y).walls[d.name]).length;
    const special = new Set([start, exit, ...keys].map((c) => cellIndex(maze, c.x, c.y)));
    const edges = [];
    for (const c of maze.cells) {
      for (const d of [DIR_BY_NAME.E, DIR_BY_NAME.S]) {
        const nx = c.x + d.dx, ny = c.y + d.dy;
        if (!inBounds(maze, nx, ny) || c.walls[d.name]) continue;
        if (special.has(cellIndex(maze, c.x, c.y)) || special.has(cellIndex(maze, nx, ny))) continue;
        if (degree(c) < 2 || degree({ x: nx, y: ny }) < 2) continue;
        if (distFromStart[cellIndex(maze, c.x, c.y)] < 4) continue;
        edges.push({ ax: c.x, ay: c.y, bx: nx, by: ny, dir: d.name, roll: rng() });
      }
    }
    edges.sort((a, b) => b.roll - a.roll);
    const gateCells = new Set();
    for (const e of edges) {
      if (gates.length >= gateCount) break;
      const ka = cellIndex(maze, e.ax, e.ay), kb = cellIndex(maze, e.bx, e.by);
      if (gateCells.has(ka) || gateCells.has(kb)) continue;
      gateCells.add(ka); gateCells.add(kb);
      const group = gates.length % 2;
      gates.push({
        ...e, group, key: edgeKey(e.ax, e.ay, e.bx, e.by),
        open: group === 0, anim: group === 0 ? 1 : 0,
      });
    }
  }

  // Portal pair (level 5+): cyan and magenta folds in far-apart dead
  // ends. Optional shortcuts — the honest route never needs them.
  let portals = null;
  if (levelIndex >= 4) {
    const cyan = pickFarCell(maze, distFromStart, [start], used, rng, true);
    if (cyan) {
      used.add(cellIndex(maze, cyan.x, cyan.y));
      const magenta = pickFarCell(maze, distFromStart, [start, cyan, exit], used, rng, true);
      if (magenta) {
        used.add(cellIndex(maze, magenta.x, magenta.y));
        portals = [
          { x: cyan.x, y: cyan.y, color: 'cyan' },
          { x: magenta.x, y: magenta.y, color: 'magenta' },
        ];
      }
    }
  }

  // Par: the honest route start -> keys (nearest order) -> exit, with slack.
  const route = [start];
  const remaining = [...keys];
  let cursor = start;
  let parMoves = 0;
  while (remaining.length > 0) {
    let bestIdx = 0, bestLen = Infinity;
    remaining.forEach((k, i) => {
      const p = findPath(maze, cursor.x, cursor.y, k.x, k.y);
      if (p && p.length < bestLen) { bestLen = p.length; bestIdx = i; }
    });
    const next = remaining.splice(bestIdx, 1)[0];
    parMoves += bestLen - 1;
    route.push(next);
    cursor = next;
  }
  const exitPath = findPath(maze, cursor.x, cursor.y, exit.x, exit.y);
  parMoves += (exitPath ? exitPath.length - 1 : 40);
  const parTime = Math.round(parMoves / 2.9 + 18);

  return {
    ...maze, start, exit, keys, gems, pickups, traps, braziers,
    shrines, charms, fireflies, sentrySpawns, gates, portals,
    parMoves: Math.round(parMoves * 1.55), parTime,
    seed,
  };
}
