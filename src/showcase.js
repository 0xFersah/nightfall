import { labels } from './specials.js';

export const showcase = {
  vs:1.5, entrance:1.25, round:.45, arenaCut:43.43,
  ko:58.7, victory:59.85, card:61.25, end:63.55,
  health:150
};

// Times are seconds from the first frame. A title starts a new caption.
// Untitled cues handle footwork, responses and the rest of a combination.
const cues = [
  [4.84,0,'walk','Advance'],
  [5.68,0,'dash','Dash'],
  [6.56,0,'punch','Punch'],
  [7.45,1,'sweep','Low Kick'],
  [8.16,1,'kick','Roundhouse'],
  [8.55,0,'block','Block'],
  [9.69,1,'roll_kick','Rolling Kick'],
  [11.06,1,'heavy'], [11.10,0,'dodge','Dodge'],
  [11.83,0,'heavy','Heavy Elbow'],
  [13.11,0,'flip','Backflip'],
  [14.04,0,'orb',true],
  [15.60,1,'swarm',true],
  [17.16,1,'cloak',true],
  [18.21,0,'shadow',true],

  [19.51,1,'walk',null,-1], [19.82,0,'jump','Forward Jump'], [20.23,1,'idle'],
  [20.96,1,'punch','Punch Combo',1,'combo'], [21.41,1,'punch'], [21.86,1,'combo'],
  [23.57,1,'jump','Jump',0], [24.14,1,'airJab','Air Punch'],
  [25.15,1,'jump','Back Jump',-1],
  [25.6,0,'walk'], [26.08,0,'idle'], [26.33,1,'jump','Flying Kick',1,'flight'], [26.73,1,'flight'],
  [27.78,0,'spin','Capoeira'],
  [29.45,0,'dash',null,-1],
  [30.81,1,'geyser',true],
  [32.82,1,'crimson',true], [33.91,1,'punch'],
  [34.98,0,'hurricane_kick',true],
  [36.67,1,'walk',null,-1], [36.68,0,'slam',true], [37.24,1,'idle'],
  [37.77,0,'flip'],
  [38.68,0,'jump','Dive Kick',1,'dive'], [38.80,1,'walk'], [39.04,0,'dive'],
  [39.76,1,'walk'], [39.86,0,'launcher','Uppercut'], [39.97,1,'idle'],
  [40.70,0,'punch','Air Juggle',1,'combo'], [41.15,0,'punch'], [41.60,0,'combo'],

  [43.08,0,'walk',null,-1], [43.42,0,'idle'],
  [43.43,1,'draw','Draw Twin Blades'],
  [45.47,0,'walk'], [45.74,0,'idle'],
  [45.80,1,'combo','Sword Combo',1,'swordCombo'],
  [48.00,1,'kick','Leaping Strike',1,'swordJump'],
  [49.50,1,'block','Sword Block'], [49.58,0,'kick'],
  [50.85,1,'sheath','Sheathe Blades'],

  [51.98,0,'dash',null,-1], [51.98,1,'dash',null,-1],
  [52.78,0,'orb','Void Orb vs Blood Swarm',1,'clash'], [52.78,1,'swarm'],
  [54.11,0,'special','Super']
];

// Leave the roundhouse caption up through contact. Introduce the neutral
// jump during the preceding combo's recovery so both inputs are readable.
const captions = cues.filter(cue=>cue[3]).map(([at,i,move,title,dir=1,input=move])=>({
  at: at + (move==='block' ? .31 : move==='jump' && dir===0 ? -.24 : 0),
  i, move, dir, input,
  name: title===true ? labels[move] : title, clash: input==='clash'
}));

export function directShowcase(game) {
  const caption = captions[game.captionIndex];
  if (caption && game.elapsed+1e-6>=caption.at) {
    const until = captions[++game.captionIndex]?.at ?? game.elapsed+3.35;
    game.beat = {...caption, until};
  }
  while (game.cue<cues.length && game.elapsed+1e-6>=cues[game.cue][0]) {
    const [,i,move,,dir=1] = cues[game.cue++];
    game.begin(game.fighters[i],move,dir);
  }
}
