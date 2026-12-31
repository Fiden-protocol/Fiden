#!/usr/bin/env bash
# Compiles the contract and the two additions into out/. Needs the Compact compiler 0.37.0: set COMPACTC to its path if it is not on PATH.
set -euo pipefail
cd "$(dirname "$0")/.."
compiler="${COMPACTC:-compactc}"
"$compiler" contracts/v1/fiden.compact out/fiden
"$compiler" contracts/v2/end.compact out/end
"$compiler" contracts/v2/savings.compact out/savings
