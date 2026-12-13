// The eighteen collectible charms: passive relics hidden in dead ends and
// granted by shrines. Each one has a real, always-on effect while carried;
// the HUD lists the equipped row and the results screen shows the haul.

export const CHARMS = [
  { id: 'swift-wick',   name: 'Swift Wick',    glyph: '»', color: '#ffd76a',
    desc: '+12% move speed' },
  { id: 'iron-heart',   name: 'Iron Heart',    glyph: '♥', color: '#ff8aa0',
    desc: '+1 life when found, hearts heal more' },
  { id: 'greedy-eye',   name: 'Greedy Eye',    glyph: '◉', color: '#6ee7ff',
    desc: 'Gems worth +50% score' },
  { id: 'deep-lantern', name: 'Deep Lantern',  glyph: '✦', color: '#ffb347',
    desc: 'Oil drains 25% slower, light reaches further' },
  { id: 'soft-boots',   name: 'Soft Boots',    glyph: '≈', color: '#a8e88a',
    desc: 'Slow goo barely holds you' },
  { id: 'second-wind',  name: 'Second Wind',   glyph: '↻', color: '#8fe388',
    desc: 'Survive one fatal hit per run' },
  { id: 'miser-knot',   name: "Miser's Knot",  glyph: '§', color: '#e8c87a',
    desc: '+1 charge to every tool when found' },
  { id: 'echo-ear',     name: 'Echo Ear',      glyph: '♪', color: '#7fe8ff',
    desc: 'Compass + Echo Bell recharge twice as fast' },
  { id: 'thorn-charm',  name: 'Thorn Charm',   glyph: '✚', color: '#ffb3d9',
    desc: 'Lantern Flash reaches further, stuns longer' },
  { id: 'golden-touch', name: 'Golden Touch',  glyph: '◆', color: '#ffe9a8',
    desc: 'Keys and level clears pay bonus score' },
  { id: 'quiet-step',   name: 'Quiet Step',    glyph: '·', color: '#c9d6ea',
    desc: 'Wardens see less far, stalkers hunt slower' },
  { id: 'lucky-coin',   name: 'Lucky Coin',    glyph: '◎', color: '#ffd76a',
    desc: 'Near misses pay +50% score' },
  { id: 'portal-pearl', name: 'Portal Pearl',  glyph: '◐', color: '#5ff2ff',
    desc: 'Portals recharge in 0.8s, pay double' },
  { id: 'gate-warden',  name: 'Gate Warden',   glyph: '⚿', color: '#ffb3b3',
    desc: 'Gate slips pay double score' },
  { id: 'ember-heart',  name: 'Ember Heart',   glyph: '♨', color: '#ff9a3c',
    desc: 'Oil flasks and braziers give +60%' },
  { id: 'north-star',   name: 'North Star',    glyph: '✧', color: '#ffe9a8',
    desc: 'Compass Pulse lasts twice as long' },
  { id: 'wraith-ward',  name: 'Wraith Ward',   glyph: '☽', color: '#c99aff',
    desc: 'Wraiths drift 30% slower' },
  { id: 'gem-magnet',   name: 'Gem Magnet',    glyph: '⌖', color: '#7fe8a8',
    desc: 'Gems in reach fly to your lantern' },
];

export const CHARM_BY_ID = Object.fromEntries(CHARMS.map((c) => [c.id, c]));

export function hasCharm(G, id) {
  return Array.isArray(G.charms) && G.charms.includes(id);
}

// Which charm a level hides: the eighteen cycle through the twenty-four
// levels, offset so a zone never repeats its own relic.
export function charmForLevel(levelIndex) {
  return CHARMS[(levelIndex * 5 + 2) % CHARMS.length].id;
}
