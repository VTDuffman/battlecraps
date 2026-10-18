# FB-043 crew synergy sim — mode circus, tuning proposed, N = 1500 (smart players 300), seed 43
Tuning: {"wingman":{"cashMult":0.4},"hypeMan":{"hype":0.35},"alchemist":{"winsOnly":true,"multPerMaxBet":0.5},"anchor":{"mode":"each","perFire":0.5},"scapegoat":{"hazardPayMult":0.1}}
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## Ringleader + Collector (+ Roadie, Streaker) — the runaway check
| Tuning | circus finish | circus p95 best roll ÷ target | max ×Mult | median rolls per late marker | full-greedy finish |
|---|---|---|---|---|---|
| design (Collector +0.01/fire, no cap) | 18.5% | 0.36 | 2.55 | 13 | 17.3% |
| Collector +0.005/fire | 17.9% | 0.37 | 1.73 | 14 | 19.3% |
| Collector cap ×2.0 | 18.7% | 0.36 | 2.00 | 13 | 17.3% |
| Collector cap ×1.5 | 17.3% | 0.37 | 1.50 | 13 | 17.3% |
| Collector +0.02/fire (stress) | 15.7% | 0.36 | 3.66 | 13 | 25.3% |
| Streaker cap 10 | 18.5% | 0.36 | 2.55 | 13 | 16.0% |

_45 s_
