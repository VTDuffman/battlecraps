# FB-043 crew synergy sim — mode rounds, tuning proposed, N = 1500 (smart players 300), seed 43
Tuning: {"wingman":{"cashMult":0.4},"hypeMan":{"hype":0.35},"alchemist":{"winsOnly":true,"multPerMaxBet":0.5},"anchor":{"mode":"each","perFire":0.5},"scapegoat":{"hazardPayMult":0.1}}
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## Buy Another Round — price curves (finish rate · rounds per pub · round spend share)
| Price | classic-greedy | full-greedy | feedback | circus | glutton |
|---|---|---|---|---|---|
| no rounds | 20.4% · 0.00 · 0.0% | 26.7% · 0.00 · 0.0% | 10.2% · 0.00 · 0.0% | 17.0% · 0.00 · 0.0% | 18.8% · 0.00 · 0.0% |
| 0.5× ×1.5 | 16.0% · 1.02 · 30.1% | 20.0% · 1.03 · 29.0% | 7.2% · 0.79 · 69.0% | 12.9% · 0.88 · 71.4% | 17.6% · 0.53 · 83.4% |
| 0.5× ×2 | 17.8% · 0.80 · 28.7% | 25.8% · 0.76 · 28.7% | 6.6% · 0.70 · 57.0% | 15.8% · 0.64 · 59.1% | 17.7% · 0.36 · 71.9% |
| 1× ×2 (design) | 16.0% · 0.45 · 25.8% | 16.4% · 0.45 · 30.4% | 7.3% · 0.45 · 49.6% | 18.5% · 0.35 · 52.4% | 18.5% · 0.18 · 65.1% |
| 1× ×3 | 18.2% · 0.44 · 26.2% | 22.7% · 0.45 · 27.4% | 7.7% · 0.47 · 48.7% | 17.1% · 0.34 · 50.2% | 18.5% · 0.18 · 65.0% |
| 2× ×2 | 20.9% · 0.01 · 4.6% | 19.6% · 0.02 · 6.1% | 10.3% · 0.02 · 8.7% | 17.1% · 0.01 · 0.3% | 19.9% · 0.00 · 0.1% |
| 1× ×2, up to 8 | 16.0% · 0.45 · 25.8% | 16.4% · 0.45 · 30.4% | 7.3% · 0.45 · 49.6% | 18.5% · 0.35 · 52.4% | 18.5% · 0.18 · 65.1% |
| 1× ×2, not at the opening pub | 17.8% · 0.46 · 23.5% | 16.4% · 0.44 · 29.7% | 7.3% · 0.43 · 48.6% | 15.2% · 0.33 · 50.8% | 18.5% · 0.18 · 65.1% |

_155 s_
