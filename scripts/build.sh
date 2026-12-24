#!/usr/bin/env bash
# Compiles both contracts into out/. Needs the Compact compiler 0.37.0: set COMPACTC to its path if it is not on PATH.
set -euo pipefail
cd "$(dirname "$0")/.."
compiler="${COMPACTC:-compactc}"
"$compiler" contracts/v1/fiden.compact out/fiden
"$compiler" contracts/v2/savings.compact out/savings
