// Shrine dilemmas: stepping on a shrine altar opens a choice modal over
// the live maze — every blessing is chained to a curse. Definitions only;
// main.js applies the chosen effect id so all state changes stay in one
// place. Each dilemma offers two opposed bargains.

export const DILEMMAS = [
  {
    id: 'oil-or-wardens', title: 'THE SHRINE OF EMBERS',
    choices: [
      { blessing: '+2 oil flasks, lantern full', curse: 'Wardens move 15% faster',
        effect: 'oil-wardens' },
      { blessing: 'Full heal, +1 life', curse: 'The maze re-darkens',
        effect: 'heal-darken' },
    ],
  },
  {
    id: 'charm-or-stalker', title: 'THE SHRINE OF RELICS',
    choices: [
      { blessing: 'A random charm, yours to keep', curse: 'A stalker joins the hunt',
        effect: 'charm-stalker' },
      { blessing: '+2 charges to every tool', curse: 'Lose 30 lantern oil',
        effect: 'tools-oil' },
    ],
  },
  {
    id: 'gold-or-blood', title: 'THE SHRINE OF GREED',
    choices: [
      { blessing: '+1,200 score, gems rain', curse: 'Hunters smell richer prey: faster',
        effect: 'gold-hunters' },
      { blessing: 'Reveal half the labyrinth map', curse: 'Every hunter knows where you are',
        effect: 'map-alert' },
    ],
  },
  {
    id: 'breaker-or-traps', title: 'THE SHRINE OF STONE',
    choices: [
      { blessing: '+3 wall breaker charges', curse: 'Every trap re-arms at once',
        effect: 'breaker-traps' },
      { blessing: '+1 life, oil full', curse: 'Oil drains 40% faster this level',
        effect: 'life-drain' },
    ],
  },
  {
    id: 'speed-or-dark', title: 'THE SHRINE OF WINDS',
    choices: [
      { blessing: 'Move 18% faster this level', curse: 'Lantern light shrinks',
        effect: 'speed-dark' },
      { blessing: 'Stun every hunter for 5 seconds', curse: 'Lose 500 score',
        effect: 'stun-score' },
    ],
  },
  {
    id: 'echo-or-bell', title: 'THE SHRINE OF ECHOES',
    choices: [
      { blessing: 'Echo Bell reveals all, free', curse: 'An alarm bell rings out',
        effect: 'echo-bell' },
      { blessing: '+8 breadcrumbs, +2 leap charges', curse: 'The rival ghost surges ahead',
        effect: 'crumbs-rival' },
    ],
  },
];

export function dilemmaFor(seed, levelIndex) {
  return DILEMMAS[Math.abs(seed + levelIndex * 3) % DILEMMAS.length];
}
