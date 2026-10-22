# FB-043: Crew Synergies — "The Rail Is the Game" (Design)

**Status:** **Implemented locally 2026-10-22** (all 9 phases — manifest: `docs/manifests/implemented/fb-043-crew-synergies-manifest.md`; not yet pushed). Design agreed 2026-10-18; Phase 3 sim signed off 2026-10-18 (`docs/design/fb-043-sim-results.md`) — the numbers below are the shipped ones. Where the build differs from this design (decided during the phases) the manifest's per-phase notes say so: partners named only for seen pairings, NEW LINK, the Long Shift's signature, dev runs that report but never record, the three survival Legendaries parked.
**Supersedes:** `crew-expansion-brainstorm.md` and `crew-synergies-brainstorm.md` (2026-05-20). Those predate every boss redesign (FB-030–FB-040), the FB-041 economy and the current roster numbering; a few of their ideas are carried over here (the Roadie, the Loan Shark, the Martyr's spirit).

---

## 1. Summary

The 30 crew all watch the **dice**: "when a 6 shows, +Hype", "on a Point Hit, +cash". That keeps the game about craps outcomes. Balatro breaks out of poker hands early because its jokers watch **each other** — they copy, retrigger, convert and grow. This feature adds **22 crew (IDs 31–52) on top of the current 30** whose rules read the *rail*: the crew to their left, who fired this roll, what's empty, what types sit where. The aim is a game where, by Floor 3–4, the question isn't "will I hit my point?" but "what does my rail do when I hit it?" — and where players discover combos that "break" the table.

It also adds:
- **The Combo Book** — the named combos are **discoverable**: hidden until you pull one off, then recorded beside the crew roster (§9).
- **Buy Another Round** — pay to re-draw the pub's draft, at a price that climbs every time in one visit (§8).
- **Signature unlock entrances and barks** for every new crew member (§11–12).

## 2. Decisions

| # | Question | Decision (2026-10-18) |
|---|---|---|
| 1 | Replace the roster or add? | **Add on top** — 30 → 52. |
| 2 | The wacky rule-breakers? | **Keep them** (§4.5). |
| 3 | Selling crew at the pub? | **No.** Rebuilding the rail = **replacing** a crew member with a new hire (today's pub). |
| 4 | Finding the pieces | **Buy Another Round** — a paid re-draw of the draft; the price climbs with every round bought in one visit (§8). |
| 5 | How broken is allowed? | **Truly breaking combos are rare and late:** their key pieces are Epic / Legendary and only appear in the draft from Floor 4 / Floor 6 (§5.6). |
| 6 | The Loner's ceiling, the Ringleader + Collector runaway | **Sim first** — decide caps on evidence (§13). |
| 7 | Combos | **Unlockable and discoverable** in the same screen as the crew roster (§9). |
| 8 | Sim sign-off (2026-10-18) | The Phase 3 numbers: Wingman 0.4, Hype Man 0.35, the Alchemist wins only ×0.5, the Anchor per fire, Scapegoat hazard pay 0.1; rounds 0.5× ×2 and not at the opening pub; no caps on the Loner or the Collector. |
| 9 | Finding the pieces (sim: combos almost never came together) | **A synergy card in every draft** (§8.1): one card that works with your rail. |
| 10 | The Lone Wolf without selling | **Dismissal** (§8.2): let a crew member go at the pub, for nothing back. |
| 11 | Late combos that break | **Sim the late buffs** (Collector, Cannibal, Ringleader, Loner, Palindrome, Streaker) — results in `fb-043-sim-results.md` §Late buffs. |

## 3. The model — Balatro's scoring is already ours

`FinalPayout = baseStakeReturned + floor((GrossProfit + additives) × hype × ∏multipliers)`

| Balatro | BattleCraps | Today's crew that touch it |
|---|---|---|
| Chips | **Cash** — profit + crew additives | Regular, Shark, Grinder, Even Keel … |
| +Mult | **Hype** | Holly, Intern, Lookout, Momentum … |
| ×Mult | **Multipliers** | The Whale (×1.2) — the only one |
| Joker interactions | — (only The Mimic) | ← this feature |

The new crew fill the empty column, and give ×Mult a real home (today it's one Legendary) — where Balatro's late-game scaling lives.

## 4. Rules of the rail (shared by every new crew member)

Combos live in the edge cases, so these are exact.

- **Order:** the cascade runs left → right (slot 1 → the last slot), each crew member seeing the turn as the crew before them left it (today's `resolveCascade`).
- **Neighbour:** the crew member in the **adjacent slot**. An empty slot is *not* skipped — it means no neighbour on that side (a real trade-off against the Loner).
- **Fired:** a crew member *fired* this roll if they produced a cascade event (changed the turn). A retrigger or a copy counts as a fire *for the crew member doing it*.
- **Types:** the existing categories — DICE, TABLE, PAYOUT, HYPE, WILDCARD. "Adds cash" = raised additives; "adds Hype" = raised hype; "adds a multiplier" = pushed one.
- **Trigger and effect are separate.** Every crew member — the 30 existing ones too — is split into `trigger(ctx)` ("would I fire?") and `apply(ctx)` ("what I do"). Copies, retriggers and forced fires use `apply`; the Ringleader forces `apply` without the trigger (§7).
- **Caps (anti-loop):** one crew member fires at most **3 times** a roll (own fire + retriggers + forced); a copy can copy a copy, **3 deep** at most; retriggers never retrigger a retrigger crew.
- **Bosses:** a charmed (Le Prix) or blacked-out (Emissary) crew member doesn't fire and doesn't count as having fired, but still **occupies the slot** — so it's still a neighbour and still breaks chains. New crew cash is crew cash for every boss rule (Hierophant escrow, Emissary lag, the Vig, the FB-041 taper); new multipliers are crew effects (lagged by the Emissary).
- **Rebuilding:** no selling — you rebuild by **hiring over** a slot at the pub (the old crew member leaves). Memory (§7.4) leaves with them.
- **Scale:** cash in **× max bet** through `getCrewCashBaseCents` (FB-024/041) — never a raw % of the target. Hype at post-FB-041 scale.

## 5. The 22 crew

Numbers are **starting values for the sim**, not final. Hire cost = `RARITY_COST_MULTIPLIERS` × max bet (Starter 2× · Common 3× · Uncommon 4× · Rare 5× · Epic 7× · Legendary 9×). **From** = the first floor whose pubs can draft them (§5.6). Three are **Starters** so the opening pub (Starter-only, FB-041) teaches synergy from the first run.

### 5.1 Neighbours — crew who watch the crew

| ID | Crew | Type | Rarity | From | Rule |
|---|---|---|---|---|---|
| 31 | **The Wingman** 🤝 | PAYOUT | Starter | F1 | When the crew to their **left adds Hype**, add cash: **0.4× max bet**. |
| 32 | **The Hype Man** 📣 | HYPE | Starter | F1 | When the crew to their **left adds cash**, **+0.35 Hype**. |
| 33 | **The Roadie** 🎸 | WILDCARD | Rare | F2 | **Fires the crew to their left again** (their `apply`, if they fired this roll). A retrigger. |
| 34 | **The Understudy** 🎭 | WILDCARD | Epic | F4 | **Copies the crew to their right**: if the right neighbour's trigger holds now, apply their effect first. (The Mimic looks back; the Understudy looks ahead.) |
| 35 | **The Bodyguard** 🛡️ | TABLE | Uncommon | F2 | Their neighbours **can't be charmed** (Le Prix picks someone else) and **keep firing through the Emissary's blackout** (still lagged). |
| 36 | **The Middle Child** 👶 | WILDCARD | Rare | F2 | Only with both neighbours: applies **each neighbour's effect at 50%** whenever that neighbour's trigger holds this roll. |

### 5.2 Converters — turn one resource into another

| ID | Crew | Type | Rarity | From | Rule |
|---|---|---|---|---|---|
| 37 | **The Fence** 💰 | PAYOUT | Rare | F2 | **Cashes out Hype:** every roll, Hype above **2.0×** becomes cash at **0.2× max bet per 0.1×**, and Hype drops to 2.0×. Banked cash can't bleed (the Commander) or reset (a 7-out). |
| 38 | **The Alchemist** ⚗️ | WILDCARD | Epic | F4 | **Turns cash into ×Mult — on a winning roll:** removes the crew cash added before them this roll and adds **×(1 + 0.5 per max bet removed)**. *(Sim: every roll destroyed the cash on rolls that pay nothing.)* |
| 39 | **The Arsonist** 🔥 | HYPE | Rare | F2 | **On a 7-out, burns the Hype:** the Hype lost to the reset (above 1.0×) becomes a one-shot **×(1 + lost ÷ 2)** on your next win. |
| 40 | **The Loan Shark** 🦈 | PAYOUT | Uncommon | F2 | **+1.5× max bet on every come-out**, all borrowed. When the marker clears, the debt is repaid **with 50% interest** from the bankroll. If you can't cover it, they take what's there **and leave the crew**. |

### 5.3 Scaling — crew who grow over the run (Balatro's "Ride the Bus")

| ID | Crew | Type | Rarity | From | Rule |
|---|---|---|---|---|---|
| 41 | **The Collector** 🗃️ | WILDCARD | Epic | F4 | Every time **another** crew member fires, permanently **+0.01×**. Applies **×(1 + stored)** to every winning payout. Never resets while they're on the rail. |
| 42 | **The Apprentice** 🧑‍🎓 | WILDCARD | Rare | F2 | Counts the **crew to their left's** fires. At **15** they **graduate**: permanently become a copy of that crew member (same slot). |
| 43 | **The Streaker** 🏃 | WILDCARD | Uncommon | F2 | **+0.1×** for every roll in a row on which **3+ crew fired**; applies **×(1 + streak)** to wins. A quieter roll resets it. |
| 44 | **The Cannibal** 🍖 | WILDCARD | Legendary | F6 | **At a pub, you may feed them** the crew to their right: that crew member is gone, and the Cannibal **permanently carries their trigger and effect at ×1.5**. They can eat again at later pubs and keep everything. |

### 5.4 Rail shape — the arrangement itself scores

| ID | Crew | Type | Rarity | From | Rule |
|---|---|---|---|---|---|
| 45 | **The Loner** 🐺 | WILDCARD | Epic | F4 | **×1.5 per empty slot** on wins. Empty slots include Board Seat / Cargo Hold's — the comps that add room *feed* them. (The rail tops out at 5 slots, so one crew member + four empties = ×5.06; cap: sim, §13.) |
| 46 | **The Union Rep** ✊ | HYPE | Starter | F1 | **+0.05 Hype for each crew member who shares a type** with someone else on the rail (one pair = +0.10). Every roll. *(Cut from +0.15 in Phase 2 — it fires every roll, so it compounds over a shooter.)* |
| 47 | **The Anchor** ⚓ | TABLE | Rare | F2 | **Rightmost slot only:** **+50% of this roll's crew cash for each other crew member who fired**. *(Sim: "everybody fired" almost never happened.)* |
| 48 | **The Palindrome** 🔄 | WILDCARD | Epic | F4 | If the rail's types **read the same both ways** (empty counts as its own type — HYPE · PAYOUT · *Palindrome* · PAYOUT · HYPE, or empty · DICE · *Palindrome* · DICE · empty), **×2** on wins. |

### 5.5 Rule-breakers — stop playing craps (kept on purpose)

| ID | Crew | Type | Rarity | From | Rule |
|---|---|---|---|---|---|
| 49 | **The Ringleader** 🎪 | WILDCARD | Legendary | F6 | **On a Point Hit, every crew member fires**, whatever their trigger (`apply` forced; DICE crew and saves — Lefty, Floor Walker, Lucky Charm, the Martyr — aren't forced). |
| 50 | **The Insomniac** 🥱 | WILDCARD | Uncommon | F2 | **Every blank roll counts twice** for anything that counts rolls: the Bookkeeper, the Pressure Cooker, the Streaker… **and Sarge's clock.** (A trap in his room. Intended.) |
| 51 | **The Martyr** ⚰️ | TABLE | Rare | F2 | **Stops a 7-out by leaving the crew** — the roll becomes a blank, the shooter lives. Their neighbours **permanently fire 25% stronger**. Can't stop Sarge's TIME'S UP (like the other saves). |
| 52 | **The Scapegoat** 🐐 | TABLE | Uncommon | F2 | **Anything that picks a crew member picks them** (Le Prix's charm lands on them every time). While charmed or blacked out, they're paid **hazard pay: 0.1× max bet** a roll. *(Sim: 0.5× cleared Le Prix 100%.)* |

### 5.6 Rare and late: where the game breaks

The combos that can truly break the table hang on **five Epic pieces** — Understudy, Alchemist, Collector, Loner, Palindrome — and **two Legendaries** — the Ringleader and the Cannibal. The draft's existing rarity gate (`pubDraft.ts`) already holds Epics until marker 13 (Floor 5) and Legendaries until marker 19 (Floor 7); `minFloor` (Floor 4 / 6) is a safety net under it and gates the Rares / Uncommons to Floor 2. On top of that they're unlock-gated (§10), so a new player meets them only after real play. Floors 1–3 are built from Starters, Uncommons and Rares: chains that **help**, not break. The sim (§13) confirms the early pieces don't break anything on their own and sets the late caps.

## 6. Combos (the Combo Book entries)

Each combo has a **signature** the server can detect on a roll (§9). The book lists them by name; their pieces stay hidden until discovered.

| # | Combo | Pieces (typical rail) | What happens | Signature (discovered when…) | Tier |
|---|---|---|---|---|---|
| 1 | **The Feedback Loop** | Hype crew → Wingman → Hype Man → Wingman | Hype → cash → Hype → cash; the order *is* the build — swap two and it dies. | **3 links** fire in one roll, each because of the crew to their left | Early |
| 2 | **The Bank** | Hype crew … → Fence | Hype piles up, the Fence cashes it every roll. Flips the Commander fight. | The Fence cashes **1.0× Hype or more** in one roll | Early |
| 3 | **Burn It Down** | Hype crew + Arsonist (+ Lucky Charm) | Build Hype, 7-out, carry it as ×3 into the next win. The worst roll is the setup. | An Arsonist multiplier of **×2 or more** lands on a win | Early |
| 4 | **The Fall Guy** | Scapegoat + Bodyguard, in Le Prix's room | Her charm always lands on the goat; the goat gets paid; the rail runs clean. | The Scapegoat is paid hazard pay **3 times** in one fight | Early |
| 5 | **The Long Shift** | Insomniac + Bookkeeper / Pressure Cooker | Every blank counts twice — the counters tick at double speed. Not in Sarge's room. | A double-ticked count **fires the Pressure Cooker** | Early |
| 6 | **The Graduate** | Whale (or any star) → Apprentice | Fifteen fires later, two of them. | An Apprentice **graduates** | Mid |
| 7 | **The Mirror Hall** | Understudy · Mimic · X · Middle Child | X's effect lands up to four times (capped by copy depth). | One crew member's effect applied **3+ times** in one roll | Late |
| 8 | **The Lone Wolf** | Loner + one strong crew member, the rest empty | ×1.5 per empty slot — spending a pub on *nothing* is a strategy. | The Loner pays **×3.375 or more** (3+ empties) on a win | Late |
| 9 | **The Glutton** | Cannibal ← the best crew you find | One slot carrying three crew at ×1.5 each. | The Cannibal fires carrying **2+ crew** | Late |
| 10 | **The Circus** | Ringleader + four cash/Hype crew | Every Point Hit fires everyone; with a Roadie and the Collector it snowballs. | The Ringleader forces **4+ crew** on one Point Hit | Late |
| 11 | **Full House** | Five crew, every slot firing, Anchor last | The whole rail fires and the Anchor doubles it. | The Anchor doubles, with **5+ crew** | Mid |
| 12–14 | ***Secret combos*** *(hidden)* | — | A few entries show only "???" and a riddle until found — e.g. *two Whales on one rail* (via the Apprentice), *a Palindrome rail of only Starters*, *the Martyr saving the last shooter at a boss*. | — | Any |

Tier = when its pieces can first be drafted (§5.6). The number of secret entries is decided with the copy; the book shows "11 / 14 discovered".

**Boss puzzles** — the rail becomes the thing each boss attacks:
- **Le Prix:** a charm in the middle of the Feedback Loop **breaks the chain** (the charmed slot still blocks the neighbour). Bodyguard / Scapegoat are the answer.
- **The Emissary:** the whole engine lands a roll late; the blackout kills chains for 6 rolls — except the Bodyguard's neighbours.
- **The Hierophant:** Wingman / Loan Shark / Fence cash is escrowed until a win.
- **The Commander:** Hype builds bleed; the Fence and the Arsonist convert Hype before it decays.
- **Sarge:** the Insomniac's trap.
- **The Architect:** stacked rooms test whether a build survives everything at once.

### 4.1 Rules settled in the engine (Phase 2)

- **The Roadie** never retriggers a DICE crew member (a second re-roll would undo a save) or another retrigger crew member.
- **Never copied** (`UNCOPYABLE_IDS`): the Martyr (a copy would save the shooter with nobody leaving), the Apprentice, the Cannibal, the Ringleader, the Bodyguard, the Insomniac, the Scapegoat.
- **Never forced by the Ringleader** (`UNFORCED_IDS`, plus every DICE crew member): saves (Lefty, Floor Walker, Lucky Charm, Mathlete, Martyr), copiers / retriggers (Mimic, Roadie, Understudy, Middle Child), passives (Mechanic, Old Pro, Bodyguard, Insomniac, Scapegoat, Apprentice) and rail-shape rules (Loner, Union Rep, Anchor, Palindrome). Only crew whose own trigger *doesn't* hold are forced.
- **Inedible** (the Cannibal): anything not plain cash / Hype / multiplier — DICE crew, the lists above, and crew whose power is their memory (Collector, Streaker, Arsonist, Loan Shark).
- **Copies** never spend the copier (except the Mimic's KI-085 rule) and never write anyone's memory or rail; a part-copy (the Middle Child's 50%) carries only the numbers.
- **A copy runs from the copier's seat** — its trigger sees the copier's neighbours (the Mimic's existing behaviour).
- **The Bodyguard** guards regardless of their own state; the Bodyguards themselves can be charmed; if every filled slot is guarded, Le Prix charms anyone. **The Scapegoat** beats the Bodyguard (if there's a goat, it's the goat).
- **The blackout** benches the crew instead of emptying their seats (behaviour for the classic crew unchanged — no fires, cooldowns frozen).
- **The Insomniac** doubles blanks for the shooter's roll count, the blank streak (the Pressure Cooker), Sarge's clock (his fight and his Architect room) and the Bookkeeper; a Poseidon-blocked come-out still counts once. Benched (charmed / dark), they don't count.
- **The Martyr's blank** keeps every bet up (a 7 isn't a hardway number) and cancels any stake refund already made that roll.
- **Memory** is integers only (cents, hundredths, counts): Collector `hundredths`, Apprentice `of` / `count`, Streaker `streak`, Arsonist `burn` (hundredths), Loan Shark `debt` (cents), Cannibal `eaten` (IDs), and `boost` (percent, the Martyr's neighbours).

## 7. Engine changes (smallest first)

1. **Trigger / effect split.** `CrewMember` gains `trigger(ctx, rail)` + `apply(ctx, rail)` (today's `execute` = `trigger ? apply : ctx`). All 30 existing crew are split with **no behaviour change** — the existing crew and cascade tests must pass untouched. The Mimic moves onto it.
2. **The rail is visible to crew.** `trigger` / `apply` receive a read-only `RailView`: slot index, neighbours (left / right / null), each slot's type, the cascade events so far this roll, empty-slot count, slot capacity.
3. **Retriggers and forced fires** in `resolveCascade` (Roadie, Ringleader), with the §4 caps; events carry `retriggerOf` / `copyOf` / `becauseOf` (the slot whose fire caused this one) so the client can draw links and the server can detect combos.
4. **Crew memory.** A per-crew-member `memory` object in `runs.crew_slots` beside `cooldownState` (Collector's ×, Apprentice's count, Streaker's streak, Loan Shark's debt, Cannibal's stomach, Martyr's boost on neighbours). Survives markers; gone when the crew member leaves.
5. **A post-cascade tally** (Collector / Streaker / Anchor count the roll's fires; **combo signatures** are checked here) and **pub hooks** (feed the Cannibal, Loan Shark repayment at the clear, Apprentice graduation).
6. **`minFloor`** on crew definitions, honoured by the draft (`GET /runs/:id/pub-draft` and Buy Another Round).
7. **Boss interplay:** Bodyguard / Scapegoat in Le Prix's charm pick (`pickEntryCharmSlot` + the per-come-out charm) and the Emissary blackout; Insomniac in Sarge's clock (`rolls.ts`, through `ruleOn`).

## 8. Buy Another Round (the pub re-draw)

- **What:** a button under the pub draft — **BUY ANOTHER ROUND · $X**. Pays $X from the bankroll and re-draws the draft.
- **Price (signed off):** **0.5× the max bet, then ×2 each round** (0.5× · 1× · 2×), at most **3 a visit**, resetting at the next pub; on the same base as hire costs (the cleared marker's max bet). Sim: at 1× ×2 buying rounds made every player worse (rounds ate 25–30% of pub spending); at 0.5× ×2 they're about break-even for a good player — a choice, not a trap.
- **What changes:** the draft's cards are re-drawn under the same rules (Starter-only at a run's first pub; `minFloor`; unlocks). **A guaranteed unlock card stays put** — only the other cards re-draw.
- **The saved draft stays sacred (KI-080/081):** `GET /runs/:id/pub-draft` still never re-rolls. The re-draw is its own paid `POST /runs/:id/pub-draft/round`, which charges, replaces the saved draft and increments `runs.pub_rounds_bought` (reset with the draft on recruit / skip / dev jump). Validated server-side: price, bankroll.
- **The opening pub:** **no rounds.** Sim: a round there spends the $40 you need to clear Floor 1.
- **Dev runs:** work the same.
- **The moment:** the bartender slides a fresh round down the bar; the old cards are swept off, new ones dealt in (a glass clink, a pour). The price ticks up on the button. Non-blocking, ~0.8 s.

### 8.1 The synergy card (signed off 2026-10-18)

The sim found the named combos almost never came together: with 2-card drafts after marker 2 and the rarity gate, even a player chasing the Feedback Loop completed it in 0.4% of runs. So **one card in every draft works with your rail**:
- **Works with** is a shared relation (`crew/synergy.ts` — `worksWith`, `pickSynergyCard`): A works with B if either feeds on the other — the Wingman on anything that adds Hype, the Hype Man / Anchor / Alchemist on anything that adds cash, the Roadie / Understudy / Middle Child / Mimic on anything copyable, the Insomniac on the roll counters, the Cannibal on what it can eat, and so on. Rail-shape and boss-counter crew (Loner, Palindrome, Bodyguard, Scapegoat, Martyr) feed on no one in particular.
- **The draft:** one card is drawn from the pool's crew who work with someone seated (same rules as every card — rarity gate, `minFloor`, unlocks, Starter-only first pubs); the rest are random. Nobody to work with (an empty rail, the opening pub) → all random. The synergy card is marked on the pub with a ★ SYNERGY frame — **a tease, no partner names** (decided 2026-10-21: working out who it plays off and where to seat them is the fun, and naming every pair would empty the Combo Book). A card names its partners (**WORKS WITH: Holly**) only for pairings the player has already seen fire (Phase 7). The first time a pairing fires, its spark on the rail shows a small **NEW LINK** tag — the moment it's recorded and the pub starts naming that partner.
- **Buy Another Round** re-draws it too.

### 8.2 Dismissal (signed off 2026-10-18 — already in the game)

**It already existed:** the pub rail's hold-to-fire ✕ (`DELETE /runs/:id/crew/:slot`, `routes/crew.ts`) lets a crew member go at any time but game over, for nothing back. (Found in Phase 4: the Phase 3 sim's "no dismissal" rows were the hypothetical; the "on" rows are the real game.) FB-043 adds one rule: **firing a Loan Shark you owe collects first** (debt + interest, as at a clear; can't pay → they take what's there) — otherwise borrowing and firing them before the clear would dodge the debt. The original note: The Lone Wolf needs it: without it the only way to keep seats empty is never to fill them, and the sim's Lone Wolf finished 2%; with it, 18–20%. Any number, any pub (not mid-marker). Their memory goes with them. (A Loan Shark's debt is always collected at the clear, before the pub, so dismissing them can't dodge it.)

## 9. The Combo Book (discovery)

**Where:** the same screen that shows the locked and unlocked crew — How to Play → **Crew & Bosses** (`CrewAndBossesSection`, from `GET /crew-roster`). A third group after the Starter and unlockable crew: **COMBOS · 3 / 14 DISCOVERED**.

- **Undiscovered:** the combo's **name** and a **riddle hint** ("Some crew only listen to whoever's on their left.") — no pieces shown. Secret entries show "???" and a riddle only.
- **Discovered:** the name, its pieces (portraits — still redacted if you haven't unlocked them), what it does, the floor and run you found it on, and your **best** (e.g. the biggest roll it produced).
- **Discovered when:** its **signature** (§6) fires on a real roll — checked in the post-cascade tally on the server. Per player, permanent, across runs: `users.discovered_combos` (jsonb: id → { at, runId, markerIndex, bestCents }). **Dev runs don't discover** (like unlocks — `isDevRun`).
- **On the table — COMBO DISCOVERED:** the first time, the chain's portraits light in turn, the combo's name **stamps across the rail**, with a sting (the link sound resolving into a chord). Non-blocking, ~2 s. Later fires of a known combo just flash the name small over the rail.
- **Socket:** `combos:discovered` (mirrors `unlocks:granted`); the roster endpoint returns the book.
- **Discoveries unlock crew** — combos are part of the unlock path (§10): the Feedback Loop unlocks the Roadie, the Graduate unlocks the Cannibal, five discoveries unlock the Ringleader.

## 10. Unlocks for the new crew

Today's system (`apps/api/src/lib/unlocks.ts`, FB-012): cross-run totals, per-run counters (`perRunUnlockCounters`), one-time flags, per-cascade events, with progress shown in the roster. The new crew use the same kinds, plus **combo discoveries**. Rules:
- **Achievable before you have the crew** — no unlock needs the crew member it unlocks (or a crew member unlocked only after it).
- **Each unlock teaches** — doing the unlock is a taste of the crew member's idea.
- **Late pieces unlock late** — the Epics and Legendaries need floor progress or discoveries.

| ID | Crew | Unlock | Kind |
|---|---|---|---|
| 31 | Wingman | — (Starter) | — |
| 32 | Hype Man | — (Starter) | — |
| 33 | Roadie | **Discover the Feedback Loop** (Starters can build it) | Combo |
| 34 | Understudy | Have The Mimic fire **25** times | Cross-run total |
| 35 | Bodyguard | **Clear Mme. Le Prix** without her charm landing on the same crew member twice | Run event |
| 36 | Middle Child | Both neighbours of the **centre slot** fire on one roll, **10** times in one run | Per-run counter |
| 37 | Fence | Reach **4.0× Hype** | One-time |
| 38 | Alchemist | Earn **5× max bet** of crew cash on one roll | One-time |
| 39 | Arsonist | Seven-out at **3.0× Hype** or more | One-time |
| 40 | Loan Shark | Clear a marker after dropping below **10% of its target** | One-time |
| 41 | Collector | **100** crew fires in one run | Per-run counter |
| 42 | Apprentice | Keep one crew member in the same slot for **a whole floor** | Per-run event |
| 43 | Streaker | **5** rolls in a row with 3+ crew firing | Per-run counter |
| 44 | Cannibal | **Discover the Graduate** | Combo |
| 45 | Loner | Clear a **boss** with **2 or fewer** crew (Lucky Charm already owns "solo + clear a marker") | Run event |
| 46 | Union Rep | — (Starter) | — |
| 47 | Anchor | Every slot fires on one roll (5+ crew), **3** times | Cross-run total |
| 48 | Palindrome | Clear a marker with a rail whose types read the same both ways | Run event |
| 49 | Ringleader | **Discover 5 combos** | Combo |
| 50 | Insomniac | Survive **12 rolls** with one shooter | One-time |
| 51 | Martyr | Have Lefty save **10** shooters | Cross-run total |
| 52 | Scapegoat | The same crew member charmed **3** times in one Le Prix fight | Run event |

Each shows **progress** in the roster where it's a count (existing `unlockProgress` / `unlockThreshold`). The FB-041 rule stands: a run's first pub is Starter-only; guaranteed unlocks queue for the next pub. **And (Phase 8) a rail crew member unlocked before their earliest floor stays queued until it** — late pieces arrive late even when unlocked early. Implemented in `apps/api/src/lib/railUnlocks.ts`.

## 11. Signature entrances (the unlock moment)

Today every unlock gets the same `UnlockModal` (drops in, screen-shake, "Got It"). The new crew each get a **signature entrance** — the crew version of the boss moments. A shared kit (portrait + one prop + one sound + their line), ~2.5 s, then the existing card. The two Legendaries get a full ~5 s version.

| Crew | Entrance |
|---|---|
| Wingman 🤝 | Slides in from the right and fist-bumps an empty portrait to their left — it lights up. |
| Hype Man 📣 | Grabs a mic; the crowd swells on every word of "MAKE SOME NOISE!" |
| Roadie 🎸 | Wheels in an amp, plugs a cable into the portrait to their left — feedback squeal, the portrait flashes twice. |
| Understudy 🎭 | A curtain parts; they're wearing a mask of someone else — it drops away. |
| Bodyguard 🛡️ | Earpiece, sunglasses; steps in front of the portrait beside them and a heart (Le Prix's) bounces off. |
| Middle Child 👶 | Squeezes between two portraits that won't move over. |
| Fence 💰 | Opens a coat lined with flaming Hype meters; one turns into a stack of bills. |
| Alchemist ⚗️ | A flask bubbles; coins drop in and come out as a glowing "×". |
| Arsonist 🔥 | Strikes a match, lets it fall — the meter burns down to 1.0× and the ash glows into a "×3". |
| Loan Shark 🦈 | A fin circles across the screen; a contract slaps down: **SIGN HERE** (interest in the small print). |
| Collector 🗃️ | A display case slams shut over a row of pinned portraits. |
| Apprentice 🧑‍🎓 | Copies notes from the portrait to their left, then puts on the same hat. |
| Streaker 🏃 | A blur runs across the screen; a **CENSORED** bar chases them and loses. |
| Cannibal 🍖 *(Legendary)* | Lights dim; a portrait on the rail gets one big bite taken out of it; a satisfied "…delicious." Full-length. |
| Loner 🐺 | Everything fades out except one spotlit portrait; a howl. |
| Union Rep ✊ | Pickets in with an **ON STRIKE** sign; flips it: **UNION**. |
| Anchor ⚓ | An anchor drops into the last slot with a deep thud and a screen-shake. |
| Palindrome 🔄 | Their entrance plays — then plays backwards, perfectly ("racecar"). |
| Ringleader 🎪 *(Legendary)* | A big top rises over the table, a spotlight, a drumroll: "LADIES AND GENTLEMEN…" — every portrait on the rail flashes at once. Full-length. |
| Insomniac 🥱 | Darkness; two eyes open; a clock ticks twice as fast. |
| Martyr ⚰️ | A halo; they step in front of a falling 7 — it shatters. A candle stays lit in their slot. |
| Scapegoat 🐐 | A goat wanders on; a **BLAME** sticker slaps onto them; they chew it. |

**Hiring** (every new crew member, every time) gets a small echo of it as they land on the rail (~1 s): the Anchor's thud, the Shark's fin, the Loner's spotlight. Pacing per the board-transition rule — the entrance holds long enough to read.

## 12. Barks

Today one line per crew member (`CrewPortrait` `BARK_LINES`). The new crew have a **fire bark** plus **moment barks**, and the neighbour crew **name who they reacted to** (`{left}` / `{right}` = that crew member's short name).

| Crew | Fire bark | Moment barks |
|---|---|---|
| Wingman | "Got you, {left}!" | — |
| Hype Man | "{left}'s paying! MAKE NOISE!" | — |
| Roadie | "One more time!" | — |
| Understudy | "I know {right}'s lines." | — |
| Bodyguard | "Not on my watch." | Charm deflected: "Hands off." |
| Middle Child | "What about ME?" | — |
| Fence | "I know a guy." | — |
| Alchemist | "Gold into more gold." | — |
| Arsonist | "Let it burn." | Multiplier lands: "Told you." |
| Loan Shark | "Take it. Take it all." | Collects: "Pay up." · Can't pay: "We're done here." (leaves) |
| Collector | "Mine now." | Every ×0.25 milestone: "×1.50. Lovely." |
| Apprentice | "Taking notes." | Graduates: "I'm you now." |
| Streaker | "Don't stop!" | Streak breaks: "…cold." |
| Cannibal | "Mm." | Eats: "Delicious." |
| Loner | "Better alone." | — |
| Union Rep | "Solidarity!" | — |
| Anchor | "Everybody pulled." | — |
| Palindrome | "Same both ways." | — |
| Ringleader | "EVERYBODY UP!" | — |
| Insomniac | "Still awake." | — |
| Martyr | — | Saves: "Go on without me." |
| Scapegoat | "Baa." | Charmed: "Always me." |

**Chain pacing:** in a long chain every link flashes, but barks thin out — the first and last links bark; a discovered combo shows its name instead of barks.

## 13. Sim first (gates everything player-facing)

The new crew are built in the shared engine **before** they appear anywhere a player can see them (not seeded, not in drafts), so the sim runs on the real code. Extend `scripts/sim/gauntlet-economy-sim.mjs` with:
- the new crew + `minFloor`, Buy Another Round (price curve as a parameter), and **rail strategies**: each named combo as a build that drafts toward its pieces (buying rounds when a piece is missing), plus "random synergy" (drafts whatever interacts with the rail),
- metrics: clear rate per floor and whole-run, **variance** and **ceiling** (p95 peak bankroll), how often each combo is assembled and on which floor, rounds bought per pub.

**Questions the sim answers before anything ships:**
1. **The Loner's ceiling** — ×1.5 per empty slot (the rail is at most 5 slots, so ×5.06 with one crew member): cap it or change the rate?
2. **Ringleader + Collector** (+ Roadie) — the likeliest runaway: does it break the game only late, and how hard?
3. **Buy Another Round's price** — does 1×, ×2 each round stop over-rolling without making it useless? At the opening pub?
4. **Early pieces don't break anything:** Floors 1–3 synergy builds stay near the mixed baseline.

**Targets:** the mixed baseline stays the best general build (`feedback: mixed crews best`); each archetype within ~±10 pts of mixed on whole-run clear rate, with a visibly higher ceiling; **only late combos** (Tier Late, §6) may run away, and only when assembled.

## 14. Rough phases (manifest to follow)

1. **Engine:** the trigger / effect split for the 30 crew (no behaviour change), `RailView`, cause links on events — tests prove nothing moved.
2. **Engine:** retriggers / forced fires / copy caps, crew memory, post-cascade tally, pub hooks, `minFloor`; the 22 crew in shared (not seeded or drafted).
3. **Sim:** rail strategies + Buy Another Round in the economy sim; tune; decide the Loner / Ringleader caps and the round price on evidence. **Gate: you sign off the numbers.**
4. **Buy Another Round** (endpoint, column, the pub button and moment) + the first wave in the draft (Neighbours + Converters, 31–40), seed + tooltips.
5. **The chain on the rail:** sparks, echoes, link sounds, memory counters, chain bark pacing. (Pub "works with" names moved to Phase 7 — shown only for discovered pairings.)
6. **Second wave + the wacky ones:** Scaling, Rail shape, Rule-breakers (41–52), the Cannibal's pub feed, boss interplay.
7. **The Combo Book:** signatures, `users.discovered_combos`, `combos:discovered`, COMBO DISCOVERED on the table, the third group in Crew & Bosses.
8. **Unlocks + signature entrances + barks** for all 22.
9. **Copy, presets, docs:** `seed.ts` + `CrewPortrait` tooltips + `crew_framework.md` + help + Sal if needed; Dev presets per combo (and a "discover" preview in the Dev Panel); a full-run sim validation.
