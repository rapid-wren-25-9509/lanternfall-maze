// The six zone bosses: a named, oversized warden holds the last gate of
// every zone. Lantern Flash cracks its guard (three flashes banish it);
// each crack makes it faster and calls a stalker to its side. The boss
// bar across the top of the viewport tracks guard and phase.

export const BOSSES = [
  { zone: 0, name: 'THE CINDER TYRANT',       epithet: 'Keeper of the Gate of Cinders',
    body: '#7a3226', trim: '#ffb347', eye: '#ffd76a', cape: '#4a1610' },
  { zone: 1, name: 'MOTHER OF THORNS',        epithet: 'Heart of the Verdant Hollow',
    body: '#2e5c34', trim: '#b8e986', eye: '#d8f79a', cape: '#16301c' },
  { zone: 2, name: 'THE DROWNED BELLKEEPER',  epithet: 'It tolls for the keeper',
    body: '#14555e', trim: '#ffd76a', eye: '#5ff2d8', cape: '#082e38' },
  { zone: 3, name: 'THE SINGING PRISM',       epithet: 'Every corridor bends around it',
    body: '#3a4a9e', trim: '#8fe0ff', eye: '#b18cff', cape: '#1c2454' },
  { zone: 4, name: 'THE STARLESS ASTRONOMER', epithet: 'It has charted your death',
    body: '#342a72', trim: '#ffd76a', eye: '#ffe9a8', cape: '#171238' },
  { zone: 5, name: 'THE LANTERN EATER',       epithet: 'The last light is its supper',
    body: '#4a2c7a', trim: '#e8c87a', eye: '#ff8a8a', cape: '#221040' },
];

export function bossForZone(zoneIndex) {
  return BOSSES[zoneIndex] || BOSSES[0];
}

// Guard points: three lantern flashes banish a boss.
export const BOSS_MAX_GUARD = 99;
export const BOSS_FLASH_DAMAGE = 34;
