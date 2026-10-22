# FB-043 crew synergy sim — mode headline, tuning shipped, N = 1500 (smart players 300), seed 43
Tuning (on top of the shipped numbers): {} · pub: {"synergyCard":true,"dismissal":true} · rounds: {"base":0.5,"growth":2,"maxPerPub":3,"atOpening":false}
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## Headline — whole runs, all players (tuning: shipped; Buy Another Round 0.5× max bet ×2/round, ≤3/pub)
| Player | Runs | Finish | Δ vs baseline | Reach F4 | Reach F7 | Reach F9 | Depth (mean ± sd, markers) | p95 best roll ÷ target | max best roll | p95 peak Hype | max ×Mult | Rounds / pub | Main losses |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classic-greedy | 300 | 16.7% | — | 36.3% | 27.0% | 21.3% | 10.1 ± 10.4 | 0.65 | 0.94 | 6.10 | 1.00 | 0.68 | shooters@F1 43.0%, shooters@F2 7.3%, pip@The Executive 6.7% |
| full-greedy | 300 | 25.3% | +8.7 | 39.0% | 32.7% | 27.7% | 11.5 ± 11.0 | 0.93 | 10.76 | 6.05 | 6.09 | 0.76 | shooters@F1 39.0%, shooters@Mme. Le Prix 7.3%, shooters@Sarge 4.0% |
| econ-mixed | 1500 | 17.2% | +0.5 | 39.6% | 26.5% | 21.2% | 10.4 ± 10.4 | 0.42 | 0.57 | 3.85 | 1.00 | 0.00 | shooters@F1 41.7%, pip@The Executive 7.4%, shooters@F2 6.7% |
| econ-cash | 1500 | 13.2% | -3.5 | 41.5% | 23.3% | 17.9% | 10.1 ± 10.1 | 0.23 | 0.30 | 1.60 | 1.00 | 0.00 | shooters@F1 45.9%, pip@The Executive 7.7%, shooters@F2 4.5% |
| classic-cash | 300 | 12.7% | -4.0 | 43.0% | 25.3% | 15.7% | 10.5 ± 10.0 | 0.32 | 0.42 | 2.50 | 1.00 | 1.33 | shooters@F1 40.3%, shooters@The Emissary 7.7%, shooters@F2 7.3% |
| classic-hype | 300 | 0.3% | -16.3 | 3.0% | 0.7% | 0.3% | 3.2 ± 3.2 | 0.55 | 1.11 | 5.85 | 1.00 | 0.80 | shooters@F1 55.0%, shooters@F2 9.3%, shooters@Sarge 8.3% |
| chaos | 1500 | 0.0% | -16.7 | 3.9% | 0.5% | 0.1% | 3.3 ± 2.9 | 0.42 | 0.95 | 4.10 | 2.23 | 0.00 | shooters@F1 54.4%, shooters@F2 13.9%, shooters@The Foreman 5.9% |
| feedback | 1500 | 7.9% | -8.7 | 17.5% | 12.9% | 10.1% | 6.3 ± 8.3 | 0.53 | 1.04 | 4.70 | 1.50 | 0.41 | shooters@F1 54.5%, shooters@Mme. Le Prix 7.2%, shooters@F2 7.1% |
| bank | 1500 | 1.9% | -14.7 | 12.5% | 5.8% | 3.2% | 4.6 ± 6.0 | 0.53 | 0.82 | 5.28 | 1.50 | 0.42 | shooters@F1 54.9%, shooters@F2 8.3%, broke@F1 6.8% |
| burn | 1500 | 4.7% | -11.9 | 23.4% | 9.6% | 6.4% | 6.4 ± 7.6 | 1.03 | 4.09 | 5.05 | 5.40 | 0.52 | shooters@F1 50.7%, shooters@F2 6.5%, pip@The Executive 4.9% |
| lonewolf | 1500 | 16.6% | -0.1 | 46.4% | 27.9% | 21.7% | 11.4 ± 10.3 | 0.42 | 0.79 | 3.70 | 6.08 | 0.64 | shooters@F1 35.5%, pip@The Executive 8.7%, shooters@F2 6.0% |
| graduate | 1500 | 5.3% | -11.3 | 38.3% | 12.9% | 7.8% | 8.7 ± 8.0 | 0.40 | 0.83 | 3.55 | 1.00 | 0.63 | shooters@F1 37.3%, pip@The Executive 9.4%, shooters@Mme. Le Prix 8.3% |
| glutton | 1500 | 14.8% | -1.9 | 44.2% | 27.9% | 20.7% | 11.1 ± 10.3 | 0.38 | 0.62 | 3.60 | 1.50 | 0.31 | shooters@F1 37.5%, pip@The Executive 7.2%, shooters@F2 5.4% |
| circus | 1500 | 11.3% | -5.3 | 42.7% | 23.5% | 16.8% | 10.4 ± 9.8 | 0.37 | 0.74 | 3.50 | 2.49 | 0.49 | shooters@F1 38.0%, pip@The Executive 7.0%, shooters@F2 6.4% |
| longshift | 1500 | 8.0% | -8.7 | 27.7% | 16.9% | 11.9% | 8.2 ± 8.9 | 0.39 | 0.68 | 4.15 | 1.10 | 0.84 | shooters@F1 40.7%, shooters@F2 11.8%, shooters@Sarge 9.7% |
| mirrorhall | 1500 | 8.3% | -8.4 | 41.7% | 19.5% | 12.8% | 10.0 ± 9.1 | 0.43 | 1.08 | 3.65 | 1.00 | 0.84 | shooters@F1 34.9%, pip@The Executive 9.3%, shooters@F2 8.1% |
| fullhouse | 1500 | 12.1% | -4.6 | 40.5% | 22.7% | 15.7% | 10.0 ± 9.6 | 0.40 | 0.79 | 3.10 | 1.00 | 0.52 | shooters@F1 39.1%, pip@The Executive 6.9%, shooters@F2 6.5% |
| palindrome | 1500 | 0.7% | -15.9 | 8.7% | 2.3% | 1.1% | 3.9 ± 4.4 | 0.40 | 0.94 | 3.20 | 2.38 | 0.60 | shooters@F1 54.3%, shooters@F2 12.4%, shooters@The Foreman 5.7% |
| loanshark | 1500 | 11.8% | -4.9 | 24.1% | 17.5% | 13.6% | 7.3 ± 9.3 | 0.71 | 1.27 | 4.92 | 1.63 | 0.19 | shooters@F1 50.9%, shooters@F2 7.1%, broke@F1 5.6% |
| martyr | 1500 | 13.7% | -3.0 | 43.9% | 24.9% | 17.5% | 10.8 ± 9.9 | 0.40 | 0.62 | 3.65 | 1.50 | 1.09 | shooters@F1 37.5%, pip@The Executive 6.7%, shooters@F2 6.3% |
| getaway | 1500 | 7.5% | -9.2 | 25.3% | 15.4% | 9.9% | 7.5 ± 8.7 | 0.52 | 1.69 | 4.17 | 3.85 | 1.21 | shooters@F1 46.3%, shooters@F2 8.2%, shooters@Sarge 5.7% |
| bail | 1500 | 17.6% | +0.9 | 45.6% | 28.9% | 23.3% | 11.5 ± 10.5 | 0.39 | 0.65 | 3.63 | 1.63 | 0.00 | shooters@F1 37.1%, pip@The Executive 7.8%, shooters@F2 5.5% |
| fixer | 1500 | 10.8% | -5.9 | 40.5% | 21.0% | 15.2% | 10.0 ± 9.4 | 0.44 | 0.83 | 4.15 | 1.50 | 0.46 | shooters@F1 37.7%, pip@The Executive 8.2%, shooters@Mme. Le Prix 6.4% |
| ringsaves | 1500 | 14.1% | -2.5 | 44.1% | 27.3% | 20.0% | 11.0 ± 10.2 | 0.41 | 0.66 | 3.85 | 1.63 | 0.98 | shooters@F1 38.1%, pip@The Executive 8.8%, shooters@The Emissary 5.7% |
| devour | 1500 | 15.9% | -0.7 | 44.3% | 27.7% | 21.1% | 11.1 ± 10.3 | 0.39 | 0.68 | 3.70 | 1.50 | 0.62 | shooters@F1 37.3%, pip@The Executive 8.0%, shooters@F2 6.3% |
| escape | 1500 | 9.2% | -7.5 | 27.3% | 17.4% | 11.8% | 7.9 ± 9.1 | 0.46 | 0.72 | 4.20 | 1.50 | 1.14 | shooters@F1 45.3%, shooters@F2 8.8%, pip@The Executive 5.1% |

