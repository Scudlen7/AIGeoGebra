#!/usr/bin/env bash
set -eo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
if [ -f "$HOME/.elan/env" ]; then . "$HOME/.elan/env"; fi
if ! command -v node >/dev/null && [ -f "$HOME/.nvm/nvm.sh" ]; then . "$HOME/.nvm/nvm.sh"; fi

# Keep Linux binaries and Lake's many small files off Windows-mounted drives.
cache="${XDG_CACHE_HOME:-$HOME/.cache}/aiggb-lean/work"
mkdir -p "$cache"
cd "$cache"
for file in lean-toolchain lakefile.toml lake-manifest.json; do
  cmp -s "$here/$file" "$file" || cp "$here/$file" "$file"
done

case "${1:-verify}" in
  setup) exec lake exe cache get Mathlib.Tactic.NormNum.RealSqrt Mathlib.Tactic.Linarith Mathlib.Tactic.Ring ;;
  verify|bench|test) ;;
  *) echo "Usage: bash run.sh [setup|test|verify|bench]" >&2; exit 2 ;;
esac

# Release Lake before measuring the separate Lean process.
LEAN_PATH="$(lake env printenv LEAN_PATH)"
export LEAN_PATH
if [ "${1:-}" = test ]; then exec node --test "$here"/*.test.ts; fi
exec node "$here/${1:-verify}.ts"
