# NIGHTFALL — second arena: Volcano Temple (daytime)

New painted backdrop: `assets/backgrounds/arena_volcano_day.png` (1914x822, same ultra-wide ratio as arena_bg.png). Content: an ancient temple carved into an erupting volcano in BRIGHT DAYLIGHT — blue sky with white clouds, the sun in the TOP-LEFT corner (strong warm sunlight from upper left), a huge dark smoke plume from the volcano peak (top center-right), glowing orange lava rivers and lava falls in the middle distance, two giant seated stone warrior statues and sandstone pillars on the far left and far right, dark basalt ground strip along the bottom ~25%.

Keep the existing cathedral arena exactly as it is. Add an arena system with two arenas:

## 1. Arena presets
Move everything arena-specific into one config (e.g. `src/arenas.js`): backdrop image, lighting, fog, floor material, props, particles, ambient sounds, lightning on/off, music intensity tweaks.
- `cathedral` (current, night) — unchanged.
- `volcano` (new, day):
  - Lighting: warm sun key light from upper left (matching the painted sun), soft blue sky hemisphere fill, a warm orange lava bounce/rim light from behind and below the fighters, brighter overall exposure. Shadows sharper than at night.
  - Fog: light warm atmospheric haze (not dark), slightly orange near the ground.
  - Floor: dark basalt/volcanic stone with fine cracks, a few cracks glowing faintly orange, NO wet puddle reflections; its far edge must blend into the dark basalt strip at the bottom of the painting.
  - Props in 3D near the fighters: a few low basalt rocks and broken sandstone column pieces at the sides (not blocking the view), replace the cathedral braziers.
  - Particles: floating embers and drifting ash, a subtle heat-haze distortion near the lava/back of the floor; no lightning, no rain.
  - Ambient sound: low volcanic rumble + occasional distant eruption boom (synthesize if no file).
  - Make sure hit VFX, blood, sword flames, super cinematic (the dark/monochrome super look) and HUD all still read well against the bright background; tune bloom/tone mapping per arena so the daytime scene is not washed out.

## 2. Choosing the arena
- URL: `?arena=volcano` or `?arena=cathedral`.
- Menu: an arena selector on the start screen (left/right or click, with a small thumbnail of each backdrop), remembered for the session.
- In a best-of-3 match, default rotation: round 1 cathedral, round 2 volcano, round 3 back to the round-1 arena (can be turned off with `?rotate=0`). Do a short fade/transition between arenas.
- VS screen and intros use the arena of round 1.

## 3. Demo / showcase
- `?demo=1` stays in the cathedral.
- `?showcase=1`: switch to the volcano arena for the second half (from the sword sequence onwards), with a quick cinematic transition. Both work with `?arena=` to force one arena.

## Finish
Test with Playwright: both arenas in normal play, rotation between rounds, `?arena=volcano`, demo, showcase, `?blood=0`. Take screenshots: volcano wide shot with both fighters, a hit with VFX, VESPERA sword flames, the super cinematic, and the cathedral to confirm it is unchanged. Report what to check.
