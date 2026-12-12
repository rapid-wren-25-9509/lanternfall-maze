// LANTERNFALL configuration: canvas layout grid, zone palettes, the ten
// levels, and every tuning number the other modules share.

// ---- canvas + layout grid (dense but tidy: every panel aligned) ----
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const LAYOUT = {
  topBar:   { x: 8,    y: 8,   w: 1264, h: 48 },
  left:     { x: 8,    y: 64,  w: 224,  h: 552 },
  maze:     { x: 240,  y: 64,  w: 800,  h: 552 },
  right:    { x: 1048, y: 64,  w: 224,  h: 552 },
  bottom:   { x: 8,    y: 624, w: 1264, h: 88 },
};

// Maze geometry: one cell is two tiles; walls live on the tile between cells.
export const TILE = 23;          // pixels per tile
export const CELL = TILE * 2;    // pixels per maze cell (46)

// ---- tuning ----
export const TUNING = {
  playerSpeed: 4.45,        // cells per second
  wardenSpeed: 2.95,
  wardenChaseSpeed: 3.85,
  stalkerSpeed: 3.55,
  wraithSpeed: 1.72,
  startLives: 3,
  maxLives: 5,
  startOil: 100,
  oilPerFlask: 34,
  brazierRefillRate: 26,    // oil per second beside a brazier
  flashOilCost: 16,
  flashRadius: 4.2,         // cells
  flashStunSeconds: 3.6,
  compassSeconds: 3.2,
  compassCooldown: 11,
  startBreadcrumbs: 14,
  startBreakerCharges: 2,
  revealRadius: 3.35,       // cells marked explored around the keeper
  invulnerableSeconds: 1.25,
  gemScore: 50,
  keyScore: 200,
  clearScore: 500,
  noDamageBonus: 300,
  objectiveBonus: 150,
};

// ---- zones: palette changes per descent band; the exit is always gold ----
export const ZONES = [
  {
    id: 'ember', name: 'Ember Halls', particle: 'ember',
    floorA: '#38261a', floorB: '#2e1f14', grout: '#1c120a',
    wallTop: '#a06a42', wallFront: '#6e452a', wallEdge: '#e8aa62',
    wallSpeck: '#a06a42', accent: '#ffb347', prop: '#ff9a3c',
    fog: '10,6,4', panelAccent: '#e08a3c',
  },
  {
    id: 'verdant', name: 'Verdant Hollow', particle: 'firefly',
    floorA: '#21331f', floorB: '#1b2b1a', grout: '#101c10',
    wallTop: '#5d8a5c', wallFront: '#3a5c40', wallEdge: '#9ed48a',
    wallSpeck: '#5d8a5c', accent: '#b8e986', prop: '#8fe388',
    fog: '4,10,6', panelAccent: '#6fae5e',
  },
  {
    id: 'crystal', name: 'Crystal Deep', particle: 'sparkle',
    floorA: '#1d1f38', floorB: '#171930', grout: '#0d0f20',
    wallTop: '#5a6fc0', wallFront: '#38477e', wallEdge: '#8fe0ff',
    wallSpeck: '#5e74c4', accent: '#7fd4ff', prop: '#b18cff',
    fog: '5,6,18', panelAccent: '#5e8fe0',
  },
  {
    id: 'void', name: 'The Void Below', particle: 'mote',
    floorA: '#251a3d', floorB: '#1f1533', grout: '#120a20',
    wallTop: '#6e52a8', wallFront: '#483372', wallEdge: '#e8c87a',
    wallSpeck: '#7058a8', accent: '#ffd76a', prop: '#c99aff',
    fog: '8,4,18', panelAccent: '#a87fe0',
  },
];

// ---- the ten levels: mazes grow, keys multiply, new threats arrive ----
export const LEVELS = [
  { name: 'First Descent',   zone: 0, w: 15, h: 11, keys: 1, wardens: 1, stalkers: 0, wraiths: 0, gems: 14, traps: 2,  braziers: 2, oilDrain: 0.52, braid: 0.10,
    whatsNew: 'Find the Brass Key. The golden portal is your way out.' },
  { name: 'Ashen Corridors', zone: 0, w: 17, h: 12, keys: 1, wardens: 2, stalkers: 0, wraiths: 0, gems: 16, traps: 5,  braziers: 2, oilDrain: 0.56, braid: 0.11,
    whatsNew: 'Spike plates guard the dead ends. Two wardens patrol.' },
  { name: 'The Bell Vault',  zone: 0, w: 19, h: 13, keys: 2, wardens: 2, stalkers: 0, wraiths: 0, gems: 18, traps: 7,  braziers: 3, oilDrain: 0.60, braid: 0.12,
    whatsNew: 'Two keys now. Alarm bells call every warden to you.' },
  { name: 'Mossgate',        zone: 1, w: 19, h: 13, keys: 2, wardens: 2, stalkers: 0, wraiths: 0, gems: 18, traps: 8,  braziers: 3, oilDrain: 0.62, braid: 0.12,
    whatsNew: 'Verdant Hollow. Slow goo clings to your boots.' },
  { name: 'The Stalker',     zone: 1, w: 21, h: 14, keys: 2, wardens: 2, stalkers: 1, wraiths: 0, gems: 20, traps: 9,  braziers: 3, oilDrain: 0.66, braid: 0.13,
    whatsNew: 'A stalker hunts by scent — it knows the corridors.' },
  { name: 'Thornheart',      zone: 1, w: 23, h: 15, keys: 3, wardens: 2, stalkers: 2, wraiths: 0, gems: 22, traps: 11, braziers: 4, oilDrain: 0.70, braid: 0.13,
    whatsNew: 'Three keys. Two stalkers. Keep the lantern fed.' },
  { name: 'Crystal Deep',    zone: 2, w: 23, h: 15, keys: 2, wardens: 2, stalkers: 1, wraiths: 1, gems: 22, traps: 11, braziers: 4, oilDrain: 0.72, braid: 0.14,
    whatsNew: 'A wraith drifts through walls. Flash it to stop it.' },
  { name: 'The Singing Dark',zone: 2, w: 25, h: 16, keys: 3, wardens: 2, stalkers: 2, wraiths: 2, gems: 24, traps: 13, braziers: 4, oilDrain: 0.76, braid: 0.14,
    whatsNew: 'Two wraiths sing in the crystal. Oil burns faster.' },
  { name: 'Void Below',      zone: 3, w: 27, h: 17, keys: 3, wardens: 3, stalkers: 2, wraiths: 2, gems: 26, traps: 15, braziers: 5, oilDrain: 0.80, braid: 0.15,
    whatsNew: 'The Void Below. Everything down here is hungry.' },
  { name: 'Lanternfall',     zone: 3, w: 29, h: 18, keys: 3, wardens: 3, stalkers: 3, wraiths: 2, gems: 28, traps: 17, braziers: 5, oilDrain: 0.85, braid: 0.15,
    whatsNew: 'The last descent. Light the way home, keeper.' },
];

export const KEY_NAMES = ['Brass Key', 'Silver Key', 'Crystal Key'];
export const KEY_COLORS = ['#ffb347', '#dfe6f2', '#7fd4ff'];

// Deterministic RNG so staged screenshots and levels are reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Small stable hash for per-tile decoration (same tile, same look).
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatScore(n) {
  return Math.floor(n).toLocaleString('en-US');
}
