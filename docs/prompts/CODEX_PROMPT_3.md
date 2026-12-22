# NIGHTFALL — pass 3: more moves, specials and jumping

The game currently has too few moves. Add a real move set with special moves, projectiles, jumping and air combos. Keep everything that already works (rounds, HUD, VS/intro, deterministic demo, ?blood=0). Do the tasks in order and keep the game running after each.

## New animation files (assets/animations/moves/, Mixamo, mixamorig skeleton, 30 fps, no mesh)
I measured them. Root motion = Hips position change in cm (strip X/Z root motion like the other clips; Y is kept).
| file | length | root motion | notes / suggested use |
|---|---|---|---|
| fireball.fbx | 3.37s | none | two-hand energy cast. Trim to the windup + release (~0.4–1.6s), use for projectiles |
| uppercut.fbx | 3.60s | none | jab into uppercut. Trim to the uppercut part, use as launcher |
| backflip_uppercut.fbx | 5.83s | +50 fwd, hips dip to 63 | long; use only the strongest ~1.5–2s segment as a flashy special |
| backflip.fbx | 2.17s | none, hips rise to 147 | evasive backflip (invulnerable frames), moves back via code |
| jump.fbx (Mixamo "Jumping") | 1.90s | none, hips 97→160 | vertical jump in place, use for neutral/forward jump |
| jump_back.fbx (Mixamo "Jump") | 0.93s | -256 (backwards) | backward hop / escape jump |
| air_landing.fbx (Mixamo "Jumping Down") | 3.23s | starts high (hips 188) | falling + heavy landing: use for the end of air attacks, dive landing, KAEL's slam |
| overhead_throw.fbx (Mixamo "Throw In") | 2.77s | +334 fwd | two-hand overhead throw, strip root motion; use for VESPERA's projectile |
| capoeira.fbx | 17.70s | none | long capoeira sequence: cut 2–3 good segments (spinning kick, sweep) into separate clips |
Also unused clips in assets/animations/extra/: hurricane_kick, flip_kick, drop_kick, roll_kick, double_kick_kipup, low_kick, low_kick_alt, block_right, knockout_alt. Use them.
Load clips with sub-clipping (THREE.AnimationUtils.subclip) where a file is long. Define per-move active hit frames from the trimmed clip.

## 1. Jumping and air attacks
- W = jump up, W+D = jump forward, W+A = jump back (use jump_back.fbx). Proper arc with gravity in code, land with air_landing (only its landing part) and a small dust puff.
- Air attacks while airborne: J = air punch (short), K = flying kick (drop_kick or flip_kick), L = dive kick downward at an angle (fast, lands with heavy dust + shake).
- Characters can be hit in the air (they fall and bounce = juggle state).

## 2. Uppercut launcher + juggle
- S + J = uppercut (from uppercut.fbx). On hit it launches the opponent high into the air (slow-mo for 0.15s at the peak), allowing 1–3 extra hits while they fall (juggle). Juggled opponent tumbles and bounces on landing. Limit juggle hits so it isn't infinite.

## 3. Special moves on ONE button (E) + direction
Keep it simple, no motion inputs: E alone or E held with a direction (relative to facing: F = toward opponent, B = away, D = down/S). Show the special move name briefly on screen when performed ("VOID ORB!", "BLOOD SWARM!") in the HUD style.

KAEL — The Hollow Blade
- E — VOID ORB: fireball.fbx cast, a glowing dark-blue energy sphere with a swirling core, trailing particles and light, travels across the arena; explodes on hit (blue shockwave, sparks), can be blocked (chip damage). One projectile on screen at a time.
- E + B — SHADOW STEP: KAEL dissolves into dark smoke, reappears behind the opponent and strikes (kick or heavy). Short cooldown.
- E + F — HURRICANE: hurricane_kick moving forward, 3 hits.
- E + D — HOLLOW SLAM: KAEL leaps up and slams down (air_landing), a ground shockwave travels along the floor and knocks the opponent down if it hits.

VESPERA — Queen of the Crimson Night
- E — BLOOD SWARM: overhead_throw.fbx, throws a swarm of red-eyed bats (instanced small bats flapping, travelling as a cloud) that bites on hit (multi-hit, small blood).
- E + D — CRIMSON GEYSER: a pillar of blood erupts from the floor under the opponent's position after a 0.4s warning glow, launches them (juggle).
- E + B — BAT CLOAK: VESPERA bursts into bats and reappears at a new position (behind the opponent or across the arena), briefly invulnerable.
- E + F (keep U working too) — CHAIN PULL: keep it, but improve it: thicker glowing crimson chain links with a real hook, a whip-like travel with slight wave, a clear "wrap" moment, the pulled opponent leans forward and stumbles instead of sliding stiffly; heavy hit on arrival.

Both fighters
- Backflip evade: Space + A (backflip.fbx), invulnerable for the first half.
- Capoeira flourish: Q — a spinning capoeira kick segment (cut from capoeira.fbx), 2 hits, launches.
- Low kick: S + K (low_kick), must be blocked low (block while holding S).
- Keep the existing combo J,J,J and super (I).

## 4. AI
The CPU must use the new moves sensibly: projectiles at range, uppercut when the player jumps in, teleport when cornered, juggle after a launch, chain pull at mid range. Keep it fun, not unfair.

## 5. Controls screen + README
Update the pause/controls screen and README controls table with all moves and their inputs (per character).

## 6. Demo (?demo=1)
Rework the scripted demo (still deterministic, ~32–35 s) so it shows the best new moves: a jump-in dive kick, uppercut launch + juggle, VOID ORB vs BLOOD SWARM clash in the middle (both projectiles collide and explode), SHADOW STEP behind, CRIMSON GEYSER, chain pull, then KAEL's super and K.O.

## Finish
Test with Playwright (normal play inputs for every special, AI fight, demo, ?blood=0). Fix all errors. Summarize what changed and list the inputs.
