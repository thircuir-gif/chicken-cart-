#!/usr/bin/env bash
# Runs the headless Godot tests. Usage: godot/tests/run.sh [name-filter]
set -uo pipefail
cd "$(dirname "$0")/.."
G="${GODOT:-$HOME/godot/godot}"
"$G" --headless --import > /dev/null 2>&1
OUT=$("$G" --headless --fixed-fps 60 -s res://tests/runner.gd -- "${1:-}" 2>&1)
CODE=$?
echo "$OUT" | grep -vE "^(Godot Engine|$)" | grep -E "FAIL|ERROR|SCRIPT|at: " | head -60
echo "$OUT" | grep -E "passed, [0-9]+ failed" | tail -1
if echo "$OUT" | grep -q "SCRIPT ERROR"; then echo "script errors present"; exit 1; fi
exit $CODE
