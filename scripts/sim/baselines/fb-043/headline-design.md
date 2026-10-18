# FB-043 crew synergy sim — mode headline, tuning design, N = 1500 (smart players 300), seed 43
Tuning: {}
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## Headline — whole runs, all players (tuning: design; Buy Another Round 1× max bet ×2/round, ≤3/pub)
| Player | Runs | Finish | Δ vs baseline | Reach F4 | Reach F7 | Reach F9 | Depth (mean ± sd, markers) | p95 best roll ÷ target | max best roll | p95 peak Hype | max ×Mult | Rounds / pub | Main losses |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classic-greedy | 300 | 14.3% | — | 37.3% | 24.3% | 19.7% | 10.1 ± 10.0 | 0.56 | 0.80 | 5.38 | 1.00 | 0.45 | shooters@F1 37.0%, pip@The Executive 8.3%, shooters@Sarge 7.7% |
| full-greedy | 300 | 20.0% | +5.7 | 39.7% | 30.0% | 22.0% | 10.8 ± 10.6 | 1.08 | 17.43 | 5.72 | 6.50 | 0.48 | shooters@F1 39.0%, shooters@F2 6.3%, pip@The Executive 5.3% |
| econ-mixed | 1500 | 17.2% | +2.9 | 39.6% | 26.5% | 21.2% | 10.4 ± 10.4 | 0.42 | 0.57 | 3.85 | 1.00 | 0.00 | shooters@F1 41.7%, pip@The Executive 7.4%, shooters@F2 6.7% |
| econ-cash | 1500 | 13.2% | -1.1 | 41.5% | 23.3% | 17.9% | 10.1 ± 10.1 | 0.23 | 0.30 | 1.60 | 1.00 | 0.00 | shooters@F1 45.9%, pip@The Executive 7.7%, shooters@F2 4.5% |
| classic-cash | 300 | 14.0% | -0.3 | 47.3% | 24.7% | 18.0% | 11.4 ± 9.6 | 0.33 | 0.41 | 2.65 | 1.00 | 0.70 | shooters@F1 28.7%, pip@The Executive 8.3%, shooters@F2 7.3% |
| classic-hype | 300 | 0.3% | -14.0 | 3.0% | 0.7% | 0.3% | 3.0 ± 2.9 | 0.52 | 0.93 | 5.75 | 1.00 | 0.57 | shooters@F1 56.0%, shooters@F2 16.0%, shooters@The Foreman 7.3% |
| chaos | 1500 | 0.3% | -14.1 | 6.1% | 1.1% | 0.4% | 3.7 ± 3.7 | 0.42 | 0.86 | 4.00 | 2.17 | 0.00 | shooters@F1 51.1%, shooters@F2 13.7%, shooters@Sarge 7.1% |
| feedback | 1500 | 4.1% | -10.3 | 14.3% | 8.3% | 5.3% | 5.3 ± 6.9 | 0.44 | 0.79 | 4.20 | 1.50 | 0.46 | shooters@F1 56.1%, shooters@F2 9.8%, shooters@Sarge 6.1% |
| bank | 1500 | 2.9% | -11.5 | 15.1% | 6.5% | 4.2% | 5.0 ± 6.5 | 0.53 | 1.16 | 5.64 | 1.50 | 0.36 | shooters@F1 55.3%, shooters@F2 7.5%, broke@F1 5.7% |
| burn | 1500 | 8.6% | -5.7 | 29.7% | 16.1% | 11.1% | 7.9 ± 8.9 | 0.83 | 2.07 | 4.75 | 3.98 | 0.43 | shooters@F1 48.9%, pip@The Executive 5.9%, shooters@F2 5.6% |
| lonewolf | 1500 | 2.1% | -12.3 | 30.8% | 9.0% | 3.7% | 7.8 ± 7.3 | 0.30 | 0.59 | 2.95 | 3.38 | 0.17 | shooters@F1 36.5%, shooters@F2 10.2%, shooters@Mme. Le Prix 8.7% |
| graduate | 1500 | 10.1% | -4.3 | 45.5% | 21.5% | 14.1% | 10.4 ± 9.3 | 0.41 | 0.95 | 3.40 | 1.63 | 0.45 | shooters@F1 36.4%, pip@The Executive 10.1%, shooters@Mme. Le Prix 5.5% |
| glutton | 1500 | 18.5% | +4.2 | 50.1% | 31.6% | 24.9% | 12.3 ± 10.5 | 0.36 | 0.61 | 3.40 | 1.63 | 0.18 | shooters@F1 33.3%, pip@The Executive 9.3%, shooters@F2 6.3% |
| circus | 1500 | 18.5% | +4.2 | 48.2% | 31.3% | 23.8% | 12.0 ± 10.5 | 0.36 | 0.59 | 3.25 | 2.55 | 0.35 | shooters@F1 36.2%, pip@The Executive 8.5%, shooters@F2 4.6% |
| longshift | 1500 | 9.1% | -5.2 | 32.8% | 18.7% | 13.8% | 8.8 ± 9.3 | 0.40 | 0.67 | 3.95 | 1.50 | 0.73 | shooters@F1 42.9%, shooters@F2 7.4%, shooters@Sarge 6.9% |
| mirrorhall | 1500 | 14.7% | +0.4 | 48.4% | 27.9% | 19.8% | 11.5 ± 10.1 | 0.43 | 0.90 | 3.45 | 1.50 | 0.50 | shooters@F1 36.2%, pip@The Executive 8.9%, shooters@F2 5.3% |
| fullhouse | 1500 | 9.7% | -4.7 | 43.1% | 21.3% | 14.4% | 10.1 ± 9.4 | 0.35 | 0.65 | 2.95 | 1.50 | 0.46 | shooters@F1 37.7%, pip@The Executive 9.5%, shooters@F2 6.2% |
| palindrome | 1500 | 0.7% | -13.6 | 11.1% | 2.5% | 1.0% | 4.0 ± 4.8 | 0.39 | 0.85 | 3.10 | 2.00 | 0.51 | shooters@F1 58.6%, shooters@F2 10.3%, shooters@Sarge 4.5% |
| loanshark | 1500 | 8.9% | -5.5 | 18.1% | 12.3% | 10.3% | 5.9 ± 8.3 | 0.64 | 1.04 | 4.75 | 1.50 | 0.27 | shooters@F1 55.7%, broke@F1 6.5%, shooters@F2 6.5% |
| martyr | 1500 | 17.1% | +2.7 | 45.6% | 28.7% | 22.3% | 11.4 ± 10.4 | 0.38 | 0.72 | 3.40 | 1.50 | 0.55 | shooters@F1 36.9%, pip@The Executive 8.3%, shooters@F2 5.3% |

