# FB-043 crew synergy sim — mode edges, tuning proposed, N = 1500 (smart players 300), seed 43
Tuning: {"wingman":{"cashMult":0.4},"hypeMan":{"hype":0.35},"alchemist":{"winsOnly":true,"multPerMaxBet":0.5},"anchor":{"mode":"each","perFire":0.5},"scapegoat":{"hazardPayMult":0.1}}
Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.

## Edge cases — isolated fights (arrive with 0.5× the target; a fixed rail)
| Fight | Rail A | Rail B | What it tests | Clear A | Clear B | Δ | Notes (B) |
|---|---|---|---|---|---|---|---|
| Sarge | Shark · Grinder · Doorman | Insomniac · Grinder · Doorman | Insomniac replaces the Shark — the trap | 75.9% | 47.2% | -28.7 | 1.77 Insomniac TIME'S UPs / fight |
| Sarge | Bookkeeper · Pressure Cooker · Grinder | Insomniac · Bookkeeper · Pressure Cooker | Insomniac + Bookkeeper + Pressure Cooker in his room | 85.9% | 84.6% | -1.3 | 1.28 Insomniac TIME'S UPs / fight |
| Mme. Le Prix | Shark · Regular · Grinder | Shark · Scapegoat · Grinder | Scapegoat in the middle: the charm always lands on them | 77.1% | 93.3% | 16.2 |  |
| Mme. Le Prix | Hype-Train Holly · Wingman · Hype Man | Hype-Train Holly · Bodyguard · Hype Man | Feedback core vs a Bodyguard in slot 2 | 50.2% | 47.9% | -2.3 |  |
| Mme. Le Prix | Hype-Train Holly · Wingman · Hype Man | Scapegoat · Wingman · Hype Man | Feedback core with the Scapegoat taking Holly's seat | 50.2% | 74.3% | 24.1 |  |
| The Emissary | Shark · Regular · Grinder · Doorman · Even Keel | Shark · Bodyguard · Grinder · Doorman · Even Keel | Bodyguard: slots 1 and 3 keep firing in the blackout | 74.5% | 80.2% | 5.7 |  |
| The Commander | Hype-Train Holly · Lookout · Momentum · Echo | Hype-Train Holly · Lookout · Momentum · Fence | Hype build: the Fence cashes out before the bleed | 81.2% | 89.1% | 7.9 |  |
| The Hierophant | Shark · Regular · Grinder · Doorman | Loan Shark · Regular · Grinder · Doorman | Loan Shark into the escrow fight | 79.9% | 93.9% | 14.0 | Loan Shark defaulted 10.1% of collections |
| The Foreman | Shark · Grinder · Doorman | Loan Shark · Grinder · Doorman | Loan Shark in the payoff room (the clear is the Cut, not the bankroll) | 96.4% | 100.0% | 3.6 | Loan Shark defaulted 5.1% of collections |
| The Architect | Shark · Regular · Grinder · Doorman · Whale | Shark · Martyr · Grinder · Doorman · Whale | Martyr: a save builds no room | 64.8% | 73.5% | 8.7 | 0.78 Martyr saves / fight |

### Hype run-away check — peak Hype over a 150-roll session (no bosses; 600 sessions)
| Rail | p50 peak Hype | p95 | max |
|---|---|---|---|
| 4 Hype crew + Union Rep (0.05) | 14.05 | 23.20 | 40.40 |
| 4 Hype crew + Union Rep (0.10) | 18.60 | 30.90 | 53.80 |
| 4 Hype crew + Drunk Uncle (no Union Rep) | 11.20 | 18.85 | 32.00 |
| Lookout · Wingman · Hype Man · Wingman · Hype Man | 9.45 | 15.80 | 25.75 |
| Lookout · Wingman · Hype Man · Wingman · Hype Man (0.4 / 0.35) | 9.45 | 15.80 | 25.75 |
| Lookout · Momentum · Echo · Lucky Charm · Arsonist | 8.80 | 14.50 | 24.85 |

### The Scapegoat — hazard pay per benched roll (Le Prix fight, isolated)
| Hazard pay | Shark · Scapegoat · Grinder | Holly-less feedback (Scapegoat · Wingman · Hype Man) | vs Shark · Regular · Grinder |
|---|---|---|---|
| 0.5× max bet | 100.0% | 99.9% | 77.1% |
| 0.25× max bet | 99.1% | 96.5% | 77.1% |
| 0.15× max bet | 95.3% | 86.8% | 77.1% |
| 0.1× max bet | 93.3% | 74.3% | 77.1% |
| 0× max bet | 80.5% | 36.9% | 77.1% |

### Rule checks over the headline players (from their runs)
Max runs of one ability in a single roll must never exceed 3 (the rail cap): see the "Max runs of one ability" column in Side facts.

### Palindrome — how often a random rail reads the same both ways
- 3 slots (Palindrome in the middle when odd): 19.2% of random rails
- 4 slots (Palindrome in the middle when odd): 3.9% of random rails
- 5 slots (Palindrome in the middle when odd): 3.7% of random rails

_10 s_
