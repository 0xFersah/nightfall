# NIGHTFALL — upgrade pass 2

The game works. Now make it feel like a AAA fighting game (Mortal Kombat / Tekken level of presentation). Keep everything that already works (controls, AI, rounds, deterministic demo). Do the tasks IN THIS ORDER and make sure the game still runs after each one. Use our own names and designs only — no Mortal Kombat names, logos, dragon emblem or catchphrases.

## 1. Pre-fight presentation (VS screen + character intros)
- Before round 1 (both in normal play and demo): a dramatic VS screen. Left: KAEL, right: VESPERA, each shown as a large live 3D render (rendered from the actual models, lit dramatically with rim light, slightly from below), names in big metallic lettering, a fiery/molten "VS" in the center that slams in with a shockwave, embers, quick camera push-in. ~2.5 s. Loading progress can be shown as a bar under the VS.
- Then each fighter introduces themselves, left first, then right: the camera cuts to a close, low-angle shot of the fighter, they play a taunt/intro move (use victory.fbx or a fitting clip from assets/animations/extra), their name + a short title appears (KAEL — "The Hollow Blade", VESPERA — "Queen of the Crimson Night"), ~1.7 s each. Then wide shot → "ROUND 1" → "FIGHT!".

## 2. Hit VFX (replace the current yellow rings)
The current big yellow/orange ring effects look cheap. Replace them with layered, physically believable impacts, scaled by hit strength (light / heavy / super):
- 1–2 frame white-hot core flash at the contact point (small, intense, blooms).
- Directional spark streaks that fly along the hit direction (not a symmetric circle), with gravity and fade.
- A subtle screen-space shockwave distortion (refraction ripple) on heavy hits instead of a visible ring.
- Small dust/debris puff from the floor when someone lands or is launched.
- BLOOD: on heavy hits, combo finishers, chain pull and super, a burst of dark-red blood droplets (instanced particles with gravity) plus a few blood decals that stay on the floor for the rest of the round. Light hits: occasional small spray. Add `?blood=0` to disable blood (clean version for social media).

## 3. SUPER move colors (currently washed out, rainbow and ugly)
Remove the rainbow chromatic aberration and the overexposed pale-blue look. New look for the super cinematic:
- World goes almost monochrome and dark (desaturate background to deep blue-black), the attacker keeps full color with a strong crimson/gold rim light and a dark energy aura (smoky, flowing, not neon rings).
- Ink-style speed lines converging on the fighter, a short letterbox (cinematic black bars) during the super.
- Chromatic aberration only for 2–3 frames exactly at the final impact, subtle.
- The final hit: time stops for 0.3 s, white-red impact frame, then the opponent flies across the arena with blood and debris, camera shake.

## 4. New special move: CHAIN PULL (Vespera, and usable by the player with U)
- Vespera throws a crimson blood-chain (procedural chain: segmented links with a sharp hook at the end, slight catenary sag, glowing red edges) at the opponent.
- If it hits: it wraps the opponent, then yanks them across the arena toward her (opponent plays hit reaction while being dragged), she follows up with a heavy hit. Hitstop + blood on the yank. If it misses, the chain retracts and she is vulnerable.
- Give it its own sound (chain rattle, whip crack, metal clink) and a short growl.
- Cooldown so the AI doesn't spam it. Include it in the demo.

## 5. HUD redesign (currently too simple)
Make it premium and ornate, like a modern AAA fighting game:
- Health bars: dark metallic frames with engraved/beveled edges and gold trim, gradient fill with inner glow, a white flash and "chunk breaking off" when damage lands, delayed ghost-drain in red, the bar pulses when below 25%.
- Portraits: rendered live from the 3D models (head and shoulders), in angular ornate frames; portrait shakes and flashes red when that fighter is hit.
- Round win medallions (empty / lit), ornate timer medallion in the center.
- Super meter: segmented with energy flowing through it, glows and sparks when full, "SUPER READY" flash.
- Announcer text (ROUND 1, FIGHT!, K.O., PERFECT, YOU WIN) huge, metallic/molten textured letters that slam in with shake and embers. Combo counter big and angled ("4 HITS" + "BRUTAL!" style praise words at 5+ hits, our own words).
- Keep it readable and consistent; Cinzel font is fine for titles, add a bold condensed font for numbers if needed.

## 6. Audio
Make audio files load from assets/audio/ if they exist, else fall back to synthesis, so I can drop in better files later.
- HIT SOUNDS: never the same sound twice in a row. At least 4–6 variants per type (light punch, heavy punch, kick, block, body fall, super impact), random pitch (±8%) and volume variation, layered (low thump + crack/slap + cloth whoosh). Block sounds distinctly different (dull shield thud).
- VOICES: fighters grunt and shout on attacks ("hah!", "hyah!") and when hit ("ugh!", "agh!", "ohh!"), louder scream on KO, different voice character for each fighter (KAEL lower/rough, VESPERA female, sharp/hissing). Try to download CC0 voice packs (for example Kenney "Voiceover Pack: Fighter" / CC0 grunt packs from OpenGameArt) into assets/audio/ and credit them in README. If you can't download, synthesize convincing grunts (formant filtered noise + pitched voice envelope), not beeps.
- ANNOUNCER: deep voice for "Round one", "Fight!", "K.O.", "Kael wins"/"Vespera wins" (CC0 pack if available, otherwise skip the voice and keep strong sound stingers).
- MUSIC: dark, menacing but energetic background track: low drones, taiko/war drums, low strings ostinato, choir-like pad. Intensity rises in the final round and when someone is below 25% health, drops/ducks during the super cinematic. Generated with WebAudio (or assets/audio/music.mp3 if present, looped). M key mutes music.

## 7. Demo mode update (?demo=1)
Rework the scripted 30–32 s demo to show the new stuff: VS screen (2.5 s) → both intros (≈3.5 s) → ROUND 1 FIGHT → fast exchange with varied hits, voices, a combo with praise word, blood, CHAIN PULL by Vespera → KAEL's SUPER with the new look → slow-mo K.O. → end card "NIGHTFALL — built with GPT-6.3 Astra". Still deterministic. R restarts with audio.

## 8. Make characters swappable
Put character config (model path, display name, title, scale, voice type, colors) in one file `src/characters.js` so I can replace fighter1/fighter2 later by changing one line.

## Finish
Test in Chrome with Playwright again (normal play, demo, ?blood=0). Fix all errors. Then summarize what changed and what I should check.
