# FB-043 crew synergy sim — mode headline, tuning proposed, N = 1500 (smart players 300), seed 43
Tuning: {"wingman":{"cashMult":0.4},"hypeMan":{"hype":0.35},"alchemist":{"winsOnly":true,"multPerMaxBet":0.5},"anchor":{"mode":"each","perFire":0.5},"scapegoat":{"hazardPayMult":0.1}}
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## Headline — whole runs, all players (tuning: proposed; Buy Another Round 1× max bet ×2/round, ≤3/pub)
| Player | Runs | Finish | Δ vs baseline | Reach F4 | Reach F7 | Reach F9 | Depth (mean ± sd, markers) | p95 best roll ÷ target | max best roll | p95 peak Hype | max ×Mult | Rounds / pub | Main losses |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classic-greedy | 300 | 14.3% | — | 37.3% | 24.3% | 19.7% | 10.1 ± 10.0 | 0.56 | 0.80 | 5.38 | 1.00 | 0.45 | shooters@F1 37.0%, pip@The Executive 8.3%, shooters@Sarge 7.7% |
| full-greedy | 300 | 16.7% | +2.3 | 37.3% | 24.0% | 19.0% | 10.2 ± 9.9 | 0.88 | 1.38 | 5.45 | 4.00 | 0.45 | shooters@F1 36.3%, shooters@F2 9.3%, pip@The Executive 7.3% |
| econ-mixed | 1500 | 17.2% | +2.9 | 39.6% | 26.5% | 21.2% | 10.4 ± 10.4 | 0.42 | 0.57 | 3.85 | 1.00 | 0.00 | shooters@F1 41.7%, pip@The Executive 7.4%, shooters@F2 6.7% |
| econ-cash | 1500 | 13.2% | -1.1 | 41.5% | 23.3% | 17.9% | 10.1 ± 10.1 | 0.23 | 0.30 | 1.60 | 1.00 | 0.00 | shooters@F1 45.9%, pip@The Executive 7.7%, shooters@F2 4.5% |
| classic-cash | 300 | 14.0% | -0.3 | 47.3% | 24.7% | 18.0% | 11.4 ± 9.6 | 0.33 | 0.41 | 2.65 | 1.00 | 0.70 | shooters@F1 28.7%, pip@The Executive 8.3%, shooters@F2 7.3% |
| classic-hype | 300 | 0.3% | -14.0 | 3.0% | 0.7% | 0.3% | 3.0 ± 2.9 | 0.52 | 0.93 | 5.75 | 1.00 | 0.57 | shooters@F1 56.0%, shooters@F2 16.0%, shooters@The Foreman 7.3% |
| chaos | 1500 | 0.2% | -14.1 | 5.9% | 0.7% | 0.3% | 3.7 ± 3.5 | 0.42 | 0.86 | 4.08 | 2.17 | 0.00 | shooters@F1 52.7%, shooters@F2 12.3%, shooters@Sarge 7.5% |
| feedback | 1500 | 7.3% | -7.0 | 18.0% | 11.5% | 9.2% | 6.2 ± 8.1 | 0.52 | 0.83 | 4.65 | 1.63 | 0.45 | shooters@F1 54.9%, shooters@F2 7.0%, shooters@Mme. Le Prix 6.5% |
| bank | 1500 | 2.9% | -11.5 | 15.1% | 6.5% | 4.2% | 5.0 ± 6.5 | 0.53 | 1.16 | 5.64 | 1.50 | 0.36 | shooters@F1 55.3%, shooters@F2 7.5%, broke@F1 5.7% |
| burn | 1500 | 8.6% | -5.7 | 29.7% | 16.1% | 11.1% | 7.9 ± 8.9 | 0.83 | 2.07 | 4.75 | 3.98 | 0.43 | shooters@F1 48.9%, pip@The Executive 5.9%, shooters@F2 5.6% |
| lonewolf | 1500 | 2.1% | -12.3 | 30.8% | 9.0% | 3.7% | 7.8 ± 7.3 | 0.30 | 0.59 | 2.95 | 3.38 | 0.17 | shooters@F1 36.5%, shooters@F2 10.2%, shooters@Mme. Le Prix 8.7% |
| graduate | 1500 | 10.1% | -4.3 | 45.5% | 21.5% | 14.1% | 10.4 ± 9.3 | 0.41 | 0.95 | 3.40 | 1.63 | 0.45 | shooters@F1 36.4%, pip@The Executive 10.1%, shooters@Mme. Le Prix 5.5% |
| glutton | 1500 | 18.5% | +4.2 | 50.1% | 31.6% | 24.9% | 12.3 ± 10.5 | 0.36 | 0.61 | 3.40 | 1.63 | 0.18 | shooters@F1 33.3%, pip@The Executive 9.3%, shooters@F2 6.3% |
| circus | 1500 | 18.5% | +4.2 | 48.2% | 31.3% | 23.8% | 12.0 ± 10.5 | 0.36 | 0.59 | 3.25 | 2.55 | 0.35 | shooters@F1 36.2%, pip@The Executive 8.5%, shooters@F2 4.6% |
| longshift | 1500 | 9.1% | -5.2 | 32.8% | 18.7% | 13.8% | 8.8 ± 9.3 | 0.40 | 0.67 | 3.95 | 1.50 | 0.73 | shooters@F1 42.9%, shooters@F2 7.4%, shooters@Sarge 6.9% |
| mirrorhall | 1500 | 14.7% | +0.4 | 48.4% | 27.9% | 19.8% | 11.5 ± 10.1 | 0.43 | 0.90 | 3.45 | 1.50 | 0.50 | shooters@F1 36.2%, pip@The Executive 8.9%, shooters@F2 5.3% |
| fullhouse | 1500 | 13.3% | -1.1 | 45.7% | 24.7% | 18.1% | 10.8 ± 9.9 | 0.38 | 0.80 | 3.05 | 1.00 | 0.46 | shooters@F1 37.7%, pip@The Executive 9.3%, shooters@F2 5.5% |
| palindrome | 1500 | 0.7% | -13.7 | 11.1% | 2.8% | 1.0% | 4.0 ± 4.8 | 0.39 | 0.83 | 3.10 | 2.37 | 0.50 | shooters@F1 59.3%, shooters@F2 10.6%, shooters@Sarge 4.4% |
| loanshark | 1500 | 8.9% | -5.5 | 18.1% | 12.3% | 10.3% | 5.9 ± 8.3 | 0.64 | 1.04 | 4.75 | 1.50 | 0.27 | shooters@F1 55.7%, broke@F1 6.5%, shooters@F2 6.5% |
| martyr | 1500 | 17.1% | +2.7 | 45.6% | 28.7% | 22.3% | 11.4 ± 10.4 | 0.38 | 0.72 | 3.40 | 1.50 | 0.55 | shooters@F1 36.9%, pip@The Executive 8.3%, shooters@F2 5.3% |

