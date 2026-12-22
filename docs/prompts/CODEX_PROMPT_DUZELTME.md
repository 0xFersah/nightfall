# NIGHTFALL — fixes: remove chain, new voices, sword sounds, cleaner sword FX

Keep everything else working. To save usage: run Playwright only once at the end, max 4 screenshots.

## 1. Remove the red chain completely
Delete VESPERA's Chain Pull everywhere: the move itself (E + forward and the U key), the chain mesh/effects/sounds code, AI usage, demo and showcase beats, controls screen, README. Give E + forward for VESPERA a replacement: CRIMSON LUNGE — a fast forward dash with a single slash (use slash_short when swords are drawn, a dash punch when not). Update the showcase/demo timeline so there is no gap where the chain used to be.

## 2. New hit voices (replace the current grunts)
New recorded grunts: `assets/audio/sfx/voice/grunts/grunt_01.mp3` … `grunt_15.mp3` (short "ahh", "uhh", "aah" sounds cut from one take, in order).
- Play one EVERY time a fighter gets hit (not a random chance anymore).
- Play them in order, cycling 01 → 15 → 01, so consecutive hits in a combo sound like a continuous "ahh–uhh–aahh" chain. Reset to a random start index after ~1.5 s without hits so it doesn't always start the same.
- A new grunt cuts off the previous grunt of the same fighter (no overlapping voices from one fighter).
- Use them for both fighters: KAEL at normal pitch (×0.97), VESPERA slightly higher (×1.10) so they don't sound identical.
- Heavy hits / specials / super: same file but +2 dB louder. Keep the existing KO scream.
- The old voice/kael/hurt_*, voice/vespera/hurt_* are no longer used for hits (attack shouts can stay but play them less, ~30% of attacks, so the hit grunts are the main voice).

## 3. Sword sounds
- `assets/audio/sfx/hits/sword_swing.mp3` — play on EVERY sword swing (each slash, each combo swing, jump attack, sword super) at the start of the swing's active frames. Replace the current synthesized slash/whoosh for sword swings with it. Small random pitch variation (±6%).
- `assets/audio/sfx/hits/knife_stab.mp3` — play when VESPERA's sword actually HITS KAEL (a landed sword hit, not on block): the blade cutting/stabbing sound, together with the hit grunt. On block keep the metallic spark sound.

## 4. Sword FX: much less color
The sword swings now show too many colors. Make them clean and minimal:
- Only a THIN yellow-red streak along the blade edge during the active frames (hot yellow core, red outer edge), short-lived, narrow.
- Remove the wide multicolor trail/ribbon, the big flame bursts and extra colored particles from swings. At most a few tiny embers.
- On a landed hit: one small yellow-red flash at the contact point, plus blood (respects ?blood=0). No rainbow, no blue/purple tints.

## 5. Watch Demo (?demo=1): VESPERA does the finishing super, later and with swords
- The finishing SUPER in the demo must be done by VESPERA, not KAEL. VESPERA wins the demo (KAEL is K.O.'d, VESPERA plays the victory).
- Pacing: do NOT use the super early. Let them actually fight first (exchanges, combos, specials, blocks, VESPERA drawing her swords and fighting with them) so both health bars drop gradually. Only when KAEL's health is low (~15–20%) near the end, VESPERA's super meter fills and she uses the super as the finisher. Keep the demo deterministic, total ~32–36 s, super starting around the last 8–10 s.
- She does the super WITH HER SWORDS (sword super). BUG to fix: right now the swords suddenly disappear from her hands on the final hit. They must stay in her hands through the whole super, including the final hit and the K.O. slow-motion. Only AFTER KAEL is down and K.O. is shown does she sheath them (sheath_a + sheath_b at the same time, back to the hips), then the victory pose.
- Check the same rule in normal play and in ?showcase=1: swords never vanish mid-attack; they only go back via the sheath animation (or instantly only on her own knockdown / round reset).

## Finish
One Playwright run: the full ?demo=1 (screenshots: mid-fight, VESPERA super final hit with swords still in hands, after K.O. sheathing), normal play as VESPERA with swords (swing, hit, block), a combo to check the grunt chain triggers, showcase. Check no 404 for the new audio files. Summarize changes.
