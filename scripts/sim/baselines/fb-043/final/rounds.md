# FB-043 crew synergy sim — mode rounds, tuning shipped, N = 1500 (smart players 300), seed 43
Tuning (on top of the shipped numbers): {} · pub: {"synergyCard":true,"dismissal":true} · rounds: {"base":0.5,"growth":2,"maxPerPub":3,"atOpening":false}
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## Buy Another Round — price curves (finish rate · rounds per pub · round spend share)
| Price | classic-greedy | full-greedy | feedback | circus | glutton |
|---|---|---|---|---|---|
| no rounds | 19.6% · 0.00 · 0.0% | 24.0% · 0.00 · 0.0% | 9.5% · 0.00 · 0.0% | 13.7% · 0.00 · 0.0% | 16.8% · 0.00 · 0.0% |
| 0.5× ×1.5 | 19.1% · 0.94 · 30.3% | 25.3% · 1.06 · 25.9% | 8.3% · 0.52 · 62.1% | 9.1% · 0.66 · 62.9% | 14.2% · 0.43 · 82.4% |
| 0.5× ×2 | 18.2% · 0.67 · 23.9% | 24.9% · 0.75 · 24.9% | 7.9% · 0.41 · 51.4% | 11.3% · 0.49 · 51.4% | 14.8% · 0.31 · 71.3% |
| 1× ×2 (design) | 18.2% · 0.40 · 22.7% | 20.0% · 0.42 · 27.6% | 8.3% · 0.31 · 43.1% | 11.8% · 0.28 · 43.6% | 15.4% · 0.16 · 61.4% |
| 1× ×3 | 19.1% · 0.40 · 25.1% | 27.6% · 0.44 · 29.7% | 8.8% · 0.30 · 41.9% | 12.5% · 0.28 · 43.3% | 15.5% · 0.16 · 61.4% |
| 2× ×2 | 20.0% · 0.02 · 4.8% | 26.7% · 0.03 · 6.7% | 9.9% · 0.01 · 7.2% | 14.1% · 0.00 · 0.4% | 16.9% · 0.00 · 2.0% |
| 1× ×2, up to 8 | 18.2% · 0.40 · 22.7% | 29.3% · 0.49 · 42.3% | 8.3% · 0.31 · 43.1% | 11.8% · 0.28 · 43.6% | 15.4% · 0.16 · 61.4% |
| 1× ×2, not at the opening pub | 18.2% · 0.40 · 22.7% | 20.0% · 0.42 · 27.6% | 8.3% · 0.31 · 43.1% | 11.8% · 0.28 · 43.6% | 15.4% · 0.16 · 61.4% |

_342 s_
