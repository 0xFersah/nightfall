# NIGHTFALL — replace KAEL's model with a new custom character

A new character model is at `assets/characters/kael_new.fbx`: a Chinese wuxia martial artist (topknot, short beard, crimson/black sleeveless outfit with gold embroidery, red sash, two swords crossed on his back). It was generated from images and auto-rigged on Mixamo, so it uses the same `mixamorig` skeleton as the other characters and all existing animation clips must work on it.

## Facts about kael_new.fbx (measured, important)
- Skinned mesh, 1 mesh, ~6.3k triangles, 1 material with an embedded diffuse texture, 57 bones (standard mixamorig names; it has fewer finger bones than the other characters — animation tracks for bones that don't exist must simply be ignored, no errors).
- UNIT MISMATCH: this model is in METERS (height 1.8, Hips rest position y = 0.96), while the old characters and ALL animation clips are in CENTIMETERS (Hips y ≈ 90–120). If you apply the clips unchanged, the Hips position track will push the character ~90 m into the air. Fix it in code per character: compute ratio = (this rig's rest Hips height) / (the clip's first-frame Hips height) and multiply every `*.position` track value by that ratio when building this character's clips (rotations stay unchanged). Do this generically so any future model in meters or centimeters works.
- Feet are at y = 0 and the model faces +Z, like the others.

1. In `src/characters.js`, point slot 0 (player, currently fighter1.fbx) to `./assets/characters/kael_new.fbx`. Keep `assets/characters/fighter1.fbx` in the repo as a fallback: add a URL flag `?oldkael=1` that loads the old model instead, so I can compare.
2. Make sure the model works with everything: normalize height to ~1.8 m from its bounding box (it may come in a different unit/scale than the old one), check feet touch the floor, fix facing if needed, keep shadows, set texture colorSpace to SRGB, make materials look good under the arena lighting (no shiny plastic look, no black/missing textures; if the textures are missing, tell me instead of inventing). Generated models can have rough geometry: hide obvious artifacts if possible (e.g. alphaTest for transparent bits), but don't rebuild the model.
3. The swords on his back are part of the mesh (not separate props): make sure they don't clip badly during big moves; if they do, just tell me.
4. Re-tune everything that depends on the model: portrait framing (`portraitOffset`), VS screen and intro camera framing, hit/hurt box sizes, the super cinematic framing, chain-pull wrap point.
5. Keep the name "KAEL" and title "The Hollow Blade" for now, but put name/title in characters.js only, so I can rename later in one place.
6. Update the README credits: "KAEL character: custom model (image-to-3D), rigged with Mixamo".

Test with Playwright: normal play, `?demo=1`, `?showcase=1`, `?oldkael=1`. Take screenshots of KAEL in idle, a kick, the super and the VS screen, check the model looks right, then summarize what you changed and anything that looks wrong with the model.