### Combos — share of runs where the signature fired (median floor of the first fire)
| Player | feedback | bank | burn | fallguy | longshift | graduate | mirrorhall | lonewolf | glutton | circus | fullhouse |
|---|---|---|---|---|---|---|---|---|---|---|---|
| classic-greedy | · | · | · | · | · | · | · | · | · | · | · |
| full-greedy | 1.3% (F8) | 1.7% (F5) | 5.0% (F8) | · | · | · | 1.0% (F9) | · | · | · | 0.3% (F8) |
| econ-mixed | · | · | · | · | · | · | · | · | · | · | · |
| econ-cash | · | · | · | · | · | · | · | · | · | · | · |
| classic-cash | · | · | · | · | · | · | · | · | · | · | · |
| classic-hype | · | · | · | · | · | · | · | · | · | · | · |
| chaos | · | · | 0.1% (F9) | 0.3% (F3) | · | 0.1% (F6) | · | · | · | · | · |
| feedback | 0.4% (F9) | · | · | · | · | · | · | · | · | · | · |
| bank | · | 1.3% (F6) | · | · | · | · | · | · | · | · | · |
| burn | · | · | 9.1% (F5) | · | · | · | · | · | · | · | · |
| lonewolf | · | · | · | · | · | · | · | 0.7% (F8) | · | · | · |
| graduate | · | · | · | · | · | 14.1% (F5) | · | · | · | · | · |
| glutton | · | · | · | · | · | · | · | · | · | · | · |
| circus | · | · | · | · | · | · | · | · | · | · | · |
| longshift | · | · | · | · | 2.1% (F8) | · | · | · | · | · | · |
| mirrorhall | · | · | · | · | · | · | 0.7% (F9) | · | · | · | · |
| fullhouse | · | · | · | · | · | · | · | · | · | · | 0.5% (F9) |
| palindrome | · | · | · | · | · | · | · | · | · | · | · |
| loanshark | · | · | · | · | · | · | · | · | · | · | · |
| martyr | · | · | · | · | · | · | · | · | · | · | · |

