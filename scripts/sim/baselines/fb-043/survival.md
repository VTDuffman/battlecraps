# FB-043 crew synergy sim — mode survival, tuning shipped, N = 1500 (smart players 300), seed 43
Tuning (on top of the shipped numbers): {} · pub: {"synergyCard":true,"dismissal":true} · rounds: {"base":0.5,"growth":2,"maxPerPub":3,"atOpening":false}
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## Survival Legendaries — whole runs (shipped numbers, synergy card + dismissal on; smart n = 800, chasers n = 1500; the smart player values a shooter at 4 max bets)
**Lift** = finish rate of runs where the combo fired − the finish rate of all runs that reached the same marker. **×** = actual ÷ expected (the target is ≈ ×2 for an assembled combo).

| Player | Finish | Δ vs classic smart | Combo fired (share of runs · median first floor) | Lift · × | Shooters lost / run | Escapes / run | Bails / run | Main losses |
|---|---|---|---|---|---|---|---|---|
| classic-greedy | 17.8% | — | · | · | 14.61 | 0.00 | 0.00 | shooters@F1 39.3%, shooters@F2 8.3%, pip@The Executive 6.9% |
| full-greedy | 26.0% | 8.3 | · | · | 13.05 | 0.00 | 0.00 | shooters@F1 34.8%, shooters@Mme. Le Prix 7.6%, shooters@Sarge 6.4% |
| getaway | 7.2% | -10.5 | getaway 0.4% · F9 | getaway -18 · ×0.7 (n 6) | 12.94 | 0.01 | 0.00 | shooters@F1 46.2%, shooters@F2 7.6%, pip@The Executive 5.9% |
| escape | 9.4% | -8.3 | getaway 0.2% · F9 | getaway -1 · ×1.0 (n 3) | 13.72 | 0.00 | 0.00 | shooters@F1 42.0%, shooters@F2 9.4%, pip@The Executive 6.1% |
| bail | 15.5% | -2.2 | bail 0.1% · F8 | bail -57 · ×0.0 (n 2) | 15.40 | 0.00 | 0.00 | shooters@F1 36.8%, pip@The Executive 8.2%, shooters@F2 5.4% |
| fixer | 10.9% | -6.9 | · | · | 16.10 | 0.00 | 0.00 | shooters@F1 35.9%, pip@The Executive 8.9%, shooters@F2 6.3% |
| ringsaves | 16.0% | -1.7 | ringsave 0.1% · F7 | ringsave +43 · ×1.8 (n 1) | 16.45 | 0.00 | 0.00 | shooters@F1 37.1%, pip@The Executive 8.1%, shooters@F2 5.3% |
| devour | 16.1% | -1.6 | devour 0.1% · F9 | devour +21 · ×1.3 (n 1) | 15.92 | 0.00 | 0.00 | shooters@F1 37.1%, pip@The Executive 7.7%, shooters@F2 5.5% |

The smart player (all 55) — pick rates: Getaway Driver 0.9% (of 110) · Bail Bondsman 0.0% (of 173) · Fixer 0.0% (of 108) · Ringleader 0.0% (of 183) · Cannibal 0.0% (of 160)

### A1 — each one alone in a starter rail (isolated fights, arrive 0.5× the target; clear · median rolls)
| Rail | F7 · $1M (4 slots) | F9 · $20M (5 slots) | The Architect |
|---|---|---|---|
| par (Doorman · Ace · Handicapper · Momentum · Close Call) | 99.7% · 12 | 99.3% · 11 | 81.3% · 11 |
| + Getaway Driver (last seat) | 96.8% · 16 | 97.6% · 13 | 77.1% · 13 |
| + Bail Bondsman (last seat) | 96.0% · 17 | 98.7% · 13 | 65.3% · 13 |
| + Fixer (last seat) | 96.8% · 16 | 97.6% · 13 | 76.9% · 13 |
| + Ringleader (last seat) | 97.6% · 14 | 98.4% · 12 | 78.4% · 12 |
| + Cannibal (unfed) (last seat) | 96.8% · 16 | 97.6% · 13 | 77.1% · 13 |

### Assembled — the combo rails in the same fights
| Getaway: Mirror · Lucky Charm · Floor Walker · (Arsonist) · Getaway | 99.2% · 21 | 99.3% · 15 | 68.4% · 15 |
| Escape Artist: Mirror · Lucky Charm · (Floor Walker) · Ringleader · Getaway | 93.3% · 18 | 100.0% · 15 | 76.0% · 16 |
| Bail: starter rail + Bail Bondsman | 96.0% · 17 | 98.7% · 13 | 65.3% · 13 |
| Fix: starter crew · Fixer · Roadie | 88.3% · 21 | 92.8% · 17 | 67.1% · 16 |
| Ringleader saves: Lefty · (Mimic) · Ringleader · Lucky Charm · Floor Walker | 100.0% · 24 | 100.0% · 25 | 92.1% · 27 |

### A5 — the Fixer at each boss (isolated, arrive 0.5×; rail: Doorman · Ace · [Close Call → Fixer] · Roadie …)
| Boss | without (… Close Call · Momentum) | with (… Fixer · Roadie) | Δ |
|---|---|---|---|
| The Foreman | 77.2% | 77.2% | 0.0 |
| Sarge | 47.9% | 48.9% | 0.9 |
| Mme. Le Prix | 56.1% | 59.3% | 3.2 |
| The Executive | 57.3% | 58.3% | 1.1 |
| The Hierophant | 72.5% | 75.9% | 3.5 |
| The Sovereign | 68.8% | 72.3% | 3.5 |
| The Commander | 85.3% | 85.4% | 0.1 |
| The Emissary | 69.9% | 71.1% | 1.1 |
| The Architect | 65.8% | 67.7% | 1.9 |

### A6 — share of 7-outs that cost no shooter (300-roll sessions × 400, no bosses, marker 21)
| Rail | 7-outs survived |
|---|---|
| Lefty alone | 46.0% |
| Lefty · Ringleader | 83.4% |
| Lefty · Mimic · Ringleader · Lucky Charm · Floor Walker | 85.5% |
| Mirror · Lucky Charm · Floor Walker · Getaway | 50.6% |
| Mirror · Lucky Charm · Floor Walker · Ringleader · Getaway | 100.0% |
| Cannibal (ate Lefty) · Ringleader | 46.0% |

_103 s_
