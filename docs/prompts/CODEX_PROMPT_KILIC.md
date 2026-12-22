# NIGHTFALL — VESPERA uses her own two swords

Apart from step 0, KAEL stays as he is. This pass is about VESPERA (assets/characters/fighter2.fbx).

## 0. FIRST: revert KAEL to the old model
I don't like the new KAEL. In src/characters.js slot 0 currently loads kael_new.fbx unless ?oldkael=1. Make the old model the only one again: model ./assets/characters/fighter1.fbx, sizeMB 98.27, portraitOffset [0,.028], portraitSize .46, body standardBody, wrap standardWrap, no `custom` flag. Remove the ?oldkael flag and every kael_new-specific branch elsewhere in the code, and delete assets/characters/kael_new.fbx. Keep the generic meters/centimeters clip-scaling code (harmless). Check that VS screen, intro, portraits and super framing look right with the old KAEL again.

## What I found in the model (measured)
- VESPERA's two curved swords are part of her mesh but are skinned to their OWN bones, not to the body: `mixamorigL_horn1` (+ child `mixamorigL_horn2`) and `mixamorigR_horn1` (+ `mixamorigR_horn2`), both parented to `mixamorigSpine1`. Rest positions (cm, model space): R_horn1 (-3,141,-11) → R_horn2 (-16,124,-14); L_horn1 (2,141,-11) → L_horn2 (14,126,-18).
- At rest the blades cross behind her lower back/belt and the hilts (with the ring and red tassel) stick out at her LEFT and RIGHT hips. So drawing from the belt/hip matches the model.
- Nothing else is skinned to the horn bones, so moving those bones moves only the swords. Animation clips have no tracks for these bones (they are not in the standard Mixamo skeleton), so you fully control them.

## 1. Sword attach system
- Implement per-sword states: SHEATHED (bone keeps its rest transform relative to Spine1, as now) and IN_HAND (each frame, after the mixer update, set the horn1 bone's world transform = hand bone world transform × a grip offset, so the hilt sits in the palm and the blade points along the forearm/out of the fist).
- Find the grip offset properly: compute where the hilt end of each sword is (from the skinned vertices / horn bones) and align that point with the palm (between mixamorigRightHand and mixamorigRightHandMiddle1; same for left). Tune the rotation so the blade looks naturally held; make the offsets easy to tweak in characters.js.
- Right sword ↔ right hand, left sword ↔ left hand.
- Smooth switch: the attach happens on the exact frame the hand reaches the hilt (measure the hand-to-hilt distance over the draw clip at load time and pick the closest frame; don't hardcode).

## 2. New animation clips (assets/animations/sword/, Mixamo, mixamorig, 30 fps, no mesh)
`_a` = original, `_b` = the same clip mirrored (other hand). Strip X/Z root motion like the other clips and move the character in code.
| file | length | root motion | use |
|---|---|---|---|
| draw_a / draw_b | 0.50s | tiny | draw from the hip (one hand each) |
| sheath_a / sheath_b | 0.83s | tiny | put back at the hip |
| block_a / block_b | 0.50s | small sideways | sword block (hold last frame while blocking) |
| slash_short_a / slash_short_b | 1.80s | +137 fwd | fast sword slash |
| slash_long_a / slash_long_b | 3.53s | +377 fwd | big lunging slash (trim to the strongest part) |
| jump_attack_a / jump_attack_b | 2.17s | +387 fwd | leaping overhead sword strike |
| combo | 3.27s | +225 fwd | multi-hit sword combo |
These are mostly "great sword" (two-handed) clips. VESPERA holds one sword in EACH hand, so in two-handed swings both blades move together like a double strike — that's fine and looks strong. Make sure blades don't clip through her head/body badly; adjust grip offsets if needed.

## 3. Drawing both swords at once
Play draw_a on the right arm and draw_b on the left arm at the same time using per-bone track masks (right arm chain from draw_a, left arm chain from draw_b, rest of body from draw_a or idle), so she pulls both swords from both hips in one motion. Same for sheathing with sheath_a + sheath_b. Add a metallic "shing" sound on draw and a click on sheath (synthesize if there is no file).

## 4. Sword stance (VESPERA only)
- Key G = draw / sheath swords (VESPERA only).
- In sword stance: idle uses block_a's first frame blended with idle so swords are held up (or a held guard pose), J = slash_short (alternating _a/_b), K = jump_attack, L = slash_long, J,J,J = combo, S = sword block. Sword hits: more damage, longer reach (+40%), slash trail (a curved crimson ribbon trail behind each blade tip during active frames), metallic slash sounds, blood on hit (respects ?blood=0), sparks when sword hits a block.
- Specials (E, E+direction, chain pull, super) still work in sword stance; her super should be a sword finisher if she's in sword stance (use slash_long + jump_attack with the existing super cinematic).
- Leaving stance or getting knocked down: swords return to the hips (sheath animation, or instantly on knockdown/round end).
- The CPU VESPERA should also draw her swords sometimes (e.g. at round start of round 2, or when below 50% health) and use the sword moves.

## 4b. Fire on every sword attack (important)
On EVERY sword attack (each slash, combo hit, jump attack, sword super), a small burst of yellow-red flame flies off along the blade during the active frames: flickering fire particles (hot yellow core → orange → deep red edges, fading to dark smoke), following the blade edge and the swing arc, plus a few embers that keep flying after the swing. Keep it small and stylish (not a giant fireball), additive blending so it glows with bloom. On hit, a bigger short flame burst at the contact point. Add a soft fire "whoosh" layered on the slash sound. The existing crimson trail stays, the flames ride on top of it.

## 5. Showcase and demo
Add to `?showcase=1`: VESPERA draws both swords (close-up, slow-mo on the draw), a sword combo, jump attack, a sword block with sparks, then sheaths. Add a short sword moment to `?demo=1` too. Update the controls screen and README.

## Finish
Test with Playwright (normal play as both sides if possible, sword stance draw/attack/sheath, demo, showcase, ?blood=0). Take screenshots of: swords sheathed at rest, mid-draw, held in hands in stance, mid-slash, sheathed again. Check the hilts are in the palms and blades not floating. Report what to check.
