#!/usr/bin/env bash
# Bakes the rooftop and the three rooms, then packs them for the website. Run from the project root.
#   scripts/blender/portfolio/run.sh [scene ...]      BLENDER=<path> overrides the Blender location
set -euo pipefail
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.1/blender.exe}"
scenes=("$@"); [ ${#scenes[@]} -eq 0 ] && scenes=(rooftop exotics arkommunities markov-automotive logistics)
for s in "${scenes[@]}"; do
  samples=48; [ "$s" != rooftop ] && samples=64
  "$B" -b --factory-startup --python-exit-code 1 --python scripts/blender/portfolio/bake.py -- "$s" "$samples" 1 2>&1 \
    | grep -E --line-buffered "^(TOTAL|GROUP|BAKED|DENOISE|EXPORTED)|rror|Traceback|line [0-9]+"
done