### Combos — share of runs where the signature fired (median floor of the first fire)
| Player | feedback | bank | burn | fallguy | longshift | graduate | mirrorhall | lonewolf | glutton | circus | fullhouse | getaway | bail | fixed | ringsave | devour |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classic-greedy | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| full-greedy | 6.7% (F7) | 1.3% (F7) | 2.7% (F8) | · | 1.0% (F2) | 0.3% (F8) | 0.3% (F9) | · | · | · | 7.3% (F8) | · | · | · | · | · |
| econ-mixed | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| econ-cash | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| classic-cash | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| classic-hype | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| chaos | · | 0.1% (F3) | 0.3% (F4) | 0.2% (F3) | 0.5% (F2) | · | · | · | · | · | · | · | · | · | · | · |
| feedback | 1.7% (F8) | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| bank | · | 2.1% (F6) | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| burn | · | · | 13.0% (F5) | · | · | · | · | · | · | · | · | · | · | · | · | · |
| lonewolf | · | · | · | · | · | · | · | 2.6% (F8) | · | · | · | · | · | · | · | · |
| graduate | · | · | · | · | · | 22.2% (F4) | · | · | · | · | · | · | · | · | · | · |
| glutton | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| circus | · | · | · | · | · | · | · | · | · | 0.1% (F8) | · | · | · | · | · | · |
| longshift | · | · | · | · | 37.7% (F2) | · | · | · | · | · | · | · | · | · | · | · |
| mirrorhall | · | · | · | · | · | · | 1.7% (F8) | · | · | · | · | · | · | · | · | · |
| fullhouse | · | · | · | · | · | · | · | · | · | · | 11.6% (F8) | · | · | · | · | · |
| palindrome | · | · | 0.1% (F5) | · | · | · | · | · | · | · | · | · | · | · | · | · |
| loanshark | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| martyr | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| getaway | · | · | 3.9% (F8) | · | · | · | · | · | · | · | · | · | · | · | · | · |
| bail | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| fixer | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| ringsaves | · | · | · | · | · | · | · | · | · | · | · | · | · | · | 0.1% (F8) | · |
| devour | · | · | · | · | · | · | · | · | 0.1% (F9) | · | · | · | · | · | · | · |
| escape | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |

