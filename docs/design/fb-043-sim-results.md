# FB-043 Phase 3 — Sim Results (for sign-off)

**Date:** 2026-10-18 · **Sim:** `scripts/sim/crew-synergy-sim.mjs` (real shared engine, all 52 crew, every boss as `rolls.ts` runs it, a real pub) · **Raw output:** `scripts/sim/baselines/fb-043/*.md` · **Re-run:** `bash scripts/sim/run-fb043-study.sh` (+ `node scripts/sim/crew-synergy-sim.mjs confirm`)

## How it was measured

- **Whole runs** from a new run ($40 + a free Starter) to The Architect.
  - **The draft:** 3 cards per pub through marker 2, then 2; the first pubs are Starter-only; the rarity gate is the existing one in `pubDraft.ts` (Rare after marker 6, Epic after 12, Legendary after 18), plus FB-043's `minFloor`.
  - **The pub:** hires cost rarity × max bet, and you rebuild by replacing a crew member (no selling).
  - **Engine extras:** the Cannibal's feed, Buy Another Round, the Loan Shark's collection at the clear, the Martyr leaving, the Apprentice graduating, and the Insomniac's double count (also on Sarge's clock).
- **Players:**
  - **Smart:** scores every card × seat by replaying the same dice on the candidate rail; money-aware (rounds ≤ 15% of the bankroll, a safety margin, value for money). The **baseline** is the smart player with the classic 30 only.
  - **Chasers:** one per named combo; each drafts toward its pieces and buys rounds when a piece is missing.
  - **Casual:** random card, random seat.
  - **Controls:** the economy sim's fixed lineups.
- **Isolated fights:** a finished rail arriving with half the target, about what chained runs arrive with. **Par** is the starter-mixed rail (Doorman, Ace, Handicapper, Momentum, Close Call): 98% at Floor 4 in 12 rolls, 81% at The Architect.
- **Fidelity check:** the control with the economy sim's mixed lineup finishes **17.2%** (the economy sim's band is 16–20%), and its losses fall in the same places (≈40% on Floor 1, the Executive's PIP). The boss model and pub costs match.
- **Seeded (43) and reproducible.** Smart players use 300 runs per row (1,200 to confirm the headline); the others 1,500.

## Headline

| | Classic 30 (baseline) | All 52 | Δ |
|---|---|---|---|
| **Finish the gauntlet** (smart player, no rounds, n = 1,200) | 20.2% ± 2.3 | 23.6% ± 2.4 | **+3.4** |
| Same, with rounds at 0.5× / ×2, not at the opening pub | 18.5% ± 2.2 | 22.5% ± 2.4 | +4.0 |
| Clear the Floor 3 boss (new run) | 41.3% | 38.7% | −2.7 (noise) |
| p95 best single roll ÷ the marker's target, Floors 7–9 | 0.52 | 0.93 | ceiling ×1.8 |

**Reading it:**
- **The 22 crew give a strong player a modest, real lift** (+3–4 points), all of it mid-to-late game. That's inside the "±10 of the mixed baseline" target.
- **Nothing changes early:** a brand-new player (Starters only) is unchanged.
- **The ceiling roughly doubles late:** biggest rolls 0.93× the target against 0.52×.

## What the sim found (and the fixes)

### Broken as designed — rule fixes (need your OK)

| Crew | Problem | Fix (in the engine behind a switch; on in the proposed tuning) | Result |
|---|---|---|---|
| **The Alchemist** | Converts cash on *every* roll. On a roll that pays nothing the multiplier multiplies nothing, so the cash is destroyed. One Alchemist drops a rail from 98% to **44%** at Floor 4. | **Wins only**, ×0.5 per max bet converted. | Back to par −6 / par −4. Never picked by the smart player either way. ⚠️ The sim only bets the Pass Line; with odds bets the Alchemist is much stronger, so keep it conservative until playtest. |
| **The Anchor** | "Every other slot fired" almost never happens with crew who fire on chance: the bonus at 1× / 2× / 3× / 4× gives *identical* results (it never fires). | **+0.5× the roll's crew cash for each other crew member who fired** (rightmost only; no all-fired or no-empties rule). | Par. Pick rate 3% → **30%**. |

### Too strong — numbers

| Crew | Finding | Proposal |
|---|---|---|
| **The Scapegoat** | Le Prix's charm always lands on them, *and* 0.5× max bet of hazard pay every charmed roll (every roll of her fight) — **Le Prix is cleared 100%** (vs 77%). | Hazard pay **0.5 → 0.1** (Le Prix 93%). At 0 it's still a counter (80%), because the charm never hits a useful crew member. |
| **The Loan Shark** | Isolated it's the strongest crew member in the game (100% in 5 rolls), but in whole runs the repayment after the clear drains the next marker. The chaser finishes **9%**; interest at 2× cripples it (16% of collections default). | **Keep 1.5× / 1.5×.** Note: at the final marker the debt no longer matters (the run is won), and a run that dies never repays. |

### Too weak — numbers

| Crew | Finding | Proposal |
|---|---|---|
| **Wingman / Hype Man** (Starters) | The Feedback Loop at 0.3 / 0.2 is just under par with a good anchor (Lookout, Momentum) and weak with Holly (Point Hits only). | **Wingman 0.3 → 0.4, Hype Man 0.2 → 0.35.** With Lookout: 98% · 10 rolls at Floor 4; with Momentum: 99% · 9 rolls. These are early pieces, so slightly above par is right. Pick rates 26% / 32%. |

### Fine as designed

| Crew | Evidence |
|---|---|
| **Union Rep** (+0.05) | Hype doesn't run away: a long session peaks about 25% higher than a classic all-Hype rail (median 14× vs 11×). Pick rate 22%. |
| **Collector** (+0.01 / fire) — **no cap** | Over a whole run it peaks around ×1.5 (max ×2.6); Ringleader + Collector finishes 18–19% vs the 14–20% baseline. **Not a runaway.** |
| **Loner** (×1.5) — **no cap** | From ×1.25 to ×2 per empty slot gives the same 18–20% (with dismissal): the Loner comes in at Floor 5 and a 5-slot rail holds at most 3 empties. |
| **Fence** | The Commander's counter: +8 points in his fight. |
| **Bodyguard** | The Emissary's counter: +6 points. |
| **Martyr** | +9 points at The Architect (a save builds no room). One save, then gone. |
| **Insomniac** | **The trap works:** −29 points in Sarge's room (1.8 extra TIME'S UPs a fight). With the counter crew it's a wash. |
| **The rail cap** | No ability ever ran more than 3 times in a roll, across every player. |

