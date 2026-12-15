#!/usr/bin/env bash
# Downloads Godot (headless-capable Linux build) and its web export templates if missing.
set -euo pipefail
VER=4.8
DIR="${GODOT_HOME:-$HOME/godot}"
TPL="$HOME/.local/share/godot/export_templates/${VER}.stable"
mkdir -p "$DIR" "$TPL"
URL=https://github.com/godotengine/godot/releases/download/${VER}-stable
if [ ! -x "$DIR/godot" ]; then
  curl -sSL -o "$DIR/godot.zip" "$URL/Godot_v${VER}-stable_linux.x86_64.zip"
  unzip -oq "$DIR/godot.zip" -d "$DIR" && rm "$DIR/godot.zip"
  mv "$DIR/Godot_v${VER}-stable_linux.x86_64" "$DIR/godot"
fi
if [ ! -f "$TPL/web_nothreads_release.zip" ]; then
  curl -sSL -o "$DIR/templates.tpz" "$URL/Godot_v${VER}-stable_export_templates.tpz"
  unzip -oqj "$DIR/templates.tpz" 'templates/web_*' 'templates/version.txt' -d "$TPL"
  rm "$DIR/templates.tpz"
fi
echo "$DIR/godot"
