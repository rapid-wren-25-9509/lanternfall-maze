// LANTERNFALL configuration: canvas layout grid, six zone palettes, the
// twenty-four levels (four per zone, a boss warden guarding each zone's
// last gate), and every tuning number the other modules share.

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
// R4 zoom: TILE 38 (R3 was 30, +27%) puts ~10.5x7 cells in the viewport, so
// the keeper, hunters and boss read as big characters at thumbnail size.
export const TILE = 38;          // pixels per tile
export const CELL = TILE * 2;    // pixels per maze cell (76)

// ---- tuning ----
export const TUNING = {
  playerSpeed: 4.45,        // cells per second
  wardenSpeed: 2.95,
  wardenChaseSpeed: 3.85,
  stalkerSpeed: 3.55,
  wraithSpeed: 1.72,
  bossSpeed: 3.55,          // boss warden hunt speed, grows per phase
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
  startLeapCharges: 3,
  startSmokeCharges: 3,
  startEchoCharges: 3,
  startSlickCharges: 4,
  leapCooldown: 3.5,
  smokeSeconds: 4,
  smokeCooldown: 6,
  echoSeconds: 5,
  echoCooldown: 8,
  slickCooldown: 3,
  slickSlowSeconds: 3,
  revealRadius: 3.35,       // cells marked explored around the keeper
  invulnerableSeconds: 1.25,
  gemScore: 50,
  keyScore: 200,
  clearScore: 500,
  noDamageBonus: 300,
  objectiveBonus: 150,
  nearMissScore: 250,
  fireflyScore: 150,        // freeing a caged firefly (before combo)
  firefliesPerLevel: 5,     // caged in dead ends, followers orbit the keeper
  comboWindow: 4,           // seconds to chain the next scoring pickup
  bossBanishScore: 1000,
  rivalBeatScore: 400,
  medalScore: 150,
  gatePeriod: 8,            // seconds between shifting-gate flips
  gateSlipScore: 150,       // slipping through a gate just before it closes
  gateSlipWindow: 1.3,      // seconds before close that counts as a slip
  portalCooldown: 2,        // seconds before a portal can fire again
  portalScore: 100,         // folding through a portal pair
};

// ---- zones: palette changes per descent band; the exit is always gold ----
export const ZONES = [
  {
    // R4 cover zone: warm copper and gold with ember rain — a deliberate
    // warm pop against the teal lantern-clone field.
    id: 'ember', name: 'Ember Halls', particle: 'ember',
    floorA: '#633d22', floorB: '#4c2e1a', grout: '#241207',
    wallTop: '#c47c3e', wallFront: '#7d4a26', wallEdge: '#ffc46a',
    wallSpeck: '#c47c3e', accent: '#ffc46a', prop: '#ff9a3c',
    fog: '14,7,3', panelAccent: '#e08a3c',
  },
  {
    id: 'verdant', name: 'Verdant Hollow', particle: 'petal',
    floorA: '#2c4526', floorB: '#21351f', grout: '#101c10',
    wallTop: '#5d8a5c', wallFront: '#3a5c40', wallEdge: '#9ed48a',
    wallSpeck: '#5d8a5c', accent: '#b8e986', prop: '#8fe388',
    fog: '4,10,6', panelAccent: '#6fae5e',
  },
  {
    // The cover zone: teal floodwater, gold trim, lily pads and ripples —
    // a deliberate contrast against every brown lantern maze in the field.
    id: 'flooded', name: 'Flooded Crypt', particle: 'ripple',
    floorA: '#1a6468', floorB: '#124e57', grout: '#0a323c',
    wallTop: '#3bb3a6', wallFront: '#1f6f72', wallEdge: '#ffd76a',
    wallSpeck: '#3fb3a6', accent: '#5ff2d8', prop: '#ffd76a',
    fog: '3,16,20', panelAccent: '#2ec4b6',
  },
  {
    id: 'crystal', name: 'Crystal Deep', particle: 'sparkle',
    floorA: '#2a2e5c', floorB: '#1e2142', grout: '#0d0f20',
    wallTop: '#6c82d4', wallFront: '#44559a', wallEdge: '#8fe0ff',
    wallSpeck: '#5e74c4', accent: '#7fd4ff', prop: '#b18cff',
    fog: '5,6,18', panelAccent: '#5e8fe0',
  },
  {
    // Deep indigo and gold: star charts, orreries, constellation inlay.
    id: 'observatory', name: 'Gilded Observatory', particle: 'starmote',
    floorA: '#2e2966', floorB: '#211d52', grout: '#0e0c2a',
    wallTop: '#6e60bc', wallFront: '#483e8c', wallEdge: '#ffd76a',
    wallSpeck: '#7a6fd0', accent: '#ffd76a', prop: '#ffe9a8',
    fog: '7,6,26', panelAccent: '#c9a45c',
  },
  {
    id: 'void', name: 'The Void Below', particle: 'mote',
    floorA: '#37275c', floorB: '#281c44', grout: '#120a20',
    wallTop: '#6e52a8', wallFront: '#483372', wallEdge: '#e8c87a',
    wallSpeck: '#7058a8', accent: '#ffd76a', prop: '#c99aff',
    fog: '8,4,18', panelAccent: '#a87fe0',
  },
];

