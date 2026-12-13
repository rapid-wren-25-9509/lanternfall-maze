// The twenty-four medals: earned live during the run, toasted the moment
// they land, and laid out lit-or-dim on the results screen. Awarding
// logic lives in main.js; this file is the catalogue.

export const MEDALS = [
  { id: 'first-light',    name: 'First Light',    glyph: '✦', color: '#ffd76a', desc: 'Find your first key' },
  { id: 'portal-keeper',  name: 'Portal Keeper',  glyph: '◆', color: '#ffe9a8', desc: 'Open a golden exit' },
  { id: 'untouched',      name: 'Untouched',      glyph: '♥', color: '#8fe388', desc: 'Clear a level unhurt' },
  { id: 'speedrunner',    name: 'Speedrunner',    glyph: '»', color: '#ffb347', desc: 'Beat par time' },
  { id: 'gem-hoarder',    name: 'Gem Hoarder',    glyph: '◉', color: '#6ee7ff', desc: 'Gather 40 gems in a run' },
  { id: 'boss-stunner',   name: 'Boss Stunner',   glyph: '✚', color: '#ff8a8a', desc: 'Flash a boss warden' },
  { id: 'boss-banisher',  name: 'Boss Banisher',  glyph: '♛', color: '#ffd76a', desc: 'Banish a boss warden' },
  { id: 'close-shave',    name: 'Close Shave',    glyph: '≈', color: '#ffb3d9', desc: 'Score a near miss' },
  { id: 'escape-artist',  name: 'Escape Artist',  glyph: '↻', color: '#b18cff', desc: 'Reach a x5 escape streak' },
  { id: 'flash-master',   name: 'Flash Master',   glyph: '☀', color: '#fff3c4', desc: 'Stun 3 hunters at once' },
  { id: 'breacher',       name: 'Breacher',       glyph: '⚒', color: '#c9d6ea', desc: 'Smash 3 walls in a run' },
  { id: 'toolbox',        name: 'Full Toolbox',   glyph: '§', color: '#7fe8ff', desc: 'Use all 8 tools in a run' },
  { id: 'charm-collector',name: 'Charm Collector',glyph: '◎', color: '#e8c87a', desc: 'Carry 4 charms at once' },
  { id: 'shrine-devotee', name: 'Shrine Devotee', glyph: '†', color: '#a8e88a', desc: 'Make 3 shrine choices' },
  { id: 'trailblazer',    name: 'Trailblazer',    glyph: '·', color: '#7fe8ff', desc: 'Drop 10 breadcrumbs' },
  { id: 'oil-keeper',     name: 'Oil Keeper',    glyph: '✧', color: '#ffb347', desc: 'Clear a level with 70% oil' },
  { id: 'ghost-beater',   name: 'Ghost Beater',   glyph: '☾', color: '#aee6ff', desc: 'Beat the rival to the exit' },
  { id: 'zone-clear',     name: 'Zone Clear',     glyph: '★', color: '#ffd76a', desc: 'Escape a boss gate level' },
  { id: 'gate-runner',    name: 'Gate Runner',    glyph: '⚿', color: '#ffb3b3', desc: 'Slip 3 closing gates' },
  { id: 'portal-hopper',  name: 'Portal Hopper',  glyph: '◐', color: '#5ff2ff', desc: 'Fold through 3 portals' },
  { id: 'combo-king',     name: 'Combo King',     glyph: '♔', color: '#ffd76a', desc: 'Reach a x5 combo chain' },
  { id: 'deep-diver',     name: 'Deep Diver',     glyph: '▼', color: '#7fd4ff', desc: 'Reach Depth 8 in Endless' },
  { id: 'daily-keeper',   name: 'Daily Keeper',   glyph: '☀', color: '#ffe9a8', desc: 'Finish the Daily Maze' },
  { id: 'rush-royalty',   name: 'Rush Royalty',   glyph: '♛', color: '#ff8aa0', desc: 'Clear 3 Boss Rush gates' },
];

export const MEDAL_BY_ID = Object.fromEntries(MEDALS.map((m) => [m.id, m]));
