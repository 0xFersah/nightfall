# NIGHTFALL — use the real sound files

Real recorded sounds are now in assets/audio/sfx/ (all mono mp3, loudness-normalized). Wire them in and prefer them over synthesis everywhere they apply. Keep synthesis only as fallback for anything missing.

- voice/kael/attack_1..4.mp3 — KAEL shouts when attacking (random, never the same twice in a row)
- voice/kael/hurt_1..3.mp3 — KAEL when hit
- voice/kael/ko.mp3 — KAEL KO
- voice/vespera/attack_1..4.mp3, hurt_1..3.mp3, ko.mp3 — same for VESPERA
- hits/punch_1..4.mp3 — light punch impacts
- hits/heavy_1..3.mp3 — heavy hits, combo finishers
- hits/kick_1..6.mp3 — kick impacts
- hits/block_1..2.mp3 — blocked hits
- hits/whoosh_1..4.mp3 — swing whooshes (play at attack start, quieter)
- hits/bodyfall_1..2.mp3 — knockdowns, landings from launches
- special/bat_swarm.mp3 — BLOOD SWARM / BAT CLOAK (fade out when the effect ends)
- special/blood_splatter.mp3 — blood bursts on heavy hits (quiet, not every hit)
- special/fireball_impact.mp3 — VOID ORB / projectile hits and projectile clash
- special/super_impact.mp3 — super final hit, HOLLOW SLAM, CRIMSON GEYSER

Rules: voices do NOT play on every single hit (≈60% of attacks, ≈70% of hurts, always on heavy/special/KO), add ±5% random pitch and small volume variation, a voice can't overlap itself (cut the previous one from the same fighter), duck music slightly under voices/supers. Preload all files at load time (show in the loading bar). Credit Pixabay/Freesound in README (sounds under the Pixabay Content License / CC0).
Test that every file loads (no 404) and the demo still runs.