### Where the big rolls happen — p95 of the best single roll ÷ that marker's target, by stage
| Player | Floors 1–3 | Floors 4–6 | Floors 7–9 |
|---|---|---|---|
| classic-greedy | 0.42 | 0.60 | 0.56 |
| full-greedy | 0.53 | 0.71 | 0.88 |
| econ-mixed | 0.28 | 0.41 | 0.37 |
| econ-cash | 0.22 | 0.22 | 0.20 |
| classic-cash | 0.30 | 0.27 | 0.26 |
| classic-hype | 0.53 | 0.00 | 0.00 |
| chaos | 0.41 | 0.00 | 0.00 |
| feedback | 0.46 | 0.49 | 0.45 |
| bank | 0.44 | 0.44 | 0.34 |
| burn | 0.41 | 0.89 | 0.76 |
| lonewolf | 0.35 | 0.34 | 0.34 |
| graduate | 0.35 | 0.33 | 0.28 |
| glutton | 0.34 | 0.32 | 0.31 |
| circus | 0.34 | 0.32 | 0.30 |
| longshift | 0.35 | 0.32 | 0.32 |
| mirrorhall | 0.36 | 0.37 | 0.34 |
| fullhouse | 0.31 | 0.37 | 0.32 |
| palindrome | 0.39 | 0.31 | 0.00 |
| loanshark | 0.63 | 0.64 | 0.52 |
| martyr | 0.35 | 0.35 | 0.34 |
| getaway | 0.36 | 0.42 | 0.44 |
| bail | 0.35 | 0.33 | 0.30 |
| fixer | 0.36 | 0.40 | 0.35 |
| ringsaves | 0.34 | 0.38 | 0.35 |
| devour | 0.35 | 0.33 | 0.32 |
| escape | 0.36 | 0.42 | 0.39 |

