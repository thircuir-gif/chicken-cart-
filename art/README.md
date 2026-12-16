# Art: the Blender models

Every model in the Godot game is made by a Python script here, then saved as a `.blend` file you can open in
Blender, and exported as a `.glb` into `godot/assets/models/`.

| What | Script | Blender file | In the game |
|------|--------|--------------|-------------|
| The six chickens (rigged, with actions `idle boost spin celebrate sulk steer_l steer_r`) | `chickens.py` | `blend/chickens/<name>.blend` | `godot/assets/models/chickens/<name>.glb` |
| The three karts (light, medium, heavy) | `karts.py` | `blend/karts/<kind>.blend` | `godot/assets/models/karts/<kind>.glb` |
| The farm: barn props, farmhouse, windmill, trees, fences, hay, tractor, muck spreader, animals, the farmer, items | `farm.py` | `blend/farm/<name>.blend` | `godot/assets/models/farm/<name>.glb` |
| The richer farm (hand-made wobble, baked AO, materials named by kind such as `wood_door`): village buildings, barn dressing, vehicles, clutter, people, animals, plants, distant hills | `farm2.py` | `blend/farm2/<name>.blend` | `godot/assets/models/farm2/<name>.glb` |
| The thumbprint clay texture | `lib/clay.py` (`make_clay_normal`) | — | `godot/assets/textures/clay_normal.png` |

## Looking at a model on your Mac

Open Blender, then **File → Open** and pick a file in `art/blend/`. To see a chicken move, select the
skeleton (the object called `Chicken`), open the **Action Editor** (Dope Sheet → Action Editor) and pick an
action from the list, then press **Space**.

## Changing a model

A rebuild overwrites the `.blend` files, so keep a change by putting it in the script:

1. Edit the script (for example the colours at the top of `chickens.py`).
2. Rebuild everything:
   ```bash
   pip install bpy          # once; needs Python 3.13
   python3 art/build_all.py
   ```
   or one model: `python3 art/chickens.py fluffy`, `python3 art/karts.py heavy`.
3. Open the game in Godot (or run the tests) and Godot re-imports the new `.glb` files.

You can also run a script from inside Blender: **Scripting** tab → **Open** → the script → **Run Script**.

## The look

- Clay: soft rounded shapes with small lumps (`lumpify`), a matte material, and a shared thumbprint normal map
  that the game applies to every model (`godot/scripts/render/clay_look.gd`).
- Axes: Blender's z is up and models face +y; that becomes Godot's y up and −Z forward. The origin is on
  the ground (karts) or on the seat (chickens).
- Karts: the `Paint` material is recoloured per chicken by the game; wheels `wheel_fl/fr/rl/rr` are separate
  so they can spin and steer; the `Seat` empty is where the chicken sits.
