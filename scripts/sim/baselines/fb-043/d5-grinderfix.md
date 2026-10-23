# FB-043 crew synergy sim — mode grinderfix, tuning shipped, N = 1500 (smart players 300), seed 43
Tuning (on top of the shipped numbers): {} · pub: {"synergyCard":true,"dismissal":true} · rounds: {"base":0.5,"growth":2,"maxPerPub":3,"atOpening":false}
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## D-5 round 2 · 1. Grinder · Hype Man · Wingman, per candidate (arrive 0.5× the target) — clear · median rolls
| Candidate | F1 · $100 | Foreman | F2 · $300 | F2 · $500 | Sarge | F3 · $1.5k | F3 · $2k | Le Prix | F4 · $5k |
|---|---|---|---|---|---|---|---|---|---|
| shipped (Hype Man +0.35, Wingman 0.4) | 96.4% · 9 | 98.0% · 9 | 96.3% · 8 | 98.4% · 8 | 98.5% · 8 | 99.3% · 8 | 98.7% · 9 | 70.4% · 21 | 99.5% · 8 |
| 1a · Wingman 0.3 | 95.7% · 10 | 97.2% · 11 | 95.5% · 9 | 97.6% · 9 | 96.9% · 9 | 99.1% · 10 | 98.5% · 9 | 70.4% · 21 | 99.1% · 9 |
| 1b · Wingman 0.2 | 93.5% · 11 | 96.7% · 12 | 93.1% · 11 | 96.9% · 10 | 94.0% · 11 | 98.3% · 11 | 97.2% · 11 | 70.4% · 21 | 98.5% · 10 |
| 2 · Hype Man once per point | 82.5% · 16 | 94.0% · 16 | 86.8% · 15 | 88.9% · 14 | 79.1% · 15 | 93.2% · 16 | 90.7% · 16 | 61.9% · 24 | 94.7% · 15 |
| 3 · Wingman ignores blanks | 84.5% · 15 | 90.7% · 16 | 85.9% · 15 | 87.3% · 14 | 74.0% · 16 | 89.6% · 15 | 89.1% · 15 | 70.4% · 21 | 94.3% · 15 |
| 2 + 3 together | 70.3% · 20 | 88.1% · 19 | 75.2% · 19 | 76.7% · 18 | 59.5% · 19 | 80.1% · 21 | 80.5% · 20 | 61.9% · 24 | 84.3% · 18 |
| *(par: Starter mixed — Doorman · Ace · Handicapper)* | 89.5% · 14 | 96.5% · 14 | 92.8% · 12 | 95.7% · 13 | 89.2% · 13 | 96.7% · 13 | 96.5% · 13 | 86.5% · 17 | 98.1% · 12 |

## D-5 round 2 · 2. Collateral — the Feedback core (Lookout · Wingman · Hype Man), per candidate
| Candidate | F1 · $100 | Foreman | F2 · $300 | F2 · $500 | Sarge | F3 · $1.5k | F3 · $2k | Le Prix | F4 · $5k |
|---|---|---|---|---|---|---|---|---|---|
| shipped (Hype Man +0.35, Wingman 0.4) | 91.7% · 12 | 97.5% · 12 | 92.4% · 11 | 94.9% · 10 | 91.6% · 11 | 98.1% · 11 | 97.7% · 11 | 70.5% · 20 | 98.0% · 10 |
| 1a · Wingman 0.3 | 87.3% · 13 | 95.3% · 13 | 90.5% · 12 | 92.9% · 12 | 86.1% · 12 | 95.7% · 13 | 95.1% · 12 | 68.5% · 21 | 97.1% · 12 |
| 1b · Wingman 0.2 | 82.7% · 14 | 92.0% · 15 | 84.9% · 14 | 87.7% · 13 | 77.5% · 13 | 92.5% · 15 | 91.9% · 14 | 63.1% · 21 | 94.9% · 13 |
| 2 · Hype Man once per point | 91.2% · 13 | 97.2% · 12 | 92.3% · 11 | 94.7% · 11 | 91.2% · 12 | 98.1% · 11 | 97.1% · 12 | 70.5% · 20 | 97.6% · 11 |
| 3 · Wingman ignores blanks | 79.9% · 15 | 89.7% · 15 | 82.8% · 14 | 83.9% · 14 | 71.7% · 13 | 88.1% · 16 | 87.3% · 15 | 60.8% · 21 | 91.6% · 15 |
| 2 + 3 together | 79.9% · 15 | 89.7% · 15 | 82.8% · 14 | 83.9% · 14 | 71.7% · 13 | 88.1% · 16 | 87.3% · 15 | 60.8% · 21 | 91.6% · 15 |