// ---- the twenty-four levels: mazes grow, keys multiply, new threats
// arrive, every fourth gate is held by a named boss warden, shrines offer
// dilemmas, charms hide in dead ends, and a ghost rival races some levels.
export const LEVELS = [
  { name: 'First Descent',   zone: 0, w: 15, h: 11, keys: 1, wardens: 1, stalkers: 0, wraiths: 0, gems: 14, traps: 2,  braziers: 2, shrines: 0, oilDrain: 0.52, braid: 0.10,
    whatsNew: 'Find the Brass Key. The golden portal is your way out.' },
  { name: 'Ashen Corridors', zone: 0, w: 17, h: 12, keys: 1, wardens: 2, stalkers: 0, wraiths: 0, gems: 16, traps: 5,  braziers: 2, shrines: 1, oilDrain: 0.56, braid: 0.11,
    whatsNew: 'A shrine waits in the dark. Every blessing has a price.' },
  { name: 'The Bell Vault',  zone: 0, w: 19, h: 13, keys: 2, wardens: 2, stalkers: 0, wraiths: 0, gems: 18, traps: 7,  braziers: 3, shrines: 1, rival: true, oilDrain: 0.60, braid: 0.12,
    whatsNew: 'Two keys — and a ghost rival races you to the gate.' },
  { name: 'Gate of Cinders', zone: 0, w: 20, h: 13, keys: 2, wardens: 2, stalkers: 1, wraiths: 0, gems: 19, traps: 8,  braziers: 3, shrines: 1, boss: true, oilDrain: 0.62, braid: 0.12,
    whatsNew: 'THE CINDER TYRANT holds this gate. Flash it to break it.' },
  { name: 'Mossgate',        zone: 1, w: 20, h: 14, keys: 2, wardens: 2, stalkers: 1, wraiths: 0, gems: 19, traps: 8,  braziers: 3, shrines: 1, oilDrain: 0.63, braid: 0.12,
    whatsNew: 'Verdant Hollow. Slow goo clings to your boots.' },
  { name: 'The Stalker',     zone: 1, w: 21, h: 14, keys: 2, wardens: 2, stalkers: 1, wraiths: 0, gems: 20, traps: 9,  braziers: 3, shrines: 1, rival: true, oilDrain: 0.66, braid: 0.13,
    whatsNew: 'A stalker hunts by scent. Smoke Veil breaks its trail.' },
  { name: 'Thornheart',      zone: 1, w: 23, h: 15, keys: 3, wardens: 2, stalkers: 2, wraiths: 0, gems: 22, traps: 11, braziers: 4, shrines: 2, oilDrain: 0.70, braid: 0.13,
    whatsNew: 'Three keys. Two stalkers. Leap Boots clear the traps.' },
  { name: 'Court of Thorns', zone: 1, w: 24, h: 15, keys: 3, wardens: 2, stalkers: 2, wraiths: 0, gems: 23, traps: 12, braziers: 4, shrines: 1, boss: true, rival: true, oilDrain: 0.72, braid: 0.13,
    whatsNew: 'MOTHER OF THORNS guards the hollow heart.' },
  { name: 'The Sunken Steps',zone: 2, w: 24, h: 15, keys: 2, wardens: 2, stalkers: 1, wraiths: 1, gems: 23, traps: 11, braziers: 4, shrines: 1, oilDrain: 0.72, braid: 0.14,
    whatsNew: 'Flooded Crypt. Teal water, gold trim, drowned bells.' },
  { name: 'Lilywater Maze',  zone: 2, w: 25, h: 16, keys: 3, wardens: 2, stalkers: 2, wraiths: 1, gems: 24, traps: 12, braziers: 4, shrines: 2, rival: true, oilDrain: 0.74, braid: 0.14,
    whatsNew: 'Oil Slick slows anything that wades after you.' },
  { name: 'The Drowned Choir',zone: 2, w: 26, h: 16, keys: 3, wardens: 3, stalkers: 2, wraiths: 1, gems: 25, traps: 13, braziers: 4, shrines: 1, oilDrain: 0.76, braid: 0.14,
    whatsNew: 'Echo Bell rings keys and traps onto your map.' },
  { name: "Bellkeeper's Deep",zone: 2, w: 27, h: 17, keys: 3, wardens: 2, stalkers: 2, wraiths: 1, gems: 26, traps: 14, braziers: 5, shrines: 2, boss: true, rival: true, oilDrain: 0.78, braid: 0.15,
    whatsNew: 'THE DROWNED BELLKEEPER tolls for the keeper.' },
  { name: 'Crystal Deep',    zone: 3, w: 27, h: 17, keys: 3, wardens: 2, stalkers: 2, wraiths: 1, gems: 26, traps: 13, braziers: 5, shrines: 2, oilDrain: 0.78, braid: 0.14,
    whatsNew: 'A wraith drifts through walls. Flash it to stop it.' },
  { name: 'The Singing Dark',zone: 3, w: 28, h: 17, keys: 3, wardens: 2, stalkers: 2, wraiths: 2, gems: 27, traps: 14, braziers: 5, shrines: 2, rival: true, oilDrain: 0.80, braid: 0.14,
    whatsNew: 'Two wraiths sing in the crystal. Oil burns faster.' },
  { name: 'Prism Shrine',    zone: 3, w: 29, h: 18, keys: 3, wardens: 3, stalkers: 2, wraiths: 2, gems: 28, traps: 15, braziers: 5, shrines: 2, oilDrain: 0.82, braid: 0.15,
    whatsNew: 'Shrines of prism-light. Choose, and pay.' },
  { name: 'Heart of the Prism',zone: 3, w: 30, h: 18, keys: 3, wardens: 2, stalkers: 3, wraiths: 2, gems: 29, traps: 16, braziers: 5, shrines: 1, boss: true, oilDrain: 0.84, braid: 0.15,
    whatsNew: 'THE SINGING PRISM bends every corridor.' },
  { name: 'Star Chart Halls',zone: 4, w: 30, h: 18, keys: 3, wardens: 3, stalkers: 2, wraiths: 2, gems: 29, traps: 15, braziers: 5, shrines: 2, rival: true, oilDrain: 0.84, braid: 0.15,
    whatsNew: 'Gilded Observatory. Constellations underfoot.' },
  { name: 'The Orrery',      zone: 4, w: 31, h: 19, keys: 3, wardens: 3, stalkers: 3, wraiths: 2, gems: 30, traps: 16, braziers: 5, shrines: 2, oilDrain: 0.86, braid: 0.15,
    whatsNew: 'Brass planets turn above the maze. So do hunters.' },
  { name: 'Telescope Row',   zone: 4, w: 31, h: 19, keys: 3, wardens: 3, stalkers: 3, wraiths: 2, gems: 31, traps: 17, braziers: 6, shrines: 2, rival: true, oilDrain: 0.88, braid: 0.16,
    whatsNew: 'Every telescope points at you. Keep moving.' },
  { name: 'The Starless Dome',zone: 4, w: 32, h: 20, keys: 3, wardens: 3, stalkers: 3, wraiths: 2, gems: 32, traps: 18, braziers: 6, shrines: 1, boss: true, rival: true, oilDrain: 0.90, braid: 0.16,
    whatsNew: 'THE STARLESS ASTRONOMER has charted your death.' },
  { name: 'Void Below',      zone: 5, w: 32, h: 20, keys: 3, wardens: 3, stalkers: 3, wraiths: 2, gems: 32, traps: 18, braziers: 6, shrines: 2, oilDrain: 0.90, braid: 0.16,
    whatsNew: 'The Void Below. Everything down here is hungry.' },
  { name: 'The Long Dark',   zone: 5, w: 33, h: 20, keys: 3, wardens: 3, stalkers: 3, wraiths: 3, gems: 33, traps: 19, braziers: 6, shrines: 2, rival: true, oilDrain: 0.92, braid: 0.16,
    whatsNew: 'Three wraiths. One lantern. No mercy.' },
  { name: 'Lantern Graveyard',zone: 5, w: 34, h: 21, keys: 3, wardens: 4, stalkers: 3, wraiths: 3, gems: 34, traps: 20, braziers: 6, shrines: 2, oilDrain: 0.94, braid: 0.16,
    whatsNew: 'A thousand dead lanterns. Yours still burns.' },
  { name: 'Lanternfall',     zone: 5, w: 35, h: 21, keys: 3, wardens: 3, stalkers: 3, wraiths: 3, gems: 36, traps: 22, braziers: 7, shrines: 2, boss: true, rival: true, oilDrain: 0.96, braid: 0.17,
    whatsNew: 'THE LANTERN EATER waits at the last gate. Light the way home.' },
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