### Combos — share of runs where the signature fired (median floor of the first fire)
| Player | feedback | bank | burn | fallguy | longshift | graduate | mirrorhall | lonewolf | glutton | circus | fullhouse |
|---|---|---|---|---|---|---|---|---|---|---|---|
| classic-greedy | · | · | · | · | · | · | · | · | · | · | · |
| full-greedy | 0.7% (F7) | 2.0% (F8) | 2.7% (F9) | · | · | 0.7% (F9) | 0.3% (F5) | · | · | · | 4.7% (F9) |
| econ-mixed | · | · | · | · | · | · | · | · | · | · | · |
| econ-cash | · | · | · | · | · | · | · | · | · | · | · |
| classic-cash | · | · | · | · | · | · | · | · | · | · | · |
| classic-hype | · | · | · | · | · | · | · | · | · | · | · |
| chaos | · | · | 0.1% (F9) | 0.6% (F3) | · | 0.1% (F8) | · | · | · | · | · |
| feedback | 0.7% (F9) | · | · | · | · | · | · | · | · | · | · |
| bank | · | 1.3% (F6) | · | · | · | · | · | · | · | · | · |
| burn | · | · | 9.1% (F5) | · | · | · | · | · | · | · | · |
| lonewolf | · | · | · | · | · | · | · | 0.7% (F8) | · | · | · |
| graduate | · | · | · | · | · | 14.1% (F5) | · | · | · | · | · |
| glutton | · | · | · | · | · | · | · | · | · | · | · |
| circus | · | · | · | · | · | · | · | · | · | · | · |
| longshift | · | · | · | · | 2.1% (F8) | · | · | · | · | · | · |
| mirrorhall | · | · | · | · | · | · | 0.7% (F9) | · | · | · | · |
| fullhouse | · | · | · | · | · | · | · | · | · | · | 6.5% (F8) |
| palindrome | · | · | 0.1% (F7) | · | · | · | · | · | · | · | · |
| loanshark | · | · | · | · | · | · | · | · | · | · | · |
| martyr | · | · | · | · | · | · | · | · | · | · | · |