## D-5 round 2 · 3. Whole runs, per candidate
| Candidate | Player | Runs | Clear F1 boss | Clear F2 boss | Clear F3 boss | Reach F4 | Finish |
|---|---|---|---|---|---|---|---|
| — | classic-greedy (no rail crew) | 300 | 54.0% | 43.0% | 36.3% | 36.3% | 16.7% |
| shipped (Hype Man +0.35, Wingman 0.4) | trio-builder | 1500 | 49.3% | 42.3% | 29.5% | 29.5% | 17.9% |
| shipped (Hype Man +0.35, Wingman 0.4) | feedback-builder | 1500 | 38.3% | 25.9% | 17.5% | 17.5% | 7.9% |
| shipped (Hype Man +0.35, Wingman 0.4) | full-greedy (all 52) | 300 | 57.7% | 49.3% | 39.0% | 39.0% | 25.3% |
| 1a · Wingman 0.3 | trio-builder | 1500 | 47.9% | 39.5% | 27.6% | 27.6% | 15.9% |
| 1a · Wingman 0.3 | feedback-builder | 1500 | 38.6% | 24.0% | 16.7% | 16.7% | 7.0% |
| 1a · Wingman 0.3 | full-greedy (all 52) | 300 | 62.0% | 48.3% | 40.3% | 40.3% | 25.3% |
| 1b · Wingman 0.2 | trio-builder | 1500 | 47.9% | 38.0% | 28.3% | 28.3% | 13.7% |
| 1b · Wingman 0.2 | feedback-builder | 1500 | 33.7% | 16.5% | 10.1% | 10.1% | 3.9% |
| 1b · Wingman 0.2 | full-greedy (all 52) | 300 | 57.3% | 46.0% | 39.7% | 39.7% | 20.0% |
| 2 · Hype Man once per point | trio-builder | 1500 | 46.2% | 27.7% | 16.7% | 16.7% | 5.4% |
| 2 · Hype Man once per point | feedback-builder | 1500 | 40.0% | 26.6% | 18.3% | 18.3% | 7.7% |
| 2 · Hype Man once per point | full-greedy (all 52) | 300 | 53.7% | 44.7% | 36.3% | 36.3% | 24.3% |
| 3 · Wingman ignores blanks | trio-builder | 1500 | 47.2% | 30.5% | 21.5% | 21.5% | 7.3% |
| 3 · Wingman ignores blanks | feedback-builder | 1500 | 34.9% | 17.9% | 10.6% | 10.6% | 2.6% |
| 3 · Wingman ignores blanks | full-greedy (all 52) | 300 | 58.3% | 48.3% | 42.0% | 42.0% | 21.7% |
| 2 + 3 together | trio-builder | 1500 | 42.9% | 20.1% | 11.7% | 11.7% | 1.7% |
| 2 + 3 together | feedback-builder | 1500 | 34.7% | 17.1% | 10.3% | 10.3% | 2.6% |
| 2 + 3 together | full-greedy (all 52) | 300 | 54.7% | 41.0% | 35.7% | 35.7% | 21.7% |

_221 s_
