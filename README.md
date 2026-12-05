[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Gading123-alt/driflight/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Gading123-alt/driflight/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Driflight — Survey of the Vesper Reach

An original space exploration game that plays offline in a desktop browser from static files.
Pilot the survey ship **SSV Lantern** through three procedurally generated star systems of the
Vesper Reach. Scan planets to learn what they are, hold station to survey them and file their
discoveries in the survey log, mine the asteroid belt for ore, and trade that ore at the Anchor
station for fuel and repairs. Meet each system's data quota to open the rift gate; finish the
third system and the Grand Survey is complete. Run the tanks dry away from the Anchor — or break
the hull on the rocks — and the survey ends early.

Every system is generated from a seed (planet names, kinds, orbits, the belt, the station's
berth), so no two expeditions chart the same Reach. Discoveries are drawn per planet kind —
glass rivers on ember worlds, hydrogen snows you can skim for fuel on frost worlds, a listening
grove on verdant ones — with the odd charged storm among them.

## Play

Serve the game folder with the bundled development server and open it in a desktop browser:

```
node serve.ts            # http://localhost:8080
```

Or open `game/index.html` through any static file server. No build step, no network requests.

| Input | Action |
| --- | --- |
| W / ↑ | Main thrust (drifts — there is no friction out there) |
| A D / ← → | Turn |
| Shift | Boost (burns fuel fast) |
| E (tap) | Scan a planet in range · dock & trade at the Anchor · enter the rift gate |
| E (hold) | Survey a scanned planet · mine an asteroid |
| Mouse click | Lay in a course to a planet (or clear it) |
| Tab / M | Survey chart |
| P / Esc | Pause |
| N | Mute |

## Layout

- `main.ts` — the hand-in program (Node 22, standard library only): copies `game/` and
  `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the
  vendored library.
- `vendor/makefun-game.ts` — the make.fun dossier library, copied from the competition kit
  unchanged.
- `game/` — the playable game, all static files:
  - `index.html` — the page and its canvas.
  - `src/config.js` — every tuning number, colour and word list.
  - `src/random.js` — the seeded random source (mulberry32) and its helpers.
  - `src/worldgen.js` — star system generation and orbital layout.
  - `src/world.js` — the simulation: thrust and drift, scan, survey, mining, docking, the
    gate, collisions, and both endings.
  - `src/input.js` — keyboard and pointer, held keys and one-shot presses.
  - `src/audio.js` — synthesised WebAudio bleeps; no sound files.
  - `src/render.js` — all drawing: starfield, planets, ship, station, gate, HUD, survey log,
    discovery card, chart, and the title, pause and end screens.
  - `src/shots.js` — the staged screenshot scenes behind `?shot=`.
  - `src/main.js` — boot, the fixed-step loop, and the screen state machine.
- `screenshots/` — four real renders of the game (1280×720 JPEG), staged by `shots.json`:
  the cover is a mid-expedition moment with a course laid in; then a discovery landing, the
  survey chart, and the open rift gate.
- `shots.json` — the screenshot scenes and the seed they were taken with.
- `serve.ts` — a tiny local static server for `game/` (development only).

## Screenshots

The scenes are deterministic: `game/index.html?shot=cover&seed=7` (also `discovery`, `chart`,
`gate`) stages the scene by flying the real rules with an autopilot, paints it, and sets
`window.__shotReady` for whatever takes the picture.

## License

MIT — see `LICENSE`.
