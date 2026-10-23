# FB-043 crew synergy sim — mode grinderloop, tuning shipped, N = 1500 (smart players 300), seed 43
Tuning (on top of the shipped numbers): {} · pub: {"synergyCard":true,"dismissal":true} · rounds: {"base":0.5,"growth":2,"maxPerPub":3,"atOpening":false}
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## D-5 · 1. The rail, marker by marker (arrive 0.5× the target; same dice per marker) — clear · median rolls
| Rail | F1 · $100 | Foreman | F2 · $300 | F2 · $500 | Sarge | F3 · $1.5k | F3 · $2k | Le Prix | F4 · $5k |
|---|---|---|---|---|---|---|---|---|---|
| Grinder · Hype Man · Wingman | 96.4% · 9 | 98.0% · 9 | 96.3% · 8 | 98.4% · 8 | 98.5% · 8 | 99.3% · 8 | 98.7% · 9 | 70.4% · 21 | 99.5% · 8 |
| Lookout · Wingman · Hype Man (Feedback core) | 91.7% · 12 | 97.5% · 12 | 92.4% · 11 | 94.9% · 10 | 91.6% · 11 | 98.1% · 11 | 97.7% · 11 | 70.5% · 20 | 98.0% · 10 |
| Starter mixed — Doorman · Ace · Handicapper | 89.5% · 14 | 96.5% · 14 | 92.8% · 12 | 95.7% · 13 | 89.2% · 13 | 96.7% · 13 | 96.5% · 13 | 86.5% · 17 | 98.1% · 12 |
| Starter cash — Grinder · Doorman · Bookkeeper | 91.7% · 14 | 98.7% · 13 | 92.9% · 13 | 95.1% · 13 | 88.4% · 14 | 97.2% · 14 | 96.5% · 14 | 87.2% · 18 | 96.0% · 14 |
| Starter hype — Lookout · Momentum · Echo | 71.9% · 16 | 80.5% · 16 | 70.9% · 16 | 74.4% · 17 | 59.1% · 15 | 76.1% · 18 | 78.1% · 16 | 67.7% · 18 | 86.3% · 16 |
| Grinder · Hype Man (no Wingman) | 84.5% · 15 | 90.7% · 16 | 85.9% · 15 | 87.3% · 14 | 74.0% · 16 | 89.6% · 15 | 89.1% · 15 | 55.2% · 26 | 94.3% · 15 |

## D-5 · 2. Grinder · Hype Man · Wingman with each Hype Man option — clear · median rolls
| Hype Man | F1 · $100 | Foreman | F2 · $300 | F2 · $500 | Sarge | F3 · $1.5k | F3 · $2k | Le Prix | F4 · $5k |
|---|---|---|---|---|---|---|---|---|---|
| +0.35 (shipped) | 96.4% · 9 | 98.0% · 9 | 96.3% · 8 | 98.4% · 8 | 98.5% · 8 | 99.3% · 8 | 98.7% · 9 | 70.4% · 21 | 99.5% · 8 |
| +0.25 | 96.3% · 9 | 97.6% · 10 | 96.0% · 9 | 98.3% · 9 | 97.5% · 9 | 98.9% · 9 | 98.8% · 9 | 66.9% · 23 | 99.1% · 9 |
| +0.2 (designed) | 95.3% · 10 | 97.3% · 11 | 94.9% · 10 | 97.5% · 10 | 97.2% · 10 | 98.9% · 10 | 98.5% · 10 | 67.1% · 23 | 98.8% · 9 |
| +0.15 | 93.6% · 11 | 97.1% · 11 | 94.7% · 10 | 97.7% · 10 | 95.3% · 10 | 98.8% · 10 | 98.3% · 10 | 63.9% · 23 | 98.4% · 10 |
| +0.35, only a win's cash | 61.1% · 25 | 86.0% · 20 | 62.1% · 24 | 64.9% · 22 | 45.3% · 22 | 64.3% · 25 | 67.7% · 24 | 57.5% · 26 | 69.6% · 23 |
| +0.2, only a win's cash | 61.1% · 25 | 86.0% · 20 | 62.1% · 24 | 64.9% · 22 | 45.3% · 22 | 64.3% · 25 | 67.7% · 24 | 57.5% · 26 | 69.6% · 23 |
| *(par: Starter mixed)* | 89.5% · 14 | 96.5% · 14 | 92.8% · 12 | 95.7% · 13 | 89.2% · 13 | 96.7% · 13 | 96.5% · 13 | 86.5% · 17 | 98.1% · 12 |

## D-5 · 3. Whole runs — the trio-builder vs the smart players, per Hype Man option
Clear F1 / F2 / F3 boss · reach F4 · finish (the trio-builder takes Grinder · Hype Man · Wingman as soon as the pub offers them).

| Hype Man | Player | Runs | Clear F1 boss | Clear F2 boss | Clear F3 boss | Reach F4 | Finish |
|---|---|---|---|---|---|---|---|
| — | classic-greedy (no rail crew) | 300 | 54.0% | 43.0% | 36.3% | 36.3% | 16.7% |
| +0.35 (shipped) | trio-builder | 1500 | 49.3% | 42.3% | 29.5% | 29.5% | 17.9% |
| +0.35 (shipped) | full-greedy (all 52) | 300 | 57.7% | 49.3% | 39.0% | 39.0% | 25.3% |
| +0.25 | trio-builder | 1500 | 46.9% | 37.8% | 26.1% | 26.1% | 14.4% |
| +0.25 | full-greedy (all 52) | 300 | 62.3% | 48.7% | 39.7% | 39.7% | 24.7% |
| +0.2 (designed) | trio-builder | 1500 | 47.6% | 38.0% | 25.9% | 25.9% | 14.1% |
| +0.2 (designed) | full-greedy (all 52) | 300 | 60.7% | 47.7% | 41.0% | 41.0% | 25.7% |
| +0.15 | trio-builder | 1500 | 42.8% | 33.0% | 21.4% | 21.4% | 11.9% |
| +0.15 | full-greedy (all 52) | 300 | 57.7% | 44.3% | 37.3% | 37.3% | 23.3% |
| +0.35, only a win's cash | trio-builder | 1500 | 38.6% | 11.4% | 5.7% | 5.7% | 0.1% |
| +0.35, only a win's cash | full-greedy (all 52) | 300 | 56.3% | 46.0% | 39.7% | 39.7% | 23.7% |
| +0.2, only a win's cash | trio-builder | 1500 | 35.5% | 9.9% | 4.2% | 4.2% | 0.1% |
| +0.2, only a win's cash | full-greedy (all 52) | 300 | 54.0% | 41.3% | 34.7% | 34.7% | 18.0% |

_173 s_