## Buy Another Round

| Price | Classic smart | All-52 smart | Feedback chaser | Circus chaser |
|---|---|---|---|---|
| No rounds | 20.4% | 26.7% | 10.2% | 17.0% |
| 0.5× ×2 | 17.8% | 25.8% | 6.6% | 15.8% |
| **1× ×2 (design)** | 16.0% | 16.4% | 7.3% | 18.5% |
| 2× ×2 | (players almost never buy) | | | |

At the designed price, rounds make every player **worse**: they eat 25–30% of all pub spending, and an extra draft isn't worth it. At **0.5× ×2** they're about break-even for a smart player (a choice, not a trap). Buying rounds at the **opening pub** spends the $40 you need for Floor 1.

**Proposal:** **0.5× the max bet, doubling each round in a visit, not at the opening pub**, at most 3 a visit (the cap never binds).

## Bigger findings — decisions for you

1. **Combos almost never come together.**
   - Even a player *chasing* the Feedback Loop completes its signature in 0.4% of runs; the Graduate 14%, the Burn 9%, everything else under 3%. The smart player discovers each combo in ≤ 5% of runs.
   - With 2-card drafts after marker 2 and the rarity gates, the exact pieces rarely show up. The Combo Book would stay mostly empty.
   - **Options** (simmed next phase if you want):
     - (a) one **"synergy" card per draft**, biased toward crew that interact with your rail (design §9 option 2);
     - (b) **looser signatures** (e.g. the Feedback Loop at 2 links);
     - (c) a **third draft card** for rail crew;
     - (d) accept it — discovery is rare, which is what makes it special.
2. **Nothing "breaks" yet, even late and rare.**
   - The finished late combos (Circus, Lone Wolf, Mirror Hall, Glutton) land at par or a little above.
   - The two Legendaries (**Ringleader, Cannibal**) are never picked by the smart player, and are offered about 35 times in 300 runs.
   - If you want truly breaking late combos, the levers are: the Collector at +0.02 / fire (the smart player went to 25%, small sample); the Cannibal's meals at ×2; the Ringleader adding Hype per forced fire.
   - **Want them to break harder?** (The design said rare and late may break.)
3. **The Lone Wolf needs dismissal.**
   - Without selling, the only way to keep slots empty is never to fill them, so the Lone Wolf plays Floors 1–4 short-handed and finishes **2%**.
   - With **dismissing a crew member at the pub for nothing back**, it finishes **18–20%**.
   - Dismissal isn't selling. **Add it?**
4. **`minFloor` is mostly redundant.** The existing rarity gate already holds Epics until marker 13 (Floor 5) and Legendaries until marker 19 (Floor 7) — later than `minFloor` (Floor 4 / 6). Keep `minFloor` for the Rares and Uncommons (Floor 2) and as a safety net, or drop it.
5. **Existing roster (not FB-043):**
   - The unlock-gated "stars" are weaker than the Starters. As a rail, Shark · Whale · Holly · Lucky Charm · Regular clears 78% at Floor 4 vs the starter-mixed 98%.
   - The smart player almost never takes the Shark (3%), Holly (2%), the Regular (2%) or the Whale (0%).
   - A separate tuning pass for later.

