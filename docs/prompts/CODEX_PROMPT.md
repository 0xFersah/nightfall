Build a polished browser-based 3D fighting game called "NIGHTFALL" in this folder, using Three.js. It is for a 30-second gameplay video on Twitter/X and will be published on GitHub Pages, so visual impact and "game feel" matter most.

## Assets (already in this folder, all from Mixamo, all use the standard `mixamorig` skeleton)
- assets/characters/fighter1.fbx — player character (skinned mesh, ~46k tris, ~190 units tall, embedded textures; file is ~98 MB)
- assets/characters/fighter2.fbx — CPU opponent, a vampire (skinned mesh, ~15k tris, ~211 units tall; has two extra bones LeftEye/RightEye and a second transparent material Vampire_MAT_Transparent — keep its transparency/alphaTest working)
- assets/animations/*.fbx — animation-only files (no mesh), 30 fps:
  | file | use | length | root motion in file (Hips, cm) |
  |---|---|---|---|
  | idle.fbx | fighting stance loop | 3.3s | none |
  | walk.fbx | step forward (play reversed for step back) | 1.0s | +57 forward |
  | dash.fbx | fast forward dash | 1.0s | +114 forward |
  | dodge.fbx | side-step evade | 0.83s | 47 sideways |
  | punch.fbx | light attack (hook) | 1.3s | none |
  | combo.fbx | punch combo | 2.2s | none |
  | heavy.fbx | heavy elbow strike | 2.0s | none |
  | kick.fbx | roundhouse kick | 2.5s | none |
  | special.fbx | SUPER move: flying knee punch combo | 2.67s | +400 forward |
  | hit.fbx | hit reaction | 1.6s | none |
  | block.fbx | block | 1.2s | none |
  | knockout.fbx | KO fall | 4.9s | large drift |
  | victory.fbx | win pose | 4.5s | none |
  - assets/animations/extra/ has more clips (hurricane_kick, flip_kick, drop_kick, roll_kick, double_kick_kipup, hook_combo, block_right, knockout_alt, low_kick, low_kick_alt). Use any that make the CPU or the demo more varied.

## Asset handling (important, do this exactly)
- Load characters and animations with FBXLoader. Load all animation files once and apply the clips to both characters via one AnimationMixer per character (bone names match).
- Mixamo units are centimeters: normalize each character to ~1.8 m tall (compute from bounding box), fighter2 can be ~5% taller for presence.
- Strip root motion: remove X/Z from every `mixamorigHips.position` track (keep Y so jumps/falls still work). Movement is driven by code. For walk/dash/special/knockout, move the character in code using the distances in the table above (scaled), eased over the clip duration, so feet don't slide.
- Mixamo models face +Z. Place fighters on the X axis facing each other (rotate ±90° on Y) and always keep them facing each other.
- Blend between clips with crossFadeTo (~0.1–0.15s). Attacks are LoopOnce with clampWhenFinished, then return to idle.
- Show a loading screen with a progress bar (fighter1 is large). Enable castShadow/receiveShadow, set texture colorSpace to SRGB, keep frustumCulled=false on skinned meshes.

## Gameplay
- 2.5D like modern Mortal Kombat / Tekken: 3D characters and arena, camera from the side, fight on one line.
- Player 1 (fighter1) keyboard: A/D move (back/forward), Shift+direction = dash, S = block, Space = dodge, J = punch, K = kick, L = heavy, J,J,J = combo chain, I = SUPER (only when super bar is full).
- CPU (fighter2): simple but convincing AI: approach, keep distance, block sometimes, punish whiffs, use combos, use its own super when full. Difficulty that makes for an exciting fight.
- Hit detection: distance + facing + active frames window per attack (define start/end time per clip). Damage per move, chip damage on block, block reduces damage 80%.
- Combo counter ("3 HITS", "5 HITS") when hits land within a short window.
- SUPER bar: fills when dealing and receiving damage. When full and triggered: everything freezes for a beat, screen goes dark except the attacker, camera swoops in close, slow motion (timeScale 0.25), then the special plays at full speed and the final hit launches the opponent across the arena with a huge impact.
- Best of 3 rounds, 60 s timer, "ROUND 1" / "FIGHT!" intro, "K.O." with slow-motion on the final hit, victory animation and "YOU WIN"/"YOU LOSE", restart.
- Use our own names and text only. Do NOT use Mortal Kombat names, characters, logos or terms like "Fatality".

## Game feel (this is what makes the video)
- Hitstop: freeze both fighters 60–120 ms on hit (longer for heavy/super).
- Camera shake scaled by hit strength, slight zoom punch on heavy hits.
- Impact VFX: bright spark burst + shockwave ring at contact point, sparks are additive and bloom.
- Hit flash: opponent briefly flashes white/red (emissive) on hit.
- Damage numbers are NOT needed; instead health bars with a delayed "ghost" drain.
- No blood or gore — stylized sparks and energy only.
- Sounds via WebAudio synthesis (no audio files): whoosh on swings, punchy thuds on hits, low boom on super, crowd-free ambient wind, announcer-style tones for ROUND/FIGHT/KO.

## Arena & visuals
- Background: use the painted backdrop `assets/backgrounds/arena_bg.png` (1916x821, ultra-wide, ruined gothic cathedral at night, full moon top-right, burning braziers left and right, dark empty strip at the bottom). Map it onto a large curved (cylinder segment) backdrop behind the fighters, unlit (MeshBasicMaterial, SRGB), sized so it fills the view at every camera zoom level with no visible edges. Add slight parallax (backdrop moves slower than the fighters when the camera pans).
- Blend it with the 3D scene: a 3D cracked flagstone floor in front with wet puddle reflections, whose far edge fades into the dark bottom strip of the image; low ground fog layers between floor and backdrop to hide the seam; floating embers; two real point lights positioned where the painted braziers are (warm, flickering) plus 3D brazier props near the fighters.
- Lightning flashes every few seconds briefly brighten the backdrop and the scene.
- Lighting: cold blue moonlight key light with soft shadows, warm rim lights from braziers/torches on both sides so the fighters are outlined.
- ACES filmic tone mapping, EffectComposer with UnrealBloomPass (subtle), vignette, slight chromatic aberration only during super.
- Camera: side view that tracks the midpoint of both fighters and zooms in/out with their distance; dramatic angles for intro, super and KO.
- HUD: stylized health bars top left/right with fighter names (fighter1: "KAEL", fighter2: "VESPERA"), round wins, timer center, super bars bottom, combo counter.
- Target 60 FPS on a MacBook (M-series). Cap pixel ratio at 2, shadow map 2048.

## DEMO MODE for recording (required)
If the URL has `?demo=1`, run a fully scripted, cinematic 30-second fight with no input:
- 0–3 s: slow orbit around both fighters, title "NIGHTFALL" fades in, then "ROUND 1 — FIGHT!".
- 3–20 s: fast exchange using many different moves: punches, kicks, a combo with combo counter, a block, a dodge, dashes, both health bars dropping.
- 20–26 s: KAEL's super bar fills → full SUPER sequence (freeze, dark screen, camera swoop, slow-mo, special, huge launch).
- 26–30 s: slow-motion "K.O.", victory animation, end card "NIGHTFALL — built with GPT-6.3 Astra".
Make it deterministic (same every run) so I can re-record.

## Project structure & repo files
- Static site, no build step: index.html, style.css, src/*.js (ES modules), Three.js from a CDN via import map with a pinned version (include FBXLoader and postprocessing addons from the same version).
- Suggested modules: main.js, loader.js, fighter.js, input.js, ai.js, combat.js, fx.js, camera.js, hud.js, audio.js, arena.js, demo.js.
- README.md: title, one-line pitch, GIF/video placeholder at top, "Play in browser" link placeholder (GitHub Pages), controls table, how to run locally (`npx serve .`), credits: "Characters and animations from Mixamo (Adobe)", "Built with GPT-6.3 Astra".
- LICENSE (MIT, for the code only), .gitignore.

## Finish
Before you stop: re-read your code for runtime errors (wrong import paths, undefined variables, Three.js API mismatches for the pinned version) and fix them. Then tell me exactly how to run it, the demo URL, and what to test.