### Where the big rolls happen — p95 of the best single roll ÷ that marker's target, by stage
| Player | Floors 1–3 | Floors 4–6 | Floors 7–9 |
|---|---|---|---|
| classic-greedy | 0.42 | 0.49 | 0.52 |
| full-greedy | 0.45 | 0.64 | 0.72 |
| econ-mixed | 0.28 | 0.41 | 0.37 |
| econ-cash | 0.22 | 0.22 | 0.20 |
| classic-cash | 0.30 | 0.29 | 0.25 |
| classic-hype | 0.52 | 0.00 | 0.00 |
| chaos | 0.40 | 0.15 | 0.00 |
| feedback | 0.44 | 0.45 | 0.43 |
| bank | 0.45 | 0.47 | 0.36 |
| burn | 0.39 | 0.68 | 0.59 |
| lonewolf | 0.28 | 0.21 | 0.18 |
| graduate | 0.33 | 0.35 | 0.31 |
| glutton | 0.32 | 0.31 | 0.29 |
| circus | 0.31 | 0.32 | 0.30 |
| longshift | 0.34 | 0.34 | 0.32 |
| mirrorhall | 0.34 | 0.36 | 0.35 |
| fullhouse | 0.30 | 0.35 | 0.29 |
| palindrome | 0.36 | 0.33 | 0.00 |
| loanshark | 0.52 | 0.59 | 0.46 |
| martyr | 0.32 | 0.33 | 0.33 |

### The smart player's pick rate — hired ÷ offered (all 52; ≥ 30 offers)
| Crew | Rarity | Offered | Hired | Pick rate |
|---|---|---|---|---|
| Momentum | Starter | 230 | 139 | 60.4% |
| Even Keel | Starter | 278 | 139 | 50.0% |
| Ace McGee | Starter | 285 | 137 | 48.1% |
| Lucky Charm | Rare | 108 | 47 | 43.5% |
| Contrarian | Starter | 278 | 117 | 42.1% |
| Close Call | Starter | 295 | 111 | 37.6% |
| Lookout | Starter | 308 | 100 | 32.5% |
| **Hype Man** | Starter | 262 | 83 | 31.7% |
| Echo | Starter | 321 | 99 | 30.8% |
| **Anchor** | Rare | 127 | 38 | 29.9% |
| Bookkeeper | Starter | 304 | 87 | 28.6% |
| Pressure Cooker | Starter | 303 | 85 | 28.1% |
| **Wingman** | Starter | 264 | 69 | 26.1% |
| Grinder | Starter | 307 | 71 | 23.1% |
| **Loan Shark** | Uncommon | 211 | 47 | 22.3% |
| **Union Rep** | Starter | 329 | 72 | 21.9% |
| Mirror | Starter | 336 | 70 | 20.8% |
| Odd Couple | Starter | 334 | 65 | 19.5% |
| Drunk Uncle | Rare | 131 | 24 | 18.3% |
| **Roadie** | Rare | 137 | 22 | 16.1% |
| **Fence** | Rare | 114 | 17 | 14.9% |
| Doorman | Starter | 342 | 48 | 14.0% |
| **Martyr** | Rare | 135 | 17 | 12.6% |
| Lefty McGuffin | Epic | 76 | 8 | 10.5% |
| Handicapper | Starter | 337 | 30 | 8.9% |
| Physics Prof | Rare | 145 | 12 | 8.3% |
| **Arsonist** | Rare | 128 | 10 | 7.8% |
| Nervous Intern | Common | 234 | 18 | 7.7% |
| Mimic | Epic | 67 | 4 | 6.0% |
| Floor Walker | Uncommon | 234 | 12 | 5.1% |
| Silver Lining | Starter | 336 | 16 | 4.8% |
| **Middle Child** | Rare | 113 | 5 | 4.4% |
| **Palindrome** | Epic | 53 | 2 | 3.8% |
| **Understudy** | Epic | 57 | 2 | 3.5% |
| **Apprentice** | Rare | 129 | 4 | 3.1% |
| Whale | Legendary | 37 | 1 | 2.7% |
| **Streaker** | Uncommon | 200 | 5 | 2.5% |
| Shark | Rare | 127 | 3 | 2.4% |
| **Insomniac** | Uncommon | 212 | 4 | 1.9% |
| **Loner** | Epic | 54 | 1 | 1.9% |
| Regular | Uncommon | 261 | 4 | 1.5% |
| Hype-Train Holly | Uncommon | 245 | 3 | 1.2% |
| **Bodyguard** | Uncommon | 200 | 1 | 0.5% |
| Mathlete | Rare | 144 | 0 | 0.0% |
| Big Spender | Uncommon | 248 | 0 | 0.0% |
| Old Pro | Epic | 70 | 0 | 0.0% |
| **Alchemist** | Epic | 71 | 0 | 0.0% |
| **Collector** | Epic | 63 | 0 | 0.0% |
| **Cannibal** | Legendary | 30 | 0 | 0.0% |
| **Ringleader** | Legendary | 36 | 0 | 0.0% |
| **Scapegoat** | Uncommon | 214 | 0 | 0.0% |