### The smart player's pick rate — hired ÷ offered (all 52; ≥ 30 offers)
| Crew | Rarity | Offered | Hired | Pick rate |
|---|---|---|---|---|
| **Hype Man** | Starter | 423 | 204 | 48.2% |
| Even Keel | Starter | 364 | 156 | 42.9% |
| Momentum | Starter | 298 | 122 | 40.9% |
| Ace McGee | Starter | 342 | 136 | 39.8% |
| Contrarian | Starter | 354 | 136 | 38.4% |
| **Wingman** | Starter | 360 | 125 | 34.7% |
| Grinder | Starter | 372 | 112 | 30.1% |
| Lucky Charm | Rare | 189 | 52 | 27.5% |
| **Anchor** | Rare | 221 | 58 | 26.2% |
| Close Call | Starter | 406 | 105 | 25.9% |
| **Loan Shark** | Uncommon | 348 | 89 | 25.6% |
| **Union Rep** | Starter | 439 | 101 | 23.0% |
| **Roadie** | Rare | 202 | 46 | 22.8% |
| Lookout | Starter | 355 | 80 | 22.5% |
| Bookkeeper | Starter | 396 | 88 | 22.2% |
| Drunk Uncle | Rare | 213 | 36 | 16.9% |
| Echo | Starter | 384 | 64 | 16.7% |
| Odd Couple | Starter | 402 | 67 | 16.7% |
| Pressure Cooker | Starter | 472 | 76 | 16.1% |
| Doorman | Starter | 412 | 58 | 14.1% |
| Mirror | Starter | 387 | 53 | 13.7% |
| **Martyr** | Rare | 103 | 14 | 13.6% |
| Lefty McGuffin | Epic | 63 | 7 | 11.1% |
| Nervous Intern | Common | 335 | 35 | 10.4% |
| **Fence** | Rare | 233 | 23 | 9.9% |
| **Arsonist** | Rare | 220 | 21 | 9.5% |
| Floor Walker | Uncommon | 200 | 16 | 8.0% |
| Handicapper | Starter | 410 | 32 | 7.8% |
| Physics Prof | Rare | 94 | 7 | 7.4% |
| Whale | Legendary | 43 | 2 | 4.7% |
| Mimic | Epic | 145 | 6 | 4.1% |
| Shark | Rare | 198 | 8 | 4.0% |
| **Collector** | Epic | 99 | 4 | 4.0% |
| Silver Lining | Starter | 421 | 16 | 3.8% |
| **Insomniac** | Uncommon | 196 | 7 | 3.6% |
| **Streaker** | Uncommon | 398 | 13 | 3.3% |
| **Palindrome** | Epic | 65 | 2 | 3.1% |
| Regular | Uncommon | 344 | 8 | 2.3% |
| **Middle Child** | Rare | 234 | 5 | 2.1% |
| **Understudy** | Epic | 151 | 3 | 2.0% |
| **Apprentice** | Rare | 238 | 4 | 1.7% |
| Hype-Train Holly | Uncommon | 322 | 4 | 1.2% |
| Mathlete | Rare | 192 | 0 | 0.0% |
| Big Spender | Uncommon | 349 | 0 | 0.0% |
| Old Pro | Epic | 50 | 0 | 0.0% |
| **Bodyguard** | Uncommon | 154 | 0 | 0.0% |
| **Alchemist** | Epic | 121 | 0 | 0.0% |
| **Cannibal** | Legendary | 52 | 0 | 0.0% |
| **Loner** | Epic | 55 | 0 | 0.0% |
| **Ringleader** | Legendary | 73 | 0 | 0.0% |
| **Scapegoat** | Uncommon | 171 | 0 | 0.0% |

