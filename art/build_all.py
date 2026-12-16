"""Builds every model: python3 art/build_all.py  (needs `pip install bpy`, Python 3.13).

Writes the .blend files to art/blend/ and the .glb files into godot/assets/models/. Open a .blend in Blender
to look at or change a model by hand; to keep a change, put it in the script, since a rebuild overwrites them.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "lib"))

import clay  # noqa: E402
import chickens  # noqa: E402
import karts  # noqa: E402


def main():
    clay.make_clay_normal()
    chickens.main()
    karts.main()
    for extra in ("farm", "farm2"):
        path = os.path.join(HERE, extra + ".py")
        if os.path.exists(path):
            __import__(extra).main()


if __name__ == "__main__":
    main()