### Where the big rolls happen — p95 of the best single roll ÷ that marker's target, by stage
| Player | Floors 1–3 | Floors 4–6 | Floors 7–9 |
|---|---|---|---|
| classic-greedy | 0.42 | 0.49 | 0.52 |
| full-greedy | 0.48 | 0.67 | 0.93 |
| econ-mixed | 0.28 | 0.41 | 0.37 |
| econ-cash | 0.22 | 0.22 | 0.20 |
| classic-cash | 0.30 | 0.29 | 0.25 |
| classic-hype | 0.52 | 0.00 | 0.00 |
| chaos | 0.40 | 0.20 | 0.00 |
| feedback | 0.39 | 0.40 | 0.34 |
| bank | 0.45 | 0.47 | 0.36 |
| burn | 0.39 | 0.68 | 0.59 |
| lonewolf | 0.28 | 0.21 | 0.18 |
| graduate | 0.33 | 0.35 | 0.31 |
| glutton | 0.32 | 0.31 | 0.29 |
| circus | 0.31 | 0.32 | 0.30 |
| longshift | 0.34 | 0.34 | 0.32 |
| mirrorhall | 0.34 | 0.36 | 0.35 |
| fullhouse | 0.31 | 0.32 | 0.27 |
| palindrome | 0.36 | 0.32 | 0.00 |
| loanshark | 0.52 | 0.59 | 0.46 |
| martyr | 0.32 | 0.33 | 0.33 |

### The smart player's pick rate — hired ÷ offered (all 52; ≥ 30 offers)
| Crew | Rarity | Offered | Hired | Pick rate |
|---|---|---|---|---|
| Momentum | Starter | 229 | 161 | 70.3% |
| Even Keel | Starter | 266 | 160 | 60.2% |
| Ace McGee | Starter | 249 | 139 | 55.8% |
| Lucky Charm | Rare | 106 | 54 | 50.9% |
| Contrarian | Starter | 291 | 115 | 39.5% |
| Close Call | Starter | 303 | 111 | 36.6% |
| Lookout | Starter | 310 | 106 | 34.2% |
| Echo | Starter | 348 | 105 | 30.2% |
| Pressure Cooker | Starter | 328 | 91 | 27.7% |
| Bookkeeper | Starter | 319 | 85 | 26.6% |
| **Union Rep** | Starter | 296 | 71 | 24.0% |
| Grinder | Starter | 312 | 73 | 23.4% |
| Odd Couple | Starter | 343 | 78 | 22.7% |
| Drunk Uncle | Rare | 135 | 30 | 22.2% |
| Mimic | Epic | 83 | 17 | 20.5% |
| **Arsonist** | Rare | 148 | 28 | 18.9% |
| Mirror | Starter | 372 | 69 | 18.5% |
| **Loan Shark** | Uncommon | 216 | 40 | 18.5% |
| **Wingman** | Starter | 304 | 55 | 18.1% |
| **Roadie** | Rare | 134 | 23 | 17.2% |
| **Middle Child** | Rare | 160 | 25 | 15.6% |
| **Hype Man** | Starter | 370 | 55 | 14.9% |
| Doorman | Starter | 332 | 47 | 14.2% |
| Lefty McGuffin | Epic | 89 | 12 | 13.5% |
| Physics Prof | Rare | 156 | 20 | 12.8% |
| Floor Walker | Uncommon | 232 | 28 | 12.1% |
| **Martyr** | Rare | 167 | 20 | 12.0% |
| **Fence** | Rare | 146 | 16 | 11.0% |
| Nervous Intern | Common | 275 | 28 | 10.2% |
| Handicapper | Starter | 346 | 28 | 8.1% |
| Silver Lining | Starter | 350 | 18 | 5.1% |
| **Collector** | Epic | 80 | 4 | 5.0% |
| **Understudy** | Epic | 85 | 3 | 3.5% |
| **Streaker** | Uncommon | 234 | 7 | 3.0% |
| **Anchor** | Rare | 140 | 4 | 2.9% |
| **Apprentice** | Rare | 144 | 4 | 2.8% |
| Shark | Rare | 154 | 4 | 2.6% |
| **Insomniac** | Uncommon | 233 | 6 | 2.6% |
| Hype-Train Holly | Uncommon | 246 | 5 | 2.0% |
| Regular | Uncommon | 240 | 4 | 1.7% |
| **Palindrome** | Epic | 71 | 1 | 1.4% |
| **Bodyguard** | Uncommon | 227 | 1 | 0.4% |
| **Scapegoat** | Uncommon | 231 | 1 | 0.4% |
| Mathlete | Rare | 143 | 0 | 0.0% |
| Big Spender | Uncommon | 275 | 0 | 0.0% |
| Whale | Legendary | 54 | 0 | 0.0% |
| Old Pro | Epic | 89 | 0 | 0.0% |
| **Alchemist** | Epic | 84 | 0 | 0.0% |
| **Cannibal** | Legendary | 37 | 0 | 0.0% |
| **Loner** | Epic | 83 | 0 | 0.0% |
| **Ringleader** | Legendary | 35 | 0 | 0.0% |

