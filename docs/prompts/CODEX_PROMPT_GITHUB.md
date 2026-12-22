# NIGHTFALL — prepare the repo for GitHub + GitHub Pages

Repo name will be `nightfall`, published with GitHub Pages from the `main` branch root (static site, no build step). Keep the game working exactly as it is. To save usage: one Playwright check at the end, max 2 screenshots.

## 1. Shrink KAEL's model (98 MB → small)
`assets/characters/fighter1.fbx` is 98 MB (GitHub rejects files > 100 MB and the web upload limit is 25 MB).
- Convert it to a GLB that keeps the same skeleton (mixamorig bone names, skin weights, bind pose) and the same look: resize embedded textures to max 2048 px (1024 if still big) and compress them (WebP or JPEG; keep normal maps sharp enough), optionally meshopt/quantize geometry. Target: under 15 MB. Use local npm tools (e.g. `npx fbx2gltf`, `npx @gltf-transform/cli`), install in a temp folder, not in the repo.
- Load it with GLTFLoader (add the meshopt/KTX/DRACO decoders only if you use them). All existing FBX animation clips must still play on it exactly as before (same bone names). Fix the root/scale if the GLB comes in different units.
- Compare old vs new in-game (idle, a kick, the super, VS screen portrait) and make sure colors/textures/size look the same.
- Move the original `fighter1.fbx` to `_kaynak/original_models/` (that folder is git-ignored). Nothing in the repo should be larger than 25 MB.

## 2. Tidy the repo
- Move all `CODEX_PROMPT*.md` files into `docs/prompts/` and add `docs/prompts/README.md` listing them in order with one line each (what each prompt built). These show how the game was made with AI prompts.
- `screenshots/` (35 MB of test screenshots): pick the 3 best (wide fight shot, VESPERA swords/super, Volcano Temple) → `docs/images/`, and add `screenshots/` to `.gitignore`.
- Make sure `.gitignore` covers: `_kaynak/`, `screenshots/`, `node_modules/`, `.DS_Store`, `*.log`, `recordings/`.
- Remove anything else that is only test/debug output.

## 3. README (English, polished)
- Title + one-line pitch, then a placeholder line exactly `<!-- VIDEO -->` where I will put the gameplay video, then the 3 images from docs/images.
- Links (use exactly these; GitHub user is 0xFersah, repo github.com/0xFersah/nightfall): `https://0xfersah.github.io/nightfall/` (Play), `?demo=1` (Watch demo), `?showcase=1` (Watch showcase).
- Short sections: Features, Controls (both fighters + per-fighter specials, real keys), Arenas, Run locally (`npx serve .`), "Made with AI" (built with GPT-6.3 Astra via Codex; prompts in docs/prompts; intro videos with Higgsfield), Credits (Mixamo characters & animations — Adobe; sounds: Pixabay / Freesound / Mixkit / Kenney CC0; Three.js; Cinzel font OFL; arena paintings generated with ChatGPT), License (MIT for code only).
- Update the asset size note to the real new total.

## 4. GitHub Pages readiness
- All paths relative (no leading `/`), works from `https://user.github.io/nightfall/`. Add an empty `.nojekyll` file.
- Count the files that will be committed and the total size, and list the 10 largest files in your summary.

## Finish
One Playwright check: normal play loads with the new KAEL GLB, demo runs, no 404s. Then summarize: new KAEL size, total repo size, file count, anything I should check.
