#!/usr/bin/env bash
# Exports the Godot game for the web into dist/next/.
set -euo pipefail
cd "$(dirname "$0")/../godot"
G="${GODOT:-$HOME/godot/godot}"
mkdir -p ../dist/next
"$G" --headless --import > /dev/null 2>&1 || true
"$G" --headless --export-release Web ../dist/next/index.html 2>&1 | grep -E "ERROR|error" | grep -v "^$" || true
test -f ../dist/next/index.wasm && test -f ../dist/next/index.pck
echo "exported to dist/next"
