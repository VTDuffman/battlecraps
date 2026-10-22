#!/usr/bin/env bash
# FB-043 — the crew synergy study on the shipped numbers. Writes
# scripts/sim/baselines/fb-043/final/*.md (Phase 9 validation, 2026-10-22).
# (The Phase 3 runs that chose the numbers — design vs proposed tuning — are the
# files directly under baselines/fb-043/; the "proposed" preset became the
# shipped numbers and was folded into the sim's defaults.)
set -e
cd "$(dirname "$0")/../.."
OUT=scripts/sim/baselines/fb-043/final
mkdir -p "$OUT"
export SIM_N=${SIM_N:-1500} SIM_N_SMART=${SIM_N_SMART:-300} SIM_TUNING=shipped
for m in headline confirm solo combos early edges loner circus rounds late; do
  node scripts/sim/crew-synergy-sim.mjs "$m" > "$OUT/$m.md"
done
# The classic game's bands (FB-041's validate) — FB-043 must not move them. Same settings
# N = 4000, seed 7 — byte-identical to the same run on the pre-FB-043 build (da0f556).
SIM_N=4000 SIM_SEED=7 node scripts/sim/gauntlet-economy-sim.mjs validate > "$OUT/economy-validate.md"
echo done
