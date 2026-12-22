// Seconds from the first rendered frame. Cues issue moves, never direct hits.
// Both modes use the same active frames, collisions, damage, hitstop and KO.
export const reel = {
  vs: 2.5, entrance: 1.7, round: 1.29,
  meterRate: .9,
  ko: 31.15,
  victory: 33.30,
  card: 34.55,
  end: 35.90
};

const cues = [
  [7.68, 0, 'walk', -1], [7.68, 1, 'walk', -1],
  [8.16, 0, 'orb'], [8.16, 1, 'swarm'],
  [9.01, 0, 'dash'], [9.59, 0, 'dash'],
  [9.95, 1, 'cloak'], [10.22, 0, 'jump'], [10.54, 0, 'dive'],
  [11.19, 0, 'launcher'],
  [12.03, 0, 'punch'], [12.48, 0, 'punch'], [12.93, 0, 'combo'],
  [14.32, 0, 'shadow'],
  [15.60, 1, 'geyser'], [16.86, 1, 'dash'],
  [17.51, 1, 'kick'],
  [18.38, 1, 'draw'], [18.93, 1, 'heavy'],
  [20.23, 0, 'shadow'], [20.59, 1, 'block'],
  [21.16, 1, 'flip'], [22.05, 1, 'crimson'],
  [22.77, 0, 'hurricane_kick'], [22.98, 1, 'block'],
  [24.00, 1, 'combo'], [25.64, 0, 'dash', -1],
  [25.95, 1, 'special']
];

export function direct(game) {
  while (game.cue < cues.length && game.elapsed + 1e-6 >= cues[game.cue][0]) {
    const [, i, move, dir = 1] = cues[game.cue++];
    game.begin(game.fighters[i], move, dir);
  }
}
