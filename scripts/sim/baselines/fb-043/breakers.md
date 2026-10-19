# FB-043 crew synergy sim — mode breakers, tuning shipped, N = 1500 (smart players 300), seed 43
Tuning (on top of the shipped numbers): {} · pub: {"synergyCard":true,"dismissal":true} · rounds: {"base":0.5,"growth":2,"maxPerPub":3,"atOpening":false}
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## Late-game breakers — availability (and power); synergy card + dismissal on; smart n = 800, chasers n = 1500
"Late combos" = Circus, Glutton, Lone Wolf, Mirror Hall. **Lift** = finish rate of runs where the combo fired minus the finish rate of all runs that reached the same marker (removes the "you had to get deep to fire it" bias).

| Levers | classic smart | all-52 smart | Δ | smart: a late combo fired | smart: lift when a late combo fired | smart p95 late roll ÷ target | late pick rates (Ringleader · Cannibal · Collector · Loner · Understudy) | circus chaser | glutton chaser | mirrorhall chaser | lonewolf chaser |
|---|---|---|---|---|---|---|---|---|---|---|---|
| shipped | 21.6% | 27.9% | 6.3 | 1.1% (top) | -2 pts (n 9) | 1.20 | 1.0% · 0.8% · 5.3% · 1.2% · 2.9% | 11.2% | 15.8% (fired 0.1%, lift +25) | 8.8% (fired 1.0%, lift -9) | 16.1% (fired 2.7%, lift -5) |
| A · late synergy card (Epic / Legendary rail crew from Floor 5) | 21.6% | 23.1% | 1.5 | 0.9% (top) | -4 pts (n 7) | 0.93 | 0.6% · 0.2% · 3.3% · 0.0% · 2.4% | 11.5% | 15.7% (fired 0.1%, lift +25) | 9.3% (fired 1.9%, lift +1) | 15.1% (fired 2.7%, lift -10) |
| B · earlier gates (Epic after 9, Legendary after 15) | 18.3% | 24.8% | 6.5 | 0.4% (top) | +18 pts (n 4) | 0.88 | 0.3% · 0.0% · 3.4% · 1.1% · 2.5% | 11.2% | 15.9% (fired 0.2%, lift +39) | 8.6% (fired 2.3%, lift -10) | 14.5% (fired 2.8%, lift -0) |
| C · cheaper late rail crew (Epic 5×, Legendary 6×) | 21.6% | 26.0% | 4.4 | 0.6% (top) | -4 pts (n 5) | 1.04 | 5.6% · 1.1% · 12.2% · 0.0% · 8.9% | 10.7% (fired 0.5%, lift -12) | 14.7% (fired 5.0%, lift +17) | 8.0% (fired 5.6%, lift -6) | 14.0% (fired 10.9%, lift -3) |
| A + B + C | 18.3% | 22.9% | 4.6 | 2.1% (top) | -8 pts (n 20) | 1.25 | 5.2% · 0.8% · 11.3% · 3.0% · 7.4% | 7.9% (fired 0.1%, lift +41) | 13.3% (fired 7.4%, lift +14) | 7.8% (fired 4.3%, lift -7) | 14.6% (fired 12.5%, lift -0) |
| A + B + C + Loner ×2 | 18.3% | 23.4% | 5.1 | 2.8% (top) | -7 pts (n 34) | 1.85 | 4.2% · 0.6% · 11.1% · 7.0% · 7.8% | 7.5% (fired 0.1%, lift +56) | 13.7% (fired 7.8%, lift +10) | 8.1% (fired 4.5%, lift -2) | 16.5% (fired 13.9%, lift +7) |
| A + B + C + every late buff | 18.3% | 25.3% | 7.0 | 5.5% (top) | +6 pts (n 60) | 6.08 | 13.0% · 1.3% · 22.4% · 5.4% · 15.9% | 12.1% (fired 0.3%, lift +29) | 15.9% (fired 8.5%, lift +15) | 8.1% (fired 4.5%, lift -2) | 16.5% (fired 13.9%, lift +7) |

### Every combo the smart player fired — share of runs · lift (actual − expected finish)
| Levers | circus | glutton | lonewolf | mirrorhall | burn | bank | graduate | fullhouse | feedback |
|---|---|---|---|---|---|---|---|---|---|
| shipped | · | · | · | 1.1% · -2 | 4.5% · -3 | 1.1% · -24 | 0.4% · -18 | 7.8% · +9 | 6.1% · +2 |
| A · late synergy card (Epic / Legendary rail crew from Floor 5) | · | · | · | 0.9% · -4 | 2.8% · -2 | 1.4% · -21 | 0.1% · +28 | 4.1% · +9 | 4.4% · +4 |
| B · earlier gates (Epic after 9, Legendary after 15) | · | · | 0.1% · +19 | 0.4% · +18 | 2.8% · -1 | 1.6% · -0 | 0.5% · +18 | 5.4% · +3 | 6.0% · +5 |
| C · cheaper late rail crew (Epic 5×, Legendary 6×) | · | · | · | 0.6% · -4 | 3.0% · +11 | 2.0% · -5 | 1.1% · -7 | 6.6% · +2 | 6.1% · +1 |
| A + B + C | · | 0.3% · -33 | 0.1% · +32 | 2.1% · -8 | 1.3% · +9 | 1.3% · -3 | 0.4% · -10 | 2.9% · +5 | 2.8% · +11 |
| A + B + C + Loner ×2 | · | · | 1.5% · -15 | 2.8% · -3 | 1.3% · -8 | 0.8% · -21 | 0.5% · +24 | 3.3% · +9 | 2.0% · +3 |
| A + B + C + every late buff | · | 0.9% · +23 | 1.1% · +5 | 5.5% · +4 | 1.6% · +1 | 0.6% · +7 | 0.5% · +22 | 1.8% · +5 | 0.5% · +4 |

_645 s_