### The smart player's rail at the end of runs that got 4+ crew deep — most common crew
Momentum 57.6% · Union Rep 41.4% · Lucky Charm 33.3% · Wingman 33.3% · Even Keel 29.3% · Arsonist 23.2% · Loan Shark 23.2% · Contrarian 21.2% · Hype Man 18.2% · Roadie 18.2% · Middle Child 18.2% · Mimic 17.2% · Lookout 17.2% · Ace McGee 16.2%

### Side facts
| Player | Loan Shark default rate | Martyr saves / run | Graduations / run | Cannibal meals / run | Max fires in one roll | Max runs of one ability in a roll | Round spend ÷ (rounds + hires) |
|---|---|---|---|---|---|---|---|
| classic-greedy | 0.0% | 0.00 | 0.00 | 0.00 | 5 | 2 | 25.9% |
| full-greedy | 0.3% | 0.05 | 0.00 | 0.00 | 5 | 3 | 28.5% |
| econ-mixed | 0.0% | 0.00 | 0.00 | 0.00 | 4 | 1 | 0.0% |
| econ-cash | 0.0% | 0.00 | 0.00 | 0.00 | 3 | 1 | 0.0% |
| classic-cash | 0.0% | 0.00 | 0.00 | 0.00 | 4 | 1 | 74.5% |
| classic-hype | 0.0% | 0.00 | 0.00 | 0.00 | 3 | 1 | 96.0% |
| chaos | 9.9% | 0.01 | 0.00 | 0.00 | 4 | 2 | 0.0% |
| feedback | 0.0% | 0.01 | 0.00 | 0.00 | 5 | 2 | 45.2% |
| bank | 0.0% | 0.00 | 0.00 | 0.00 | 4 | 1 | 34.8% |
| burn | 0.0% | 0.02 | 0.00 | 0.00 | 5 | 1 | 43.4% |
| lonewolf | 0.0% | 0.00 | 0.00 | 0.00 | 2 | 1 | 89.3% |
| graduate | 0.0% | 0.02 | 0.17 | 0.00 | 4 | 1 | 41.7% |
| glutton | 0.0% | 0.04 | 0.00 | 0.00 | 5 | 1 | 65.1% |
| circus | 0.0% | 0.03 | 0.00 | 0.00 | 5 | 2 | 52.4% |
| longshift | 0.0% | 0.02 | 0.00 | 0.00 | 4 | 1 | 46.5% |
| mirrorhall | 0.0% | 0.02 | 0.00 | 0.00 | 5 | 3 | 45.1% |
| fullhouse | 0.0% | 0.02 | 0.00 | 0.00 | 5 | 1 | 45.3% |
| palindrome | 8.1% | 0.00 | 0.00 | 0.00 | 4 | 1 | 27.4% |
| loanshark | 1.2% | 0.00 | 0.00 | 0.00 | 4 | 1 | 6.8% |
| martyr | 0.0% | 0.54 | 0.00 | 0.00 | 4 | 1 | 46.4% |

_57 s_
