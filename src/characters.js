// Slots 0 and 1 start on the left and right. Paths are relative to index.html.
// Scale multiplies the normalized 1.8 m body. Use a Mixamo rig facing +Z.
// Distances in metres. Attack reach already includes the standard hurt radius.
const standardBody = { radius:.19, bottom:.13, top:1.88, handReach:0, kickReach:0 };

export const characters = [
  {
    model: './assets/characters/fighter1.glb', sizeMB: 8.95,
    name: 'Kael', title: 'The Hollow Blade', scale: 1, voice: 'rough', recordings:'kael',
    colors: { bright:'#60eaff', shade:'#087496', rim:'#47bcff', backdrop:'#051a2b' },
    intro: 'victory',
    portraitOffset: [0,.028], portraitSize: .46,
    body: standardBody
  },
  {
    model: './assets/characters/fighter2.fbx', sizeMB: 16.13,
    name: 'Vespera', title: 'Queen of the Crimson Night', scale: 1.05, voice: 'sharp', recordings:'vespera',
    colors: { bright:'#ff6964', shade:'#a80b24', rim:'#ff3721', backdrop:'#270910' },
    intro: 'hook_combo', portraitOffset: [-.041,-.01], portraitSize: .46,
    // Handle and palm are fractions of the outer span and knuckle distance.
    // Depth in rig cm, direction slopes along local Y/Z, roll in radians.
    swords: {
      Right: { handle:.66, palm:.80, depth:4, rake:.14, splay:-.08, roll:0 },
      Left:  { handle:.66, palm:.80, depth:4, rake:.14, splay:-.08, roll:0 }
    },
    body: standardBody
  }
];
