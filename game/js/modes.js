// The four modes: Campaign (the 24-level descent), Endless Descent
// (procedural depths past the last gate, zones cycling, hunters scaling),
// Daily Maze (six gates seeded by today's date — same maze for everyone,
// all day) and Boss Rush (the six boss gates back to back). A mode only
// decides the level sequence, seeds and scaling; every gate itself is
// the same honest maze game.

import { LEVELS } from './config.js';

export const MODES = [
  {
    id: 'campaign', name: 'CAMPAIGN', short: 'CAMPAIGN', glyph: '♜',
    desc: '24 levels · 6 zones · 6 bosses',
    detail: 'The full descent, gate by gate.',
  },
  {
    id: 'endless', name: 'ENDLESS DESCENT', short: 'ENDLESS', glyph: '▼',
    desc: 'Depths past the last gate',
    detail: 'Zones cycle, hunters multiply. How deep?',
  },
  {
    id: 'daily', name: 'DAILY MAZE', short: 'DAILY', glyph: '☀',
    desc: '6 gates seeded by today',
    detail: 'One date, one labyrinth, one run.',
  },
  {
    id: 'bossrush', name: 'BOSS RUSH', short: 'BOSS RUSH', glyph: '♛',
    desc: '6 boss gates back to back',
    detail: 'No warm-up. Every gate has a tyrant.',
  },
];

export const MODE_BY_ID = Object.fromEntries(MODES.map((m) => [m.id, m]));

const BOSS_STAGES = [3, 7, 11, 15, 19, 23];
const DAILY_STAGES = [1, 5, 9, 13, 17, 23];

// How many gates the mode runs (Infinity for endless).
export function modeStageCount(mode) {
  if (mode === 'campaign') return LEVELS.length;
  if (mode === 'bossrush') return BOSS_STAGES.length;
  if (mode === 'daily') return DAILY_STAGES.length;
  return Infinity;
}

// Campaign level index (0-23) behind a mode stage — drives zone, boss,
// rival and the descent pips. Endless cycles the campaign forever.
export function levelIndexForStage(mode, stage) {
  if (mode === 'bossrush') return BOSS_STAGES[Math.min(stage, BOSS_STAGES.length - 1)];
  if (mode === 'daily') return DAILY_STAGES[Math.min(stage, DAILY_STAGES.length - 1)];
  return stage % LEVELS.length;
}

// The level definition for a stage. Past the campaign's end, endless
// depths synthesise harder gates: bigger mazes, more hunters, faster
// oil burn, a boss every fourth depth.
export function defForStage(mode, stage) {
  const levelIndex = levelIndexForStage(mode, stage);
  const base = LEVELS[levelIndex];
  if (mode !== 'endless' || stage < LEVELS.length) return base;
  const depth = stage - LEVELS.length + 1; // 1, 2, 3… past Lanternfall
  const zone = stage % 6;
  return {
    ...base,
    name: `Depth ${stage + 1} — ${base.name}`,
    zone,
    w: Math.min(37, base.w + Math.floor(depth / 2)),
    h: Math.min(23, base.h + Math.floor(depth / 3)),
    keys: 3,
    wardens: Math.min(5, Math.max(3, base.wardens) + Math.floor(depth / 3)),
    stalkers: Math.min(4, Math.max(2, base.stalkers) + Math.floor(depth / 2)),
    wraiths: Math.min(4, Math.max(2, base.wraiths) + Math.floor(depth / 4)),
    gems: Math.max(30, base.gems) + depth,
    traps: Math.max(16, base.traps) + Math.floor(depth / 2),
    boss: stage % 4 === 3,
    rival: stage % 3 === 2,
    oilDrain: Math.min(1.25, base.oilDrain + depth * 0.02),
    whatsNew: `Depth ${stage + 1}. The labyrinth keeps inventing itself.`,
  };
}

// Date seed for the daily maze: same for every keeper on the same day.
export function dailySeed(date = new Date()) {
  return date.getFullYear() * 372 + (date.getMonth() + 1) * 31 + date.getDate();
}

// Maze seed for a stage: daily is date-locked, the rest ride the run seed.
export function seedForStage(mode, stage, runSeed) {
  if (mode === 'daily') return dailySeed() * 7919 + stage * 104729;
  return runSeed + stage * 7919;
}

// HUD label for the current gate, e.g. "LEVEL 12 OF 24", "DEPTH 27".
export function stageLabel(mode, stage) {
  if (mode === 'campaign') return `LEVEL ${stage + 1} OF 24`;
  if (mode === 'endless') return `DEPTH ${stage + 1}`;
  if (mode === 'daily') return `DAILY GATE ${stage + 1} OF 6`;
  return `BOSS RUSH GATE ${stage + 1} OF 6`;
}
