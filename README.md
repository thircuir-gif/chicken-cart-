# Chicken Cart 🐔

A clay-looking 3D kart racer for the browser: chickens in farm carts racing
through a world seen from chicken height. 1–2 players on one screen
(split-screen) against computer chickens, three farm tracks, worms, beetles,
grasshoppers — and eggs you really shouldn't break.

## Play

Online: https://thircuir-gif.github.io/chicken-cart-/

## Controls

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
