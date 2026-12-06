[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Gading123-alt/driflight/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Gading123-alt/driflight/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Driflight — Survey of the Vesper Reach

An original space exploration game that plays offline in a desktop browser from static files.
Pilot the survey ship **SSV Lantern** through three procedurally generated star systems of the
Vesper Reach. Scan planets to learn what they are, hold station to survey them and file their
discoveries in the survey log, mine the asteroid belt for ore, and trade at the Anchor station:
sell the trade goods your surveys crate, swap ore for fuel and repairs, and fit the Lantern with
upgrades — Deep Tanks, Ablative Plating, a Long-Baseline Array, a Mining Laser. Meet each
system's data quota to open the rift gate; finish the third system and the Grand Survey is
complete. Run the tanks dry away from the Anchor — or break the hull on the rocks — and the
survey ends early.

Every system is generated from a seed (planet names, kinds, orbits, the belt, the station's
berth), so no two expeditions chart the same Reach. Nine kinds of world wait out there — ember,
ocean, verdant, frost, barren and crystal worlds, banded gas giants you can skim for fuel,
sunless rogue worlds with a single light left on, and shard worlds wearing their own fragments
as crowns — and two drifting sites ride every system besides: derelict hulks, long-period
comets, and listening beacons, one of which holds a chart of the whole system. The survey log
can file 38 discoveries in all, and what a discovery pays — data, ore, fuel, a crated trade
good, a chart of every world in the system — changes the route you fly next.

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
| E (tap) | Scan a planet or drifting site in range · dock & trade at the Anchor · enter the rift gate |
| E (hold) | Survey a scanned planet or site · mine an asteroid |
| 1 – 4 | Buy the matching upgrade while docked at the Anchor |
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
  - `src/config.js` — every tuning number, colour and word list: the nine planet kinds, the
    anomaly kinds, the trade goods and their prices, the four upgrades, and all 38 discoveries.
  - `src/random.js` — the seeded random source (mulberry32) and its helpers.
  - `src/worldgen.js` — star system generation and orbital layout, drifting sites included.
  - `src/world.js` — the simulation: thrust and drift, scan, survey, mining, docking, cargo
    sales, upgrade purchases, the gate, collisions, and both endings.
  - `src/input.js` — keyboard and pointer, held keys and one-shot presses.
  - `src/audio.js` — synthesised WebAudio bleeps; no sound files.
  - `src/render.js` — all drawing: starfield and nebulae, planets and drifting sites, ship,
    station, gate, HUD, survey log, discovery card, the Anchor's trade & refit board, the
    chart with its expedition manifest and Reach strip, and the title, pause and end screens.
  - `src/shots.js` — the staged screenshot scenes behind `?shot=`.
  - `src/main.js` — boot, the fixed-step loop, and the screen state machine.
- `screenshots/` — four real renders of the game (1280×720 JPEG), staged by `shots.json`:
  the cover is a mid-expedition moment — worlds and a comet surveyed, cargo in the hold, a
  Mining Laser fitted, a course laid in; then a discovery landing on a derelict hulk, the
  survey chart with the whole Reach at a glance, and the open rift gate.
- `shots.json` — the screenshot scenes and the seed they were taken with.
- `serve.ts` — a tiny local static server for `game/` (development only).

## Screenshots

The scenes are deterministic: `game/index.html?shot=cover&seed=7` (also `discovery`, `chart`,
`gate`, each with the seed `shots.json` records for it) stages the scene by flying the real
rules with an autopilot, paints it, and sets `window.__shotReady` for whatever takes the
picture.

## License

MIT — see `LICENSE`.
