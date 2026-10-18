# FB-043 crew synergy sim — mode early, tuning proposed, N = 1500 (smart players 300), seed 43
Tuning: {"wingman":{"cashMult":0.4},"hypeMan":{"hype":0.35},"alchemist":{"winsOnly":true,"multPerMaxBet":0.5},"anchor":{"mode":"each","perFire":0.5},"scapegoat":{"hazardPayMult":0.1}}
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## Early game — Floors 1–3 from a new run (per-floor reach / boss clear)
| Player | Unlocks | Clear F1 boss | Clear F2 boss | Clear F3 boss | Δ F3 vs baseline |
|---|---|---|---|---|---|
| classic-greedy | classic | 62.3% | 49.7% | 41.3% | — |
| full-greedy | all | 54.0% | 42.7% | 38.7% | -2.7 |
| full-greedy | new | 60.7% | 46.7% | 39.0% | -2.3 |
| feedback | all | 38.5% | 25.8% | 18.7% | -22.7 |
| feedback | new | 39.0% | 25.1% | 16.3% | -25.0 |
| bank | all | 34.3% | 19.9% | 14.3% | -27.0 |
| chaos | all | 39.2% | 13.7% | 5.7% | -35.6 |
| chaos | new | 37.9% | 17.8% | 12.2% | -29.1 |

_16 s_
