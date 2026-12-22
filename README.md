# NIGHTFALL

Fight as Kael or Vespera in a 3D browser duel where a well-timed launcher can turn a single opening into an airborne combo.

<!-- VIDEO -->

![Kael and Vespera facing off on the moonlit Cathedral floor](docs/images/cathedral.png)

![Vespera landing the final strike of her twin-sword super](docs/images/vespera-super.png)

![Vespera using her sword combo in front of the erupting Volcano Temple](docs/images/volcano-temple.png)

[Play](https://0xfersah.github.io/nightfall/) · [Watch demo](https://0xfersah.github.io/nightfall/?demo=1) · [Watch showcase](https://0xfersah.github.io/nightfall/?showcase=1)

## Features

- Fight the CPU in a best-of-three match with 60-second rounds.
- Dodge through a strike, launch a rival and land up to three more hits before the first bounce.
- Switch Vespera between unarmed combat and twin swords for longer reach and a different super.
- Watch a 35.9-second duel or learn the moves in a 63.55-second showcase with on-screen inputs.

## Controls

Choose Kael with **←** or Vespera with **→**. Use **↑ / ↓** to pick the arena and **Enter** to start or rematch.

| Keys | Action |
| --- | --- |
| A / D | Move left / right. Hold Shift to dash |
| W | Jump. Hold A or D to travel |
| Hold S | Block high and low strikes |
| Space / A + Space | Dodge / backflip |
| J / K / L | Punch / roundhouse / heavy elbow |
| J, J, J | Punch combo |
| J / K / L in the air | Air punch / flying kick / dive kick |
| S + J / S + K | Uppercut launcher / low kick |
| Q / O | Capoeira launcher / rolling kick |
| I | Super with a full meter |
| Esc | Pause and view controls, resume or exit playback |
| M / F / R | Toggle music / fullscreen / replay the demo or showcase |

**Vespera’s swords** — Press **G** while grounded to draw or sheathe both blades. With swords drawn, **J** slashes, **J, J, J** starts a sword combo, **K** leaps into a strike, **L** delivers two lunging cuts and **I** triggers the sword super.

### Specials

Hold the direction first, then press **E**. Forward is **D** on the left and **A** on the right. Back is the opposite key.

| Input | Kael | Vespera |
| --- | --- | --- |
| E | Void Orb | Blood Swarm |
| Back + E | Shadow Step | Bat Cloak |
| Forward + E | Hurricane | Crimson Lunge |
| S + E | Hollow Slam | Crimson Geyser |

## Arenas

**Cathedral** has wet flagstones, drifting mist and flashes of lightning. **Volcano Temple** puts the fight in daylight over cracked basalt, with ash drifting past the lava falls.

Your choice lasts for the browser tab. Round two switches arenas and round three returns to the first. Use `?rotate=0` to stay put. The demo starts in Cathedral. The showcase moves to Volcano Temple when Vespera draws her swords. Append `&arena=cathedral` or `&arena=volcano` to either playback link to lock the stage.

## Run locally

From the folder containing `index.html`, run

```sh
npx serve .
```

Open the address printed in the terminal with a keyboard and a WebGL 2 browser. The game loads Three.js r170 from jsDelivr. The assets total **56.58 MB**, including the optional voice recordings. The default game requests about **56.46 MB** of those assets before transfer compression.

For GitHub Pages, publish from the root of `main`. No build step is needed.

## Made with AI

Built with GPT-6.3 Astra via Codex. The [original prompts](docs/prompts/README.md) follow the game from its first playable fight to the GitHub release. The intro videos were made with Higgsfield.

## Credits

- Characters and animations from Adobe Mixamo
- Sounds from Pixabay, Freesound and Mixkit, with [Kenney’s Fighter voiceover pack](assets/audio/Kenney.txt) under CC0
- 3D rendering with Three.js
- Cinzel typeface under the [SIL Open Font License](assets/fonts/OFL.txt)
- Arena paintings generated with ChatGPT

## License

The [MIT license](LICENSE) covers the original game code only. Models, animations, sounds, artwork, fonts and third-party libraries retain their respective terms.
