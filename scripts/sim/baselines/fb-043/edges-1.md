# FB-043 crew synergy sim — mode edges, N = 2000 (smart players 300), seed 43
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## Edge cases — isolated fights (arrive with 0.5× the target; a fixed rail)
| Fight | Rail A | Rail B | What it tests | Clear A | Clear B | Δ | Notes (B) |
|---|---|---|---|---|---|---|---|
| Sarge | Shark · Grinder · Doorman | Insomniac · Grinder · Doorman | Insomniac replaces the Shark — the trap | 75.9% | 46.0% | -29.9 | 1.80 Insomniac TIME'S UPs / fight |
| Sarge | Bookkeeper · Pressure Cooker · Grinder | Insomniac · Bookkeeper · Pressure Cooker | Insomniac + Bookkeeper + Pressure Cooker in his room | 86.2% | 84.8% | -1.4 | 1.28 Insomniac TIME'S UPs / fight |
| Mme. Le Prix | Shark · Regular · Grinder | Shark · Scapegoat · Grinder | Scapegoat in the middle: the charm always lands on them | 75.9% | 100.0% | 24.1 |  |
| Mme. Le Prix | Hype-Train Holly · Wingman · Hype Man | Hype-Train Holly · Bodyguard · Hype Man | Feedback core vs a Bodyguard in slot 2 | 50.0% | 49.1% | -0.9 |  |
| Mme. Le Prix | Hype-Train Holly · Wingman · Hype Man | Scapegoat · Wingman · Hype Man | Feedback core with the Scapegoat taking Holly's seat | 50.0% | 100.0% | 50.0 |  |
| The Emissary | Shark · Regular · Grinder · Doorman · Even Keel | Shark · Bodyguard · Grinder · Doorman · Even Keel | Bodyguard: slots 1 and 3 keep firing in the blackout | 75.2% | 80.8% | 5.6 |  |
| The Commander | Hype-Train Holly · Lookout · Momentum · Echo | Hype-Train Holly · Lookout · Momentum · Fence | Hype build: the Fence cashes out before the bleed | 81.1% | 88.5% | 7.4 |  |
| The Hierophant | Shark · Regular · Grinder · Doorman | Loan Shark · Regular · Grinder · Doorman | Loan Shark into the escrow fight | 79.5% | 94.2% | 14.6 | Loan Shark defaulted 10.2% of collections |
| The Foreman | Shark · Grinder · Doorman | Loan Shark · Grinder · Doorman | Loan Shark in the payoff room (the clear is the Cut, not the bankroll) | 96.3% | 100.0% | 3.7 | Loan Shark defaulted 5.6% of collections |
| The Architect | Shark · Regular · Grinder · Doorman · Whale | Shark · Martyr · Grinder · Doorman · Whale | Martyr: a save builds no room | 63.8% | 74.6% | 10.7 | 0.78 Martyr saves / fight |

### Hype run-away check — peak Hype over a 150-roll session (no bosses; 600 sessions)
| Rail | p50 peak Hype | p95 | max |
|---|---|---|---|
| 4 Hype crew + Union Rep (0.05) | 14.05 | 23.20 | 40.40 |
| 4 Hype crew + Union Rep (0.10) | 18.60 | 30.90 | 53.80 |
| 4 Hype crew + Drunk Uncle (no Union Rep) | 11.20 | 18.85 | 32.00 |
| Lookout · Wingman · Hype Man · Wingman · Hype Man | 7.05 | 11.70 | 19.45 |
| Lookout · Wingman · Hype Man · Wingman · Hype Man (0.4 / 0.35) | 9.45 | 15.80 | 25.75 |
| Lookout · Momentum · Echo · Lucky Charm · Arsonist | 8.80 | 14.50 | 24.85 |

### The Scapegoat — hazard pay per benched roll (Le Prix fight, isolated)
| Hazard pay | Shark · Scapegoat · Grinder | Holly-less feedback (Scapegoat · Wingman · Hype Man) | vs Shark · Regular · Grinder |
|---|---|---|---|
| 0.5× max bet | 100.0% | 100.0% | 75.9% |
| 0.25× max bet | 99.1% | 96.7% | 75.9% |
| 0.15× max bet | 95.7% | 86.6% | 75.9% |
| 0.1× max bet | 93.5% | 73.8% | 75.9% |
| 0× max bet | 80.1% | 37.8% | 75.9% |

### Rule checks over the headline players (from their runs)
Max runs of one ability in a single roll must never exceed 3 (the rail cap): see the "Max runs of one ability" column in Side facts.

### Palindrome — how often a random rail reads the same both ways
- 3 slots (Palindrome in the middle when odd): 19.2% of random rails
- 4 slots (Palindrome in the middle when odd): 3.9% of random rails
- 5 slots (Palindrome in the middle when odd): 3.7% of random rails

_13 s_
