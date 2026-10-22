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

> **Correction (Phase 4):** dismissal was already in the game (the pub's hold-to-fire ✕, any time). The "dismissal on" rows below are the real game; "off" was a hypothetical.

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

---

## Addendum II (2026-10-19) — the late-game breakers

**Question:** can availability (and power) make late combos actually *break* a run? Raw output: `scripts/sim/baselines/fb-043/breakers.md`, `breakers-recommended.md`.

**Setup:** synergy card and dismissal on; smart players n = 800, chasers n = 1,500.
- **A — late synergy card:** from Floor 5 the synergy card prefers Epic / Legendary rail crew.
- **B — earlier gates:** Epics after marker 9 (was 12), Legendaries after 15 (was 18). This moves the classic Legendaries too.
- **C — cheaper late rail crew:** Epic rail crew at 5× the max bet (was 7×), Legendary at 6× (was 9×).
- **"Lift"** is survivorship-corrected: the finish rate of runs where a late combo fired, minus the finish rate of *all* runs that reached the same marker.

| Levers | Classic smart | All-52 smart | Late combo fired | Lift when it fired | p95 late best roll ÷ target | Late pick rates (Ringleader · Cannibal · Collector · Loner · Understudy) |
|---|---|---|---|---|---|---|
| shipped | 21.6% | **27.9%** | 1.1% | −2 (n 9) | 1.20 | 1.0 · 0.8 · 5.3 · 1.2 · 2.9% |
| A | 21.6% | 23.1% | 0.9% | −4 | 0.93 | 0.6 · 0.2 · 3.3 · 0.0 · 2.4% |
| B | 18.3% | 24.8% | 0.4% | +18 (n 4) | 0.88 | 0.3 · 0.0 · 3.4 · 1.1 · 2.5% |
| C | 21.6% | 26.0% | 0.6% | −4 | 1.04 | 5.6 · 1.1 · 12.2 · 0.0 · 8.9% |
| A + B + C | 18.3% | 22.9% | 2.1% | −8 (n 20) | 1.25 | 5.2 · 0.8 · 11.3 · 3.0 · 7.4% |
| A + B + C + Loner ×2 | 18.3% | 23.4% | 2.8% | −7 (n 34) | 1.85 | 4.2 · 0.6 · 11.1 · 7.0 · 7.8% |
| A + B + C + every late buff | 18.3% | 25.3% | 5.5% | +6 (n 60) | **6.08** | 13.0 · 1.3 · 22.4 · 5.4 · 15.9% |
| C + every late buff | 21.6% | 23.8% | 1.4% | −5 (n 19) | 1.98 | 17.2 · 3.0 · 24.7 · 5.2 · 9.5% |

**Findings:**
- **Nothing breaks a run.** Even with every lever and every buff, a late combo comes together in about 5% of a strong player's runs. Those runs finish only about 6 points better than other runs that got as deep.
- **The finish rate never rises above shipped.** Several levers cost 3–5 points: they make the late pieces more attractive, the player takes them, and they aren't better than the crew they replace.
- **What the buffs do buy is spectacle.** With everything on, the biggest late rolls reach **6×** the marker's target (from 1.2×), and the late pieces get picked 3–13× more often — at no gain in survival.
- **Why:** a run dies by losing shooters at a boss. Combos only add money, and a huge roll just clears a marker sooner. In this game, money can't "break" a run.

**Recommendation:** ship as is (the Phase 3 sign-off). Don't take A, B, C or the late buffs.
- If you want late combos that *break* the run, they have to touch **survival** — shooters, saves, boss rules — not payouts. For example:
  - the Ringleader also forcing saves;
  - the Cannibal able to eat a save crew member;
  - a late Legendary that bends a boss rule.
  That's a design change, worth its own brainstorm.
- If you want the late game to *feel* broken (the Balatro numbers), the late buffs deliver huge rolls at a small, measurable cost to win rate. That's a taste call — and the cost would want re-checking at 1,500+ runs.

---

## Addendum III (2026-10-19) — the survival Legendaries

**Built (hidden, engine only):**
- **The Getaway Driver (53):** a 7-out escapes when 3+ crew fired before them.
- **The Bail Bondsman (54):** keeps a shooter for bail of 1× the max bet, doubling within a marker.
- **The Fixer (55):** each Point Hit takes the next boss roll off.
- **The Ringleader, reworked:** on a 7-out, every save on the rail fires, even a spent one.
- **The Cannibal, reworked:** can eat a save; the save fires once per shooter.

The sim models the server's escape, bail and per-boss "roll off". The smart player now values a shooter at 4 max bets. Raw output: `survival.md`, `survival-tune.md`, `from-f7.md`.

### The assumptions

| Assumption | Result |
|---|---|
| A1 — each alone ≈ par | ✅ each sits just below par (a seat that doesn't earn) |
| A2 — assembled ≈ ×2 the chance of finishing from where it fires | **Only the Ringleader rework.** The others fall short, even redesigned (below). |
| A3 — rare and late | ✅ (too): in whole runs a survival combo comes together in 0.1–0.4% of runs; the smart player picks the pieces 0–1% of the time. |
| A5 — the Fixer bends each boss | ❌ +0–3 points a boss at 1 roll off; +0–10 at 3 |
| A6 — saves | Ringleader + Lefty saves **83%** of 7-outs; Ringleader + Getaway + Mirror + Lucky Charm + Floor Walker **100%** (immortal against shooter loss) |

### Planted at Floor 7 — finish the gauntlet from there (n = 3,000 each)

| Rail | Finish from F7 | × par |
|---|---|---|
| par (Doorman · Ace · Handicapper · Momentum) | 55.1% | ×1.00 |
| **Ringleader + Lefty in an earning rail** | **90.9%** | **×1.65** |
| **Ringleader saves** (Lefty · Lucky Charm · Ringleader · Floor Walker) | **88.8%** | **×1.61** |
| Cannibal (ate Lefty) + Ringleader | 56.2% | ×1.02 |
| Escape Artist (Getaway needs 2 fires, an escape blocks the Architect's room) | 54.9% | ×1.00 |
| Getaway, as designed / tuned / on Hype ≥ 2.5 | 38–44% | ×0.7–0.8 |
| Fixer, as designed / 3 a fire / rest of the shooter | 21–46% | ×0.4–0.8 |
| Bail, as designed / 0.25× flat / last shooter only | 23–51% | ×0.4–0.9 |

**Reading it:**
- **Survival only breaks a run when it doesn't cost earning seats.** From Floor 7 money is the binding constraint (the crew-cash taper), so a seat that only protects has to protect almost every time.
  - **The Ringleader rework does:** about 83% of 7-outs saved, from two seats. It nearly doubles the run (×1.65 from a 55% start — the most possible is ×1.8).
  - **The Getaway Driver** needs crew who fire on 7s, who earn little. The Escape Artist never loses a shooter and still dies broke (17 escapes a run).
  - **The Fixer and the Roadie** are two seats that earn nothing; one roll (or even a whole shooter) off a boss rule doesn't pay for them.
  - **Bail** keeps you in fights that keep getting worse (the Architect's rooms) while draining the bankroll.
- **Immortality isn't winning.** Escapes are still 7-outs: the Architect keeps building rooms and the Executive's PIP still ends the run.

**Recommendation:**
- **Keep the Ringleader rework** — it's the survival breaker, late and rare (a Legendary plus Lefty, an unlock-gated Epic).
- **Keep the Cannibal rework** — neutral, but it gives the Cannibal a reason to exist.
- **Cut the Getaway Driver, the Bail Bondsman and the Fixer** — no variant tested beats a Starter in its seat. If you want them back, they'd need to **earn as well as protect** (e.g. the Fixer adds crew cash on the rolls it fixes); that's a fresh design pass.

## Addendum (2026-10-21) — the Roadie replays from the neighbour's own seat

**Bug (found playtesting Phase 5):** the Roadie re-fired its left neighbour through the copy routine, which runs an ability *as if from the copier's seat*. Seat-reading crew (the Middle Child, the Understudy, the Alchemist; Phase 6's Anchor / Loner / Union Rep / Palindrome) then read the wrong neighbours. On the Understudy · Shark · Middle Child · Roadie rail the re-fired Middle Child saw itself and an empty slot and did nothing; with Holly on the Roadie's right it copied itself and Holly. **Fix:** `CopyOptions.ownSeat` — the Roadie replays from the neighbour's seat; copies (Understudy, Mimic, Middle Child) stay seat-relative.

**Re-run** (seed 43, shipped tuning, `SIM_N` 1500 / smart 300; before and after on the same seed):
- **Unchanged byte for byte:** `solo`, `combos`, `early`, `edges` — no scripted rail puts the Roadie right of a seat-reading crew member. Golden master (classic 30) and the seeded economy sim also identical.
- **Changed — only the smart players' rows** (`headline`, `confirm`, `late`, `loner`, `circus`): the smart player scores options by replaying rails, so a few rail values moved, its picks moved, and the whole random path after them. The shifts are inside the sample noise and go both ways.
- **The sign-off still holds** — `confirm` (n = 1200, 95%): all-52 smart vs classic smart **+5.2 / +3.8 / +4.8** points (no rounds / shipped 0.5× rounds / 1× rounds), was +3.3 / +6.4 / +5.1. Headline full-greedy 25.3% (was 26.7%, ±5 at n = 300). Nothing breaks early.

## Addendum (2026-10-21) — an empty half-copy is no fire

**Bug (same playtest):** the cascade halved a copy's gains *before* checking whether the copy did anything — and halving always builds a new context — so a Middle Child half-copy of a neighbour who did nothing still counted as a fire: a spurious spark from that seat, and one of that ability's 3 runs a roll used up. **Fix:** the no-change check runs before the scaling.

**Re-run** (same seed and sizes as the Roadie addendum, before and after): **every mode identical** apart from the run-time line — the empty copies never changed a number in the sim, only the event record. The sign-off stands as above. (The copier preset moved to Understudy · Shark · Middle Child · Holly · Roadie, 5 seats: on the old rail the Shark ran out of its 3 runs before the Roadie's turn, by design.)


## Addendum (2026-10-22) — Phase 9 validation on the shipped game

Everything in Phases 4–8 on top of the signed-off numbers (the Roadie / empty-copy fixes, the Long Shift's signature, the second wave seeded, the unlocks). Runner: `scripts/sim/run-fb043-study.sh` → `scripts/sim/baselines/fb-043/final/`.

- **The rail crew still help, not break** — `confirm` (n = 1200, 95%): all-52 smart player vs the classic 30 **+5.2 / +3.8 / +4.8** points finish (no rounds / the shipped 0.5× rounds / 1× rounds) — inside the Phase 3 sign-off's +3–6. Headline: full-greedy 25.3% vs classic-greedy 16.7% (n = 300).
- **The classic game is untouched** — the FB-041 `validate` run (N = 4000, seed 7) is **byte-identical** on the build before FB-043 (`da0f556`) and on this one. (Every phase also kept the seed-7 N = 400 economy sim and the classic-crew golden master byte-identical.)
- **A pre-existing note, not FB-043:** the validate numbers are a little lower than the 2026-10-15 `post-fb-041/validate.txt` on the finish-from-Floor-5 rows (mixed ≈ 55–57% vs 62.6%; cash ≈ 39–40% vs 44.3%; whole-run cash ≈ 13% vs 16%). The pre-FB-043 build shows the same — the cause is FB-040 (the Architect's Convergence, sim-tuned to −19 to −24), which landed after that baseline. The reach-Floor-4 rows (no Architect) didn't move. Cash at the edge of its bands is worth a look in a later balance pass; it isn't part of FB-043.
