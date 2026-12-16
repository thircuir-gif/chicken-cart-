#!/usr/bin/env python3
"""Builds the game's embedded fonts (both SIL Open Font Licence) into godot/assets/fonts/.

- Fredoka (rounded latin display face), fixed at weight 600, cut to Latin-1 plus the
  punctuation the game uses.
- ZCOOL KuaiLe (playful Simplified Chinese face), cut to exactly the characters that the
  game's scripts contain (the I18n tables and any other non-ASCII text in godot/scripts).

Run again after adding Chinese text:  python3 tools/subset_font.py
Needs: pip install fonttools
"""
import pathlib
import re
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / "tools" / ".font-cache"
OUT = ROOT / "godot" / "assets" / "fonts"
BASE = "https://raw.githubusercontent.com/google/fonts/main/ofl/"
SOURCES = {
    "fredoka": ("fredoka/Fredoka%5Bwdth,wght%5D.ttf", "fredoka/OFL.txt"),
    "zcool_kuaile": ("zcoolkuaile/ZCOOLKuaiLe-Regular.ttf", "zcoolkuaile/OFL.txt"),
}


def fetch(rel: str) -> pathlib.Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    dst = CACHE / rel.replace("/", "_").replace("%5B", "[").replace("%5D", "]")
    if not dst.exists():
        print("downloading", rel)
        urllib.request.urlretrieve(BASE + rel, dst)
    return dst


def game_text() -> str:
    chars = set()
    for p in (ROOT / "godot" / "scripts").rglob("*.gd"):
        for s in re.findall(r'"((?:[^"\\]|\\.)*)"', p.read_text(encoding="utf-8")):
            chars.update(s)
    return "".join(sorted(chars))


def cut(src: pathlib.Path, dst: pathlib.Path, text: str, unicodes=()) -> None:
    opts = subset.Options()
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    font = TTFont(src)
    if "fvar" in font:
        font = instancer.instantiateVariableFont(font, {"wght": 600, "wdth": 100})
    s = subset.Subsetter(opts)
    s.populate(text=text, unicodes=list(unicodes))
    s.subset(font)
    font.save(dst)
    print(dst.relative_to(ROOT), dst.stat().st_size // 1024, "KB")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    text = game_text()
    latin = range(0x20, 0x17F)
    extra = "·—–…×‘’“”"
    fred_src, fred_lic = (fetch(r) for r in SOURCES["fredoka"])
    cut(fred_src, OUT / "fredoka.ttf", extra, latin)
    zc_src, zc_lic = (fetch(r) for r in SOURCES["zcool_kuaile"])
    cjk = "".join(c for c in text if ord(c) > 0x2000) + extra + "０１２３４５６７８９"
    cut(zc_src, OUT / "zcool_kuaile.ttf", cjk)
    (OUT / "OFL-Fredoka.txt").write_bytes(fred_lic.read_bytes())
    (OUT / "OFL-ZCOOL-KuaiLe.txt").write_bytes(zc_lic.read_bytes())
    missing = [c for c in cjk if ord(c) not in TTFont(OUT / "zcool_kuaile.ttf").getBestCmap()]
    if missing:
        print("not in ZCOOL KuaiLe:", "".join(missing))


if __name__ == "__main__":
    main()