### The smart player's rail at the end of runs that got 4+ crew deep — most common crew
Hype Man 68.3% · Wingman 60.6% · Union Rep 60.6% · Loan Shark 39.4% · Momentum 32.7% · Roadie 26.0% · Anchor 21.2% · Lucky Charm 17.3% · Contrarian 15.4% · Lookout 11.5% · Streaker 11.5% · Grinder 10.6% · Arsonist 10.6% · Fence 9.6%

### Side facts
| Player | Loan Shark default rate | Martyr saves / run | Graduations / run | Cannibal meals / run | Max fires in one roll | Max runs of one ability in a roll | Round spend ÷ (rounds + hires) |
|---|---|---|---|---|---|---|---|
| classic-greedy | 0.0% | 0.00 | 0.00 | 0.00 | 5 | 2 | 25.3% |
| full-greedy | 0.1% | 0.04 | 0.00 | 0.00 | 5 | 3 | 27.9% |
| econ-mixed | 0.0% | 0.00 | 0.00 | 0.00 | 4 | 1 | 0.0% |
| econ-cash | 0.0% | 0.00 | 0.00 | 0.00 | 3 | 1 | 0.0% |
| classic-cash | 0.0% | 0.00 | 0.00 | 0.00 | 4 | 1 | 86.5% |
| classic-hype | 0.0% | 0.00 | 0.00 | 0.00 | 3 | 1 | 36.0% |
| chaos | 14.9% | 0.01 | 0.00 | 0.00 | 4 | 2 | 0.0% |
| feedback | 0.0% | 0.03 | 0.00 | 0.00 | 5 | 2 | 51.4% |
| bank | 0.0% | 0.01 | 0.00 | 0.00 | 5 | 1 | 37.2% |
| burn | 0.0% | 0.03 | 0.00 | 0.00 | 5 | 1 | 27.7% |
| lonewolf | 0.0% | 0.11 | 0.00 | 0.00 | 5 | 1 | 69.9% |
| graduate | 0.0% | 0.04 | 0.35 | 0.00 | 5 | 1 | 36.7% |
| glutton | 0.0% | 0.12 | 0.00 | 0.00 | 5 | 1 | 71.3% |
| circus | 0.0% | 0.07 | 0.00 | 0.00 | 5 | 2 | 51.4% |
| longshift | 0.0% | 0.01 | 0.00 | 0.00 | 4 | 1 | 49.5% |
| mirrorhall | 0.0% | 0.06 | 0.00 | 0.00 | 5 | 3 | 45.9% |
| fullhouse | 0.0% | 0.01 | 0.00 | 0.00 | 5 | 1 | 44.8% |
| palindrome | 7.3% | 0.00 | 0.00 | 0.00 | 4 | 1 | 32.6% |
| loanshark | 1.8% | 0.01 | 0.00 | 0.00 | 5 | 1 | 0.0% |
| martyr | 0.0% | 0.32 | 0.00 | 0.00 | 5 | 1 | 63.9% |
| getaway | 0.0% | 0.04 | 0.00 | 0.00 | 5 | 1 | 51.3% |
| bail | 0.0% | 0.18 | 0.00 | 0.00 | 4 | 1 | 0.0% |
| fixer | 0.0% | 0.08 | 0.00 | 0.00 | 5 | 2 | 36.8% |
| ringsaves | 0.0% | 0.06 | 0.00 | 0.00 | 5 | 2 | 55.5% |
| devour | 0.0% | 0.10 | 0.00 | 0.00 | 5 | 1 | 72.5% |
| escape | 0.0% | 0.05 | 0.00 | 0.00 | 5 | 1 | 64.2% |

_95 s_
