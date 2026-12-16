# Chicken Cart 🐔

A clay-looking 3D kart racer for the browser: chickens in farm carts racing
through a world seen from chicken height. 1–2 players on one screen
(split-screen) against computer chickens, three farm tracks, worms, beetles,
grasshoppers — and eggs you really shouldn't break.

## Play

Online: https://thircuir-gif.github.io/chicken-cart-/

## Chicken Cart in Godot (preview)

A new version made in the Godot game engine, with the Barnyard Run rebuilt from scratch: faster karts
with real bumping, ten items, shortcuts, a pen gate that opens on lap 2, rain and the muck spreader on
lap 2, a cow stampede on lap 3, and chickens, karts and the whole farm modelled in Blender.

The Barnyard is now a full clay countryside in seven parts — the village green with a cheering crowd,
the barn, the pig pen, the orchard, the fields with sheep and crops, the duck pond and the village —
with painted grass, flowers and rutted mud roads, farmers at work, smoke from chimneys, birds, a
painted sky and far hills. Macs get the full detail with real shadows; iPhones get a lighter version.

**Easy** is gentler: if any player picks Easy, the other karts drive slower, get no catch-up boost, use
fewer items, and hits on you are softer (a flip becomes a spin). Players start at the back of the grid.

Play it: https://thircuir-gif.github.io/chicken-cart-/next/ (the old game stays at the address above
until the new one is better).

![Title](docs/screens/godot-title.png)
![The village green](docs/screens/godot-green.png)
![Racing up through the barn](docs/screens/godot-race.png)
![The fields](docs/screens/godot-fields.png)
![The duck pond](docs/screens/godot-pond.png)
![The village](docs/screens/godot-village.png)
![The lighter iPhone version](docs/screens/godot-iphone-low.png)
![Two players](docs/screens/godot-2p.png)
![On an iPhone, in Chinese](docs/screens/godot-touch-zh.png)

**Keys.** One player: arrows or W A S D to drive, Shift to drift (hold through a bend, let go for a
boost), Enter or Space for items, `.` or E to change the camera (chase, far, high, eyes), Esc to pause.
Two players: player 1 uses the arrows, Right Shift, Enter, `/` (throw back) and `.`; player 2 uses
W A S D, Left Shift, Space, Q and E. Gamepads work too (A gas, B brake, RB drift, X item, Y camera).
On a phone, turn it sideways: steer on the left, gas, brake, drift and item on the right.

**Open the project.** Install Godot 4.8 (https://godotengine.org), choose **Import**, and pick
`godot/project.godot`. Press ▶ to play. The models are made by the Python scripts in `art/`, which
also save `.blend` files you can open in Blender on a Mac — see `art/README.md`. Sounds and music are
made by `tools/make_sounds.py`, the fonts by `tools/subset_font.py`.

**Tests.** `godot/tests/run.sh` runs the game's tests without a window; after
`tools/godot-export.sh`, `npm run e2e:godot` plays the web build in a browser (title to race to pause,
and the iPhone touch controls).

## Controls (the current game)

| | Player 1 | Player 2 |
|---|---|---|
| Drive / steer / brake | W A S D | Arrow keys |
| Use item | Space | Enter or right Shift |
| Look behind | Q | / |
| Change camera view | E | . (full stop) |
| Drift (hold through a corner, let go for a boost) | Left Shift | Right Option / Alt |
| Pause | Esc | Esc |

Game controllers work too: the first controller is player 1, the second is player 2. On a controller, X / Square uses an item, Y / Triangle changes the view and R1 drifts.

Camera views: chase (default), far, high, and chicken eyes (first person). Each player picks their own and it is remembered.

**Easy / Hard** is chosen per player on the chicken-select screen. Easy gently steers you back towards the road, slides less, charges drift boosts faster and makes eggs a little harder to crack; computer chickens race at the level of the hardest human.

## The tracks

1. **Vegetable Garden Grand Prix** — through the vegetable patch, over the hose jump.
2. **Barnyard Run** — late afternoon on the farm. Drive into the barn past the cow and the goat, up the plank
   ramp to the hayloft and jump out of the loft door onto the hay pile; round the pig pen (mind the pig), wait for
   the tractor at the farm lane (it honks first), fly over the hills, and down the field lane where the muck
   spreader leaves a new patch of mud every lap and the sheepdog runs alongside. A rain shower passes on lap 2
   (the road gets slippery, except on Easy).

   | Inside the barn | Up to the hayloft | Out of the loft door |
   |---|---|---|
   | ![](docs/screens/barnyard-inside.png) | ![](docs/screens/barnyard-ramp.png) | ![](docs/screens/barnyard-jump.png) |
   | **The tractor crossing** | **The pig** | **The rain shower** |
   | ![](docs/screens/barnyard-tractor.png) | ![](docs/screens/barnyard-pig.png) | ![](docs/screens/barnyard-rain.png) |

3. **Coop & Silo Circuit** — through the hen house, up the silo and down into the corn.

## Graphics quality

The pause menu has a **Graphics** choice: High (soft film lighting, depth of
field, ambient shadowing), Medium (lighter effects) or Low (for older
computers). Two-player split-screen uses Medium when High is chosen, since
it draws the world twice. You can also add `?quality=low` to the address.

## Run it on your computer

```bash
npm install
npm run dev
```

Then open the address it prints. `npm test` runs the tests, `npm run build`
makes the website in `dist/`.

## Publishing

Every push to `main` is built and published by GitHub Actions. One-time
setup in the repository: **Settings → Pages → Source: GitHub Actions**.

## Design

See `docs/superpowers/specs/2026-12-14-chicken-cart-design.md`.