### The smart player's rail at the end of runs that got 4+ crew deep — most common crew
Momentum 57.1% · Wingman 51.2% · Union Rep 46.4% · Hype Man 41.7% · Loan Shark 23.8% · Ace McGee 22.6% · Lucky Charm 21.4% · Anchor 21.4% · Even Keel 20.2% · Close Call 17.9% · Roadie 17.9% · Lookout 14.3% · Echo 13.1% · Contrarian 13.1%

### Side facts
| Player | Loan Shark default rate | Martyr saves / run | Graduations / run | Cannibal meals / run | Max fires in one roll | Max runs of one ability in a roll | Round spend ÷ (rounds + hires) |
|---|---|---|---|---|---|---|---|
| classic-greedy | 0.0% | 0.00 | 0.00 | 0.00 | 5 | 2 | 25.9% |
| full-greedy | 1.1% | 0.05 | 0.01 | 0.00 | 5 | 3 | 28.6% |
| econ-mixed | 0.0% | 0.00 | 0.00 | 0.00 | 4 | 1 | 0.0% |
| econ-cash | 0.0% | 0.00 | 0.00 | 0.00 | 3 | 1 | 0.0% |
| classic-cash | 0.0% | 0.00 | 0.00 | 0.00 | 4 | 1 | 74.5% |
| classic-hype | 0.0% | 0.00 | 0.00 | 0.00 | 3 | 1 | 96.0% |
| chaos | 7.0% | 0.01 | 0.00 | 0.00 | 5 | 2 | 0.0% |
| feedback | 0.0% | 0.01 | 0.00 | 0.00 | 5 | 2 | 49.6% |
| bank | 0.0% | 0.00 | 0.00 | 0.00 | 4 | 1 | 34.8% |
| burn | 0.0% | 0.02 | 0.00 | 0.00 | 5 | 1 | 43.4% |
| lonewolf | 0.0% | 0.00 | 0.00 | 0.00 | 2 | 1 | 89.3% |
| graduate | 0.0% | 0.02 | 0.17 | 0.00 | 4 | 1 | 41.7% |
| glutton | 0.0% | 0.04 | 0.00 | 0.00 | 5 | 1 | 65.1% |
| circus | 0.0% | 0.03 | 0.00 | 0.00 | 5 | 2 | 52.4% |
| longshift | 0.0% | 0.02 | 0.00 | 0.00 | 4 | 1 | 46.5% |
| mirrorhall | 0.0% | 0.02 | 0.00 | 0.00 | 5 | 3 | 45.1% |
| fullhouse | 0.0% | 0.02 | 0.00 | 0.00 | 5 | 1 | 46.0% |
| palindrome | 8.2% | 0.00 | 0.00 | 0.00 | 4 | 1 | 35.6% |
| loanshark | 1.2% | 0.00 | 0.00 | 0.00 | 4 | 1 | 6.8% |
| martyr | 0.0% | 0.54 | 0.00 | 0.00 | 4 | 1 | 46.4% |

_53 s_
