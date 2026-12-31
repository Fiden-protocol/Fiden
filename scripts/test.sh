#!/usr/bin/env bash
# Runs all tests, four parts at a time. Each part needs about 500 MB of memory.
set -uo pipefail
cd "$(dirname "$0")/.."
printf '%s\n' "PART=0/4 node tests/v1/core.test.mjs" "PART=1/4 node tests/v1/core.test.mjs" "PART=2/4 node tests/v1/core.test.mjs" "PART=3/4 node tests/v1/core.test.mjs" \
  "PART=0/3 node tests/v1/auto.test.mjs" "PART=1/3 node tests/v1/auto.test.mjs" "PART=2/3 node tests/v1/auto.test.mjs" "PART=0/3 node tests/v1/whitepaper.test.mjs" "PART=1/3 node tests/v1/whitepaper.test.mjs" "PART=2/3 node tests/v1/whitepaper.test.mjs" \
  "PART=0/2 node tests/v2/savings.test.mjs" "PART=1/2 node tests/v2/savings.test.mjs" "PART=0/2 node tests/v2/end.test.mjs" "PART=1/2 node tests/v2/end.test.mjs" \
  "PART=0/4 node tests/v1/posters.test.mjs" "PART=1/4 node tests/v1/posters.test.mjs" "PART=2/4 node tests/v1/posters.test.mjs" "PART=3/4 node tests/v1/posters.test.mjs" \
  "MS=20000 SEED=1 node tests/v1/random.test.mjs" "MS=20000 SEED=2 HARD=1 node tests/v1/random.test.mjs" | xargs -P 4 -I{} bash -c '{} 2>&1 || { echo "FAILED: {}"; exit 1; }'
