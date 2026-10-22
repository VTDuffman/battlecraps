# FB-043 — final baselines (Phase 9, 2026-10-22)

The crew synergy sim on the **shipped** numbers, after all nine phases.

- **Command:** `npm run build -w @battlecraps/shared && bash scripts/sim/run-fb043-study.sh` (`SIM_N` 1500, smart players 300, the sim's default seed 43, `SIM_TUNING=shipped`).
- **Files:** one per `crew-synergy-sim.mjs` mode (`headline`, `confirm`, `solo`, `combos`, `early`, `edges`, `loner`, `circus`, `rounds`, `late`) + `economy-validate.md` (the classic game's FB-041 bands, N = 4000, seed 7).
- **Result:** see the Phase 9 addendum in `docs/design/fb-043-sim-results.md` — the rail crew +3.8 to +5.2 points for a smart player; the classic game byte-identical to the pre-FB-043 build.
- The Phase 3 runs that chose the numbers are the files one folder up.
