# FB-043: Crew Synergies — "The Rail Is the Game" (Design)

**Status:** Brainstorm agreed 2026-10-18 — pending tuning (sim) and an implementation manifest.
**Supersedes:** `crew-expansion-brainstorm.md` and `crew-synergies-brainstorm.md` (2026-05-20). Those predate every boss redesign (FB-030–FB-040), the FB-041 economy and the current roster numbering; a few of their ideas are carried over here (the Roadie, the Loan Shark, the Martyr's spirit).

---

## 1. Summary

The 30 crew all watch the **dice**: "when a 6 shows, +Hype", "on a Point Hit, +cash". That keeps the game about craps outcomes. Balatro breaks out of poker hands early because its jokers watch **each other** — they copy, retrigger, convert and grow. This feature adds **22 crew (IDs 31–52) on top of the current 30** whose rules read the *rail*: the crew to their left, who fired this roll, what's empty, what types sit where. The aim is a game where, by Floor 3–4, the question isn't "will I hit my point?" but "what does my rail do when I hit it?" — and where players discover combos that "break" the table.

Decisions (2026-10-18): **add on top** (30 → 52), **keep the wacky ones** (the rule-breakers in §4.5 are in).

## 2. The model — Balatro's scoring is already ours

`FinalPayout = baseStakeReturned + floor((GrossProfit + additives) × hype × ∏multipliers)`

| Balatro | BattleCraps | Today's crew that touch it |
|---|---|---|
| Chips | **Cash** — profit + crew additives | Regular, Shark, Grinder, Even Keel … |
| +Mult | **Hype** | Holly, Intern, Lookout, Momentum … |
| ×Mult | **Multipliers** | The Whale (×1.2) — the only one |
| Joker interactions | — (only The Mimic) | ← this feature |

The new crew fill the empty column. They also give ×Mult a real home (today it's one Legendary), which is where Balatro's late-game scaling lives.

## 3. Rules of the rail (shared by every new crew member)

These are the definitions every new rule relies on. Keep them exact — combos live in the edge cases.

- **Order:** the cascade runs left → right (slot 1 → the last slot), each crew member seeing the turn as the crew before them left it (today's `resolveCascade`).
- **Neighbour:** the crew member in the **adjacent slot**. An empty slot is *not* skipped — an empty slot means no neighbour on that side. (This makes empty slots a real trade-off against the Loner.)
- **Fired:** a crew member *fired* this roll if they produced a cascade event (changed the turn). A retrigger or a copy counts as a fire *for the crew member doing it*.
- **Types:** each crew member has one of the existing categories — DICE, TABLE, PAYOUT, HYPE, WILDCARD. "Adds cash" = raised additives; "adds Hype" = raised hype; "adds a multiplier" = pushed one.
- **Trigger and effect are separate.** Every crew member — the 30 existing ones included — is split into `trigger(ctx)` ("would I fire?") and `apply(ctx)` ("what I do"). Copies, retriggers and forced fires use `apply`; the Ringleader forces `apply` without the trigger. This is the core engine change (§6).
- **Caps (anti-loop):** one crew member fires at most **3 times** a roll (own fire + retriggers + forced); a copy can copy a copy, **3 deep** at most; retriggers never retrigger a retrigger crew.
- **Bosses:** a charmed (Le Prix) or blacked-out (Emissary) crew member doesn't fire and doesn't count as having fired, but still **occupies the slot** — so it's still a neighbour and still breaks chains. Crew cash from any new crew member is crew cash for every boss rule (Hierophant escrow, Emissary lag, the Vig, the FB-041 taper). New multipliers are crew effects (lagged by the Emissary).
- **Scale:** cash numbers are in **× max bet** through `getCrewCashBaseCents` (FB-024/041) — never a raw % of the target. Hype numbers are post-FB-041 scale.

## 4. The 22 crew

Numbers are **starting values for the sim**, not final. Rarity → hire cost uses `RARITY_COST_MULTIPLIERS` (Starter 2× · Common 3× · Uncommon 4× · Rare 5× · Epic 7× · Legendary 9×). Three are **Starters** so the opening pub (Starter-only, FB-041) can teach synergy from the first run.

### 4.1 Neighbours — crew who watch the crew

| ID | Crew | Type | Rarity | Rule |
|---|---|---|---|---|
| 31 | **The Wingman** 🤝 | PAYOUT | Starter | When the crew to their **left adds Hype**, add cash: **0.3× max bet**. |
| 32 | **The Hype Man** 📣 | HYPE | Starter | When the crew to their **left adds cash**, **+0.2 Hype**. |
| 33 | **The Roadie** 🎸 | WILDCARD | Rare | **Fires the crew to their left again** (their `apply`, if they fired this roll). A retrigger. |
| 34 | **The Understudy** 🎭 | WILDCARD | Epic | **Copies the crew to their right**: if the right neighbour's trigger holds now, apply their effect first. (The Mimic looks back; the Understudy looks ahead.) |
| 35 | **The Bodyguard** 🛡️ | TABLE | Uncommon | Their neighbours **can't be charmed** (Le Prix picks someone else) and **keep firing through the Emissary's blackout** (still lagged). |
| 36 | **The Middle Child** 👶 | WILDCARD | Rare | Only with both neighbours: applies **each neighbour's effect at 50%** whenever that neighbour's trigger holds this roll. |

### 4.2 Converters — turn one resource into another

| ID | Crew | Type | Rarity | Rule |
|---|---|---|---|---|
| 37 | **The Fence** 💰 | PAYOUT | Rare | **Cashes out Hype:** every roll, Hype above **2.0×** becomes cash at **0.2× max bet per 0.1×**, and Hype drops to 2.0×. Banked cash can't bleed (the Commander) or reset (a 7-out). |
| 38 | **The Alchemist** ⚗️ | WILDCARD | Epic | **Turns cash into ×Mult:** removes the crew cash added before them this roll and adds a multiplier of **×(1 + 0.1 per max bet removed)**. |
| 39 | **The Arsonist** 🔥 | HYPE | Rare | **On a 7-out, burns the Hype:** the Hype lost to the reset (above 1.0×) becomes a one-shot **×(1 + lost ÷ 2)** on your next win. |
| 40 | **The Loan Shark** 🦈 | PAYOUT | Uncommon | **+1.5× max bet on every come-out**, all borrowed. When the marker clears, the debt is repaid **with 50% interest** from the bankroll. If you can't cover it, they take what's there **and leave the crew**. |

### 4.3 Scaling — crew who grow over the run (Balatro's "Ride the Bus")

| ID | Crew | Type | Rarity | Rule |
|---|---|---|---|---|
| 41 | **The Collector** 🗃️ | WILDCARD | Epic | Every time **another** crew member fires, permanently **+0.01×**. Applies **×(1 + stored)** to every winning payout. Never resets (it's sold with them). |
| 42 | **The Apprentice** 🧑‍🎓 | WILDCARD | Rare | Counts the **crew to their left's** fires. At **15**, they **graduate**: permanently become a copy of that crew member (same slot, same rarity as the original). |
| 43 | **The Streaker** 🏃 | WILDCARD | Uncommon | **+0.1×** for every roll in a row on which **3+ crew fired**; applies **×(1 + streak)** to wins. A quieter roll resets the streak. |
| 44 | **The Cannibal** 🍖 | WILDCARD | Legendary | **At a pub, you may feed them** the crew to their right: that crew member is gone, and the Cannibal **permanently carries their trigger and effect at ×1.5**. They can eat again at a later pub and keep everything they've eaten. |

### 4.4 Rail shape — the arrangement itself scores

| ID | Crew | Type | Rarity | Rule |
|---|---|---|---|---|
| 45 | **The Loner** 🐺 | WILDCARD | Epic | **×1.5 per empty slot** on wins. Empty slots include those from Board Seat / Cargo Hold — so the comps that add room *feed* them. |
| 46 | **The Union Rep** ✊ | HYPE | Starter | **+0.15 Hype for each other crew member who shares a type** with someone else on the rail (one pair = 2 members = +0.3). Every roll. |
| 47 | **The Anchor** ⚓ | TABLE | Rare | **Rightmost slot only:** if **every other slot fired** this roll (no empty slots), **double this roll's crew cash**. |
| 48 | **The Palindrome** 🔄 | WILDCARD | Epic | If the rail's types **read the same both ways** (empty counts as its own type — e.g. HYPE · PAYOUT · *Palindrome* · PAYOUT · HYPE, or empty · DICE · *Palindrome* · DICE · empty), **×2** on wins. |

### 4.5 Rule-breakers — stop playing craps (kept on purpose)

| ID | Crew | Type | Rarity | Rule |
|---|---|---|---|---|
| 49 | **The Ringleader** 🎪 | WILDCARD | Legendary | **On a Point Hit, every crew member fires**, whatever their trigger (`apply` forced; DICE crew and saves — Lefty, Floor Walker, Lucky Charm, the Martyr — aren't forced). |
| 50 | **The Insomniac** 🥱 | WILDCARD | Uncommon | **Every blank roll counts twice** for anything that counts rolls: the Bookkeeper, the Pressure Cooker, the Streaker… **and Sarge's clock.** (A trap in his room. Intended.) |
| 51 | **The Martyr** ⚰️ | TABLE | Rare | **Stops a 7-out by leaving the crew** — the roll becomes a blank and the shooter lives. Their neighbours **permanently fire 25% stronger**. Can't stop Sarge's TIME'S UP (like the other saves). |
| 52 | **The Scapegoat** 🐐 | TABLE | Uncommon | **Anything that picks a crew member picks them** (Le Prix's charm lands on them every time). While charmed or blacked out, they're paid **hazard pay: 0.5× max bet** a roll. |

## 5. Combos (what players should find)

| Name | Rail | What happens |
|---|---|---|
| **The Feedback Loop** | Holly → Wingman → Hype Man → Wingman → Roadie | A Point Hit runs the whole chain (Hype → cash → Hype → cash), and the Roadie fires the last Wingman again. The order *is* the build — swap two and it dies. |
| **The Bank** | Drunk Uncle · Lucky Charm · Union Rep · … · Fence | Hype piles up and the Fence cashes it every roll. Flips the Commander fight: his bleed can't touch banked cash. |
| **The Lone Wolf** | Loner + one strong crew member, everything else empty | ×1.5⁴ ≈ ×5 on 5 slots; Board Seat + Cargo Hold → ×1.5⁶ ≈ ×11. Spending the pub on *nothing* is a strategy. |
| **The Graduate** | Whale → Apprentice | Fifteen Whale fires later, two Whales. Or the Mechanic → Apprentice: a second Mechanic. |
| **The Glutton** | Cannibal ← the best crew you can find | A one-slot rail that carries three crew at ×1.5 each — and with the Loner, the rest of the rail stays empty on purpose. |
| **Burn It Down** | Hype crew + Arsonist + Lucky Charm | Build Hype, 7-out on purpose, carry it as a ×3 into the next win. The worst roll is the setup. |
| **The Circus** | Ringleader + four cash/Hype crew | Every Point Hit fires everyone. With a Roadie and the Collector it snowballs (the Collector counts every forced fire). |
| **The Fall Guy** | Scapegoat + Bodyguard (Le Prix's room) | Her charm always lands on the goat, the goat gets paid, the rest of the rail runs clean. |
| **The Long Shift** | Insomniac + Bookkeeper + Pressure Cooker + Streaker | Every blank counts twice — the counters tick at double speed. Just don't take it into Sarge's room. |
| **The Mirror Hall** | Understudy · Mimic · X · Middle Child · … | X fires up to four times (own + Understudy + Mimic + Middle Child at 50%) — capped at the copy depth (§3). |

**Boss puzzles** — the rail becomes the thing each boss attacks:
- **Le Prix:** a charm in the middle of the Feedback Loop **breaks the chain** (the charmed slot still blocks the neighbour). Bodyguard / Scapegoat are the answer.
- **The Emissary:** the whole engine lands a roll late; the blackout kills chains for 6 rolls — except the Bodyguard's neighbours.
- **The Hierophant:** Wingman / Loan Shark / Fence cash is escrowed until a win.
- **The Commander:** Hype builds bleed; the Fence and the Arsonist convert Hype before it decays.
- **Sarge:** the Insomniac's trap.
- **The Architect:** stacked rooms test whether a build survives everything at once.

## 6. Engine changes (smallest first)

1. **Trigger / effect split.** `CrewMember` gains `trigger(ctx, rail)` + `apply(ctx, rail)` (today's `execute` = `trigger ? apply : ctx`). All 30 existing crew are split with **no behaviour change** — the existing crew and cascade tests must pass untouched. The Mimic moves onto it.
2. **The rail is visible to crew.** `execute` / `apply` receive a read-only `RailView`: slot index, neighbours (left / right / null), each slot's type, the cascade events so far this roll, empty-slot count, slot capacity.
3. **Retriggers and forced fires** in `resolveCascade` (Roadie, Ringleader), with the §3 caps; events carry `retriggerOf` / `copyOf` so the client can draw them.
4. **Crew memory.** A per-crew-member `memory` object persisted in `runs.crew_slots` beside `cooldownState` (Collector's stored ×, Apprentice's count, Streaker's streak, Loan Shark's debt, Cannibal's stomach, Martyr's boost on neighbours). Survives markers; cleared when the crew member leaves.
5. **A post-cascade tally** (Collector / Streaker / Anchor count every fire of the roll) and **a pub hook** (feed the Cannibal, Loan Shark repayment at the clear, Apprentice graduation).
6. **Boss interplay:** Bodyguard / Scapegoat in Le Prix's charm pick (`pickEntryCharmSlot` + per-come-out charm) and the Emissary blackout; Insomniac in Sarge's clock (server `rolls.ts`, through `ruleOn`).

## 7. Presentation — the chain has to *read*

Synergy only feels good if the player sees it happen.
- **Links on the rail:** when a crew member fires because of a neighbour, a **spark jumps** from one portrait to the next; retriggers echo the portrait (a ghost flash); copies show the copied crew's face over the copier.
- **Each link lands in turn** with its own rising-pitch sound (the Balatro "chip-chip-chip"). Long chains speed up but stay readable (pacing feedback: hold each link long enough to register).
- **Memory on the portrait:** small counters — Collector ×1.37, Apprentice 9/15, Streaker ×0.4, Loan Shark −$1.2k, the Cannibal's stomach (tiny icons).
- **At the pub:** a draft card shows **"works with: Holly (slot 2)"** when it would interact with your rail; hovering a crew card highlights the slot it wants.
- **Tooltips** (`CrewPortrait`) explain the rule *in terms of the current rail* ("Left: Holly — fires on her Hype").

## 8. Unlocks

IDs 1–15 are unlock-gated, 16–30 Starters. The new ones: **Wingman, Hype Man, Union Rep are Starters** (on from the first run); the other 19 are unlocked by **playing with the rail** — each unlock teaches a combo. Starting suggestions:

| Crew | Unlock |
|---|---|
| Roadie | Have 4 crew fire on one roll |
| Understudy | Have The Mimic fire 25 times |
| Bodyguard | Clear Le Prix's room |
| Middle Child | Have both neighbours of slot 3 fire on 10 rolls |
| Fence | Reach 4.0× Hype |
| Alchemist | Earn 5× max bet of crew cash on one roll |
| Arsonist | 7-out at 3.0× Hype or more |
| Loan Shark | Clear a marker with less than $10 to spare |
| Collector | Have 100 crew fires in one run |
| Apprentice | Run the same crew member in the same slot for a whole floor |
| Streaker | 5 rolls in a row with 3+ crew firing |
| Cannibal | Fill every slot with crew of one type |
| Loner | Clear a marker with only one crew member |
| Anchor | Fire all 5 slots on one roll |
| Palindrome | Run a rail of 5 crew with only 2 types |
| Ringleader | Clear The Hierophant |
| Insomniac | Survive 12 rolls with one shooter |
| Martyr | Lose a shooter to a 7-out with Lefty on the rail |
| Scapegoat | Have the same crew member charmed 3 times in one Le Prix fight |

## 9. Open questions

1. **Selling crew at the pub** (Balatro-style). Combos get far stronger when you can rebuild the rail rather than only add. Strongly recommended alongside this — today's pub only hires.
2. **Finding the pieces:** with 52 crew, a 3-card draft rarely shows the piece you need. Options: a **paid re-roll** of the draft, or **one "synergy" card** per draft biased toward crew that interact with your rail.
3. **How broken is allowed?** Proposed: a **rare, hard-to-assemble** combo may break the game (Balatro's philosophy — that's the leaderboard story); a common one may not. Mixed crews stay the baseline best build (`feedback: mixed crews best`); synergy builds should clear at about the mixed rate with **higher variance and a higher ceiling**.
4. **The Loner + comps:** the Loner counts Board Seat / Cargo Hold's slots. ×11 with one crew member on 7 slots may need a cap (sim).
5. **The Ringleader and the Collector together** are the most likely runaway — sim it first.

## 10. Tuning plan (sim)

Extend `scripts/sim/gauntlet-economy-sim.mjs` (real engine) with:
- the new crew (once the engine supports them — the sim imports the shared crew),
- **rail strategies**: each named combo in §5 as a build that drafts toward its pieces, plus "random synergy" (drafts whatever interacts),
- metrics: clear rate per floor, whole-run rate, **variance** and **ceiling** (p95 peak bankroll), and how often each combo is actually assembled.

Targets: mixed baseline unchanged; each archetype within ~±10 pts of mixed on whole-run clear rate, with a visibly higher p95; no common combo above mixed by more than ~10 pts.

## 11. Rough phases (manifest to follow)

1. **Engine:** trigger / effect split for the 30 crew (no behaviour change), `RailView`, events visible — tests prove nothing moved.
2. **Engine:** retriggers / forced fires / copy caps, crew memory, post-cascade tally, pub hook.
3. **First wave + sim:** Neighbours + Converters (31–40).
4. **The chain on the rail:** sparks, echoes, link sounds, memory counters, pub "works with" hints.
5. **Second wave:** Scaling + Rail shape (41–48), the Cannibal's pub feed.
6. **The wacky ones:** Rule-breakers (49–52) and their boss interplay.
7. **Unlocks, copy, presets, docs:** `seed.ts` + `CrewPortrait` tooltips + `crew_framework.md` + help (`CrewAndBossesSection`) + Sal if needed; Dev presets per combo; full-run sim validation.