## The proposed tuning (applied in the sim as `SIM_TUNING=proposed`; not yet the shipped defaults)

| Crew | Change |
|---|---|
| Wingman | cash 0.3 → **0.4** × max bet |
| Hype Man | Hype 0.2 → **0.35** |
| Alchemist | **wins only**; ×0.1 → **×0.5** per max bet converted |
| Anchor | rule → **+0.5× the roll's crew cash per other crew member who fired** (rightmost seat) |
| Scapegoat | hazard pay 0.5 → **0.1** × max bet |
| Buy Another Round | **0.5×** max bet, **×2** per round, **not at the opening pub**, ≤ 3 per visit |
| Everything else | as designed (Loan Shark 1.5 / 1.5, Union Rep 0.05, Collector 0.01 no cap, Loner ×1.5 no cap, Fence 2.0 / 2.0, …) |

On sign-off, Phase 4 makes these the shipped defaults (`DEFAULT_RAIL_CREW_TUNING`, with the Alchemist / Anchor rules made permanent) and updates the design doc and copy.

---

## Addendum (2026-10-18) — signed off; the synergy card, dismissal and the late buffs

**Signed off:** the proposed tuning above is now the shipped default (`DEFAULT_RAIL_CREW_TUNING`). The Alchemist (wins only) and the Anchor (per fire) fixes are permanent. Rounds are 0.5× ×2, not at the opening pub. Added: **the synergy card** (design §8.1) and **dismissal** (design §8.2). Raw output: `scripts/sim/baselines/fb-043/features.md`, `late.md`.

### The pub features (shipped numbers; smart players n = 600, chasers n = 1,500)

| Synergy card | Dismissal | Classic smart | All-52 smart | Δ | Graduate chaser pulls it off | Feedback chaser pulls it off | Lone Wolf finish |
|---|---|---|---|---|---|---|---|
| off | off | 18.2% | 23.2% | +5.0 | 14% | 0.7% | 1.9% |
| on | off | 14.3% | 23.8% | +9.5 | 24% | 1.7% | 1.4% |
| off | on | 16.7% | 20.0% | +3.3 | 14% | 0.7% | 16.0% |
| **on** | **on** | **20.7%** | **26.5%** | **+5.8** | **24%** | **1.7%** | **16.1%** |

(The classic column moves ±3 between rows at n = 600 — noise.)
- **The synergy card** raises combo discovery: the Graduate 14% → 24%, the Feedback Loop ×2.4. But discovery stays rare for the late combos, because their pieces are rarely offered at all.
- **Dismissal** makes the Lone Wolf a strategy: 2% → 16%. Smart players barely use it otherwise (0.04 dismissals a run).

### The late buffs (on top of the shipped numbers, both features on)

| Preset | All-52 smart | Δ vs classic (20.7%) | p95 late best roll ÷ target | What it changes |
|---|---|---|---|---|
| shipped | 26.5% | +5.8 | 1.10 | — |
| Collector +0.02 / fire | 25.7% | +5.0 | 1.94 | pick rate 5% → 13% (bigger rolls, same finish) |
| Cannibal meals ×2 | 26.3% | +5.7 | 1.10 | still never picked (0–0.7%) |
| Ringleader: forced ×1.5, also on Naturals | 26.0% | +5.3 | 1.49 | still ~1% picked |
| **Loner ×2 per empty** | **28.8%** | **+8.2** | 1.39 | the Lone Wolf, when it comes together, finishes 72% (n 50) |
| Palindrome ×3 | 26.0% | +5.3 | 1.11 | — |
| Streaker +0.2 / roll | 25.3% | +4.7 | 1.21 | — |
| all of them | 26.0% | +5.3 | 1.78 | — |

**Reading it:**
- **Power isn't the bottleneck for the late combos — availability is.** The Legendaries are offered about 150 times in 600 runs, cost 9× the max bet, and the late chasers almost never complete their combo (the Circus chaser: never). Making those pieces stronger moves nothing.
- **The one buff that bites is the Loner at ×2** (with dismissal). It's the only late piece you can build around from one card.
- **Recommendation:** take the **Loner ×2** (+2–3 points, a real "break it" moment for a committed player). Leave the others as shipped.
- **If you want late breakers to actually appear,** the lever is availability, not numbers:
  - bias the synergy card toward Epic / Legendary rail crew from Floor 5;
  - or open the Legendary gate earlier (marker 18 → 15 — that also affects the classic Legendaries);
  - or make the Cannibal / Ringleader cheaper than 9×.
  Each is a quick sim if you want it.
