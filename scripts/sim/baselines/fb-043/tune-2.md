# FB-043 crew synergy sim — mode tune2, N = 1200 (smart players 300), seed 43
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## Tuning sweeps II — rule fixes and whole-run checks (isolated rails arrive 0.5× the target)

### Par — the starter mixed rail
| Setting | F4 | F6 | F9 | Arch |
|---|---|---|---|---|
| starter mixed | 98.2% · 12 | 99.3% · 12 | 99.3% · 11 | 80.7% · 11 |

### The Alchemist — wins only × multiplier per max bet converted
| Setting | F4 | F6 | F9 | Arch |
|---|---|---|---|---|
| as designed (every roll, ×0.1) | 44.3% · 28 | 66.0% · 26 | 87.2% · 18 | 62.5% · 16 |
| wins only, ×0.5 — starter rail | 91.3% · 16 | 96.7% · 16 | 97.5% · 13 | 76.0% · 13 |
| wins only, ×1 — starter rail | 92.0% · 15 | 97.7% · 15 | 97.3% · 12 | 75.7% · 13 |
| wins only, ×1.5 — starter rail | 91.8% · 15 | 97.7% · 14 | 98.2% · 12 | 76.8% · 13 |
| wins only, ×2 — starter rail | 94.7% · 15 | 98.3% · 14 | 98.5% · 12 | 77.3% · 12 |
| wins only, ×1 — Shark · Regular · Grinder (· Doorman) | 68.0% · 20 | 86.2% · 20 | 89.7% · 16 | 59.8% · 16 |
| wins only, ×1.5 — Shark · Regular · Grinder (· Doorman) | 74.2% · 18 | 88.7% · 16 | 92.2% · 14 | 65.5% · 14 |

### The Anchor — per other crew member who fired
| Setting | F4 | F6 | F9 | Arch |
|---|---|---|---|---|
| as designed (all fired, ×2) | 87.2% · 19 | 96.5% · 16 | 94.3% · 17 | 65.8% · 18 |
| each: +0.25× per other fire | 92.2% · 16 | 98.8% · 14 | 98.2% · 13 | 75.8% · 14 |
| each: +0.5× per other fire | 95.7% · 14 | 99.7% · 11 | 99.3% · 11 | 79.5% · 12 |
| each: +0.75× per other fire | 98.0% · 13 | 99.7% · 9 | 99.8% · 9 | 85.5% · 10 |

### The Feedback Loop at Wingman 0.4 / Hype Man 0.35 (proposed)
| Setting | F4 | F6 | F9 | Arch |
|---|---|---|---|---|
| Lookout anchor | 98.3% · 10 | 99.8% · 9 | 99.7% · 9 | 82.7% · 10 |
| Momentum anchor | 99.3% · 9 | 100.0% · 7 | 100.0% · 7 | 87.5% · 9 |
| Holly anchor | 75.5% · 18 | 82.7% · 17 | 84.7% · 16 | 55.2% · 15 |
| Handicapper anchor | 94.3% · 14 | 99.5% · 12 | 99.0% · 12 | 70.0% · 12 |
| Wingman alone in a starter rail | 98.5% · 12 | 99.5% · 12 | 98.5% · 13 | 75.3% · 13 |

### Whole runs — the Loan Shark (loanshark player and the smart player)
| Loan / repay | loanshark finish | default rate | full-greedy finish | full-greedy Loan Shark pick rate |
|---|---|---|---|---|
| 1.5× / 1.5× | 9.2% | 1.2% | 19.3% | 24.5% |
| 1.5× / 2× | 2.1% | 16.5% | 14.7% | 10.9% |
| 1× / 2× | 4.1% | 4.8% | 14.7% | 5.2% |
| 0.75× / 2× | 5.8% | 2.0% | 16.0% | 3.8% |
| 1× / 1.5× | 8.7% | 0.5% | 18.7% | 9.8% |

Baseline (classic-greedy) for comparison: 18.0%

### Whole runs — the Collector over a run (circus player)
| Collector | circus finish | p50 peak stored × (runs that had one) | p95 | max |
|---|---|---|---|---|
| +0.01 / fire, no cap (design) | 18.3% | 1.50 | 1.00 | 2.13 |
| +0.02 / fire | 15.3% | 1.86 | 1.00 | 2.84 |
| +0.02 / fire, cap ×3 | 15.3% | 1.86 | 1.00 | 2.84 |
| +0.01 / fire, cap ×2 | 18.5% | 1.50 | 1.00 | 2.00 |

### Whole runs — the Lone Wolf, with and without dismissing crew at the pub (a possible feature)
| Loner | no dismissal | with dismissal | dismissals / run |
|---|---|---|---|
| ×1.5 | 2.1% | 2.1% | 0.00 |
| ×1.75 | 2.7% | 2.7% | 0.00 |
| ×2 | 2.3% | 2.3% | 0.00 |

_63 s_
