# NIGHTFALL — pass 4: sounds, clearer controls, full move showcase

Do these in order. Keep everything else working.

## 1. Real sounds
Read CODEX_PROMPT_AUDIO.md and wire in all files from assets/audio/sfx/ exactly as described there (voices, hits, whooshes, block, body falls, bat swarm, blood, fireball impact, super impact). Preload them, fallback to synthesis only if a file is missing.

## 2. Clearer controls
In the controls/pause screen, README and on-screen move names, replace "Away" / "Toward" with the actual key to press right now: show "A + E" / "D + E" based on which side the player is currently on (and update live when sides switch). In README write it as "Back (A when on the left) + E" / "Forward (D when on the left) + E".

## 3. Move showcase demo for social media (?showcase=1)
Add a NEW scripted, deterministic cinematic mode at `?showcase=1` (keep the existing `?demo=1` as it is). It should show EVERY move in the game, clearly readable, like a fighting-game trailer. Target length 45–55 seconds.
- Short VS screen + both intros (keep them short, ~4 s total).
- Then a sequence of beats; before or during each beat show the move name and its key in a stylish lower-third caption (e.g. "VOID ORB — E", "SHADOW STEP — A + E"), matching the HUD style.
- Cover, in an exciting order with good rhythm (fast exchanges between the showcase beats, not a boring list):
  - basics: punch, J,J,J combo, roundhouse kick, heavy elbow, low kick, block, dodge, dash, backflip
  - air: jump, jump forward, air punch, flying kick, dive kick
  - uppercut launch + juggle, capoeira launcher
  - KAEL: Void Orb, Shadow Step, Hurricane, Hollow Slam
  - VESPERA: Blood Swarm, Bat Cloak, Chain Pull, Crimson Geyser
  - the projectile clash (Void Orb vs Blood Swarm in the middle)
  - KAEL's super, then slow-mo K.O. and victory
  - end card: "NIGHTFALL — built with GPT-6.3 Astra" + "Play in your browser"
- Camera should frame each move so it reads well (closer for specials, wider for projectiles and jumps).
- With sound (R restarts with audio, F fullscreen), and `?showcase=1&blood=0` must work too.
- Add a "Watch showcase" link next to the existing demo link in the menu.

## Finish
Test with Playwright: normal play, `?demo=1`, `?showcase=1`, `?showcase=1&blood=0`, check no 404s for audio. Report the showcase timeline (second → move) so I can check it.
