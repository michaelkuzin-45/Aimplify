#!/usr/bin/env bash
# Rebuilds and lights the atrium. Run from the project root, then `npm run atrium`.
#   scripts/blender/atrium/run.sh          everything (the fonts come from `npm run fonts`)
#   scripts/blender/atrium/run.sh bake     keep the built scene; prepare, bake and export only
#   BLENDER=<path> overrides the Blender location
set -euo pipefail
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.1/blender.exe}"
filter() { grep -E --line-buffered "^(TOTAL|BAKED|DENOISE|EXPORTED)|rror|Traceback|line [0-9]+" || true; }
if [ "${1:-}" != "bake" ]; then
  "$B" -b --factory-startup --python-exit-code 1 --python scripts/blender/atrium/build.py 2>&1 | filter
fi
"$B" -b blender/atrium/building.blend --python-exit-code 1 --python scripts/blender/atrium/bake.py -- prepare 2>&1 | filter
for area in atrium upper gallery passage rotunda systems games suite; do
  "$B" -b blender/atrium/bake.blend --python-exit-code 1 --python scripts/blender/atrium/bake.py -- bake --areas "$area" --samples "${SAMPLES:-28}" 2>&1 | filter
done
"$B" -b blender/atrium/bake.blend --python-exit-code 1 --python scripts/blender/atrium/bake.py -- export 2>&1 | filter
echo ALLDONE
