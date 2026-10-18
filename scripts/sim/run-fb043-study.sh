#!/usr/bin/env bash
# FB-043 Phase 3 — the full synergy study. Writes scripts/sim/baselines/fb-043/*.md
set -e
cd "$(dirname "$0")/../.."
OUT=scripts/sim/baselines/fb-043
mkdir -p "$OUT"
export SIM_N=${SIM_N:-1500} SIM_N_SMART=${SIM_N_SMART:-300}
SIM_TUNING=design   node scripts/sim/crew-synergy-sim.mjs headline > "$OUT/headline-design.md"
SIM_TUNING=proposed node scripts/sim/crew-synergy-sim.mjs headline > "$OUT/headline-proposed.md"
for m in solo combos early edges loner circus rounds; do
  SIM_TUNING=proposed node scripts/sim/crew-synergy-sim.mjs "$m" > "$OUT/$m.md"
done
echo done
