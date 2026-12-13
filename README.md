# Lantern Bay

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![make.fun rank](https://make.fun/badge/best-fishing-game-20261213-1200/zxz0503/makefun-fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![make.fun reward](https://make.fun/badge/best-fishing-game-20261213-1200/zxz0503/makefun-fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

One pier, three waters, and a day that ends at midnight.

Lantern Bay is a hand-drawn canvas fishing game. You fish from a lantern-lit
pier from dawn to midnight: charge a cast, watch the bobber, tell a nibble
from a plunge, then work the line tension — green lands fish, red snaps the
line, slack lets them shake free. At midnight the shop buys the day's haul
and sells better tackle, and better tackle reaches deeper, stronger, rarer
water tomorrow.

## How to play

- **Cast** — hold `SPACE` or the mouse button to charge, release to throw.
  Farther casts sink the lure deeper, where different fish feed.
- **Read the bite** — nibbles dip the bobber and tease. When it plunges and
  the red **!** flies, strike at once with `SPACE` or a click. Too early
  scares the fish; too late and it spits the lure.
- **Reel** — hold to reel, release to ease. Keep the tension needle in the
  green. Fish surge without warning: ease off or the line snaps. Let it go
  slack too long and the hook shakes free.
- **Spots** — `1` Lantern Pier (shallow, friendly), `2` Kelp Reef (weed beds
  and ambush artists), `3` The Deep Drop (the shelf falls away). Species
  keep their own hours: pike at dawn, lantern bream at dusk, glass eels and
  the Old Lantern only at night.
- **Shop** — press `B`, or wait for midnight. Sell the haul, upgrade rod
  (cast reach), line (surge forgiveness) and lure (bite speed).
- `R` reels in empty, `M` mutes. All sound is synthesised live with
  WebAudio — water, reel clicks, the bite plip, harbour-bell chimes.

Ten species swim the bay, from silver sprats worth pocket change to a
bluefin runner that will test every coin of line you own. The catch log in
the corner prices the day as you go.

## Run it

Static files, no build step, no network. Serve the `game/` folder with any
static server and open it in a desktop browser:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

`main.ts` is the make.fun entrypoint: it copies `game/` and `screenshots/`
to the output directory and writes `dossier.json`.

## Layout

- `game/index.html`, `game/style.css` — the page shell (one canvas).
- `game/src/species.js` — fish catalogue, spots, tackle, sky palettes.
- `game/src/world.js` — the living water: school, ripples, splashes.
- `game/src/render-scene.js` — sky, headlands, pier, angler, bending rod.
- `game/src/render-fish.js` — species body plans and markings.
- `game/src/render-ui.js` — HUD, catch log, tension gauge, shop.
- `game/src/audio.js` — WebAudio synthesis, no audio files.
- `game/src/input.js` — keyboard and mouse, unified.
- `game/src/game.js` — the state machine and main loop.

MIT licensed. Original art, names and sounds; no libraries, no assets.
Screenshots in `screenshots/` are real renders of the game (the `?scene=`
parameter freezes a seeded moment of gameplay for the camera).
