[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/hioraeriska/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/hioraeriska/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

# Wreckworks — Build. Drive. Demolish.

A physics sandbox game that runs in a desktop browser from static files,
with no network requests. Build towers, bridges and vehicles from blocks,
planks, wheels, balls, ropes and springs — then smash them with a wrecking
ball, a bomb, or your own drivable crash cart.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). Everything is mouse + keyboard:

- **Tools (keys 1–9):** Grab, Block, Plank, Wheel, Ball, Rope, Spring,
  Bomb, Erase. Click to place, drag to tie ropes and springs.
- **Drive the cart:** `A` / `D` or `←` / `→`.
- **Space** pauses, **R** resets the scene, **C** clears your builds.
- **Moon gravity** flips the world to low gravity for floaty chaos.

## Goals

Three challenges, one per scene — topple the tower, drive the cart across
the gap (build the bridge first!), and swing the wrecking ball into the
pyramid to ring the golden bell. Every broken joint scores, and finishing a
goal is worth 1000 points.

## How it works

A small custom verlet physics engine (`game/src/physics.js`): every part is
a cluster of particles joined by breakable links, so towers, bridges, wheels
and ropes all bend, sag and snap the same way. Structures are welded where
they must stand and snap where they must break; impacts ring, dust flies,
and the synth sound effects are generated live with WebAudio — the game
ships no media files at all.

## Layout

- `main.ts` — entrypoint: copies `game/` + `screenshots/` to the output
  dir and writes `dossier.json` with the kit's `buildDossier`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `game/` — the playable game: `index.html`, `style.css`, `src/` (physics,
  parts, scenes, render, audio, input, main).
- `screenshots/` — four real renders of the game: the tower yard, the
  wrecking ball mid-swing, the build toolbar, and the aftermath.

## License

MIT — see [LICENSE](LICENSE).
