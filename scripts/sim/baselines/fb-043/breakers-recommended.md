# FB-043 crew synergy sim — mode breakers, tuning shipped, N = 1500 (smart players 300), seed 43
Tuning (on top of the shipped numbers): {} · pub: {"synergyCard":true,"dismissal":true} · rounds: {"base":0.5,"growth":2,"maxPerPub":3,"atOpening":false}
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## Late-game breakers — availability (and power); synergy card + dismissal on; smart n = 800, chasers n = 1500
"Late combos" = Circus, Glutton, Lone Wolf, Mirror Hall. **Lift** = finish rate of runs where the combo fired minus the finish rate of all runs that reached the same marker (removes the "you had to get deep to fire it" bias).

| Levers | classic smart | all-52 smart | Δ | smart: a late combo fired | smart: lift when a late combo fired | smart p95 late roll ÷ target | late pick rates (Ringleader · Cannibal · Collector · Loner · Understudy) | circus chaser | glutton chaser | mirrorhall chaser | lonewolf chaser |
|---|---|---|---|---|---|---|---|---|---|---|---|
| shipped | 21.6% | 27.9% | 6.3 | 1.1% (top) | -2 pts (n 9) | 1.20 | 1.0% · 0.8% · 5.3% · 1.2% · 2.9% | 11.2% | 15.8% (fired 0.1%, lift +25) | 8.8% (fired 1.0%, lift -9) | 16.1% (fired 2.7%, lift -5) |
| C + every late buff (recommended) | 21.6% | 23.8% | 2.1 | 1.4% (top) | -5 pts (n 19) | 1.98 | 17.2% · 3.0% · 24.7% · 5.2% · 9.5% | 11.6% (fired 0.8%, lift +15) | 14.9% (fired 6.6%, lift +19) | 7.8% (fired 5.7%, lift -7) | 16.4% (fired 14.3%, lift +5) |

### Every combo the smart player fired — share of runs · lift (actual − expected finish)
| Levers | circus | glutton | lonewolf | mirrorhall | burn | bank | graduate | fullhouse | feedback |
|---|---|---|---|---|---|---|---|---|---|
| shipped | · | · | · | 1.1% · -2 | 4.5% · -3 | 1.1% · -24 | 0.4% · -18 | 7.8% · +9 | 6.1% · +2 |
| C + every late buff (recommended) | · | 0.1% · +21 | 0.9% · +2 | 1.4% · -13 | 1.9% · +16 | 1.6% · -2 | 0.6% · -16 | 5.4% · +2 | 4.3% · +10 |

_180 s_
