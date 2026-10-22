# Implementation Manifest: FB-043 Crew Synergies — "The Rail Is the Game"

**Design doc:** `docs/design/fb-043-crew-synergies-design.md`
**Status:** All 9 phases done locally (2026-10-22) — **not pushed**; in UAT (`docs/testing/fb-043-uat-test-plan.md`).

**Rules:**
- **Local only:** commit each phase locally; **nothing is pushed until Phase 9 is done and Mike signs off on the whole feature**.
- Each phase ends at a 🛑 gate. `npm run typecheck`, `npm run build`, `npm run test` (+ the API integration suite when the server changes) before a phase is done.
- After each phase: explicit test steps (Dev presets) + what to look for, **including a phone-width check** once anything is on screen.
- **Phase 3 is a sign-off gate:** no new crew reaches a draft until Mike approves the sim numbers.
- All crew / player references gender-neutral.

---

## Phase 1: The trigger / apply split (no behaviour change)
1. `CrewMember` gains optional `trigger(ctx, rail)` + `apply(ctx, rollDice, rail)`; `execute` stays (≡ `trigger ? apply : unchanged`).
2. All 30 crew split.
3. `RailView` (slot, neighbours, who fired so far, empty slots, capacity) built per slot by `resolveCascade`.
4. Cause links on events (`causeSlot`, the Mimic's `copyOfSlot`).
5. Proof nothing moved: existing tests untouched, a golden master of crew + cascade output, the seeded economy sim.

--- Implemented locally (2026-10-18):
- **Types:** `RailView` / `RailSlotView` / `RailFireView` and the optional `trigger` / `apply` on `CrewMember` (`types.ts`); `ExecuteResult.causeSlot`.
- **`crew/rail.ts`:** `runCrew()` (split → `trigger ? apply : unchanged`; otherwise `execute`; `this` stays the member), `SOLO_RAIL` (direct calls), `buildRailView()` (adjacent neighbours — an empty slot is not skipped; only the `unlockedSlots` active slots; `firedSoFar` is a snapshot).
- **The 30 crew:** split; every `execute` is `runCrew(this, …)`. Triggers have no side effects and roll no dice. The Drunk Uncle triggers on every roll (his 33% is rolled in `apply`, so a copy rolls his luck again); the Floor Walker's last-shooter rule, the Mathlete's missing bet and the Physics Prof's range are declines inside `apply`. The Mechanic, Mimic and Old Pro never trigger.
- **The cascade:** each slot fires through `runCrew` with its rail; the Mimic copies from its own seat (`copyOfSlot` = the copied slot); `causeSlot` passes through.
- **Exports:** `runCrew`, `SOLO_RAIL`, `buildRailView` and the rail types.
- **Tests:** `rail.test.ts` (16) — all 30 split; `execute ≡ trigger ? apply : unchanged` over 3,000 random turns; untriggered turns come back as the same object; passive crew never trigger; `runCrew` fallback + `this`; neighbours / ends / capacity / empties; the cascade's per-slot rail, snapshot, `firedSoFar`, Mimic's seat and `copyOfSlot`, `causeSlot`.
- **Proof:** 511 → 527 shared tests, 177 API integration, typecheck clean. Golden master (4,000 single fires + 3,000 five-slot cascades with a fixed dice stream, before vs after): **identical** apart from the new `copyOfSlot` on 45 Mimic copies. Seeded economy sim (`SIM_SEED=7 SIM_N=400`): **identical** output.
- **Found:** KI-085 — the Mimic goes silent for the rest of the run after copying a once-per-shooter save (Floor Walker / Lefty / Lucky Charm). Logged, not fixed (no behaviour change in this phase).
---

🛑 **Gate:** nothing to see in game — play a couple of normal runs to confirm crew behave exactly as before; decide the KI-085 fix.

## Phase 2: The engine for rail crew + the 22 crew (hidden)
1. Retriggers and forced fires in `resolveCascade` (Roadie, Ringleader) with the caps (3 fires per crew per roll, copy depth 3, no retrigger of a retrigger crew); events carry `retriggerOf`.
2. Crew memory: a per-crew-member `memory` object in `runs.crew_slots` (serialise / hydrate), gone when the crew member leaves.
3. The post-cascade tally (counts the roll's fires — Collector, Streaker, Anchor) and pub hooks (Cannibal feed, Loan Shark repayment at the clear, Apprentice graduation).
4. `minFloor` on crew definitions, honoured by the draft.
5. The 22 crew (IDs 31–52) in shared, unit-tested — **not seeded, not drafted**.
6. Boss interplay at engine level: Bodyguard / Scapegoat in Le Prix's charm pick and the Emissary blackout (blacked-out crew must still occupy their slot — today the blackout passes empty slots), Insomniac and Sarge's clock (through `ruleOn`).

--- Implemented locally (2026-10-18):
- **First, two fixes (own commit):** KI-085 — the Mimic is `per_shooter` (option b: a copied save is spent until the next shooter); KI-086 — the Mimic copying the Floor Walker refunded the Pass Line twice (found writing the KI-085 test; the refund now declines once the Pass Line is protected). Golden master moved in exactly one cascade (Floor Walker → Mimic); seeded sim unchanged. That became the Phase 2 baseline.
- **Types:** `CrewMemory` (integers only), `memory` / `minFloor` / `tally` / `benched` on `CrewMember`; `ExecuteResult.memory / signal / slotEffects`; `SlotEffect` (leave / become / `boostPct`); `FireGains` on each `RailFireView` (+ `copyOfSlot`, `forced`, `signal`); `RailView.benched` + `RailView.copy()`; `TurnContextFlags.martyrSaved`.
- **The cascade:** an internal fires list with gains (events to the client unchanged for the classic crew); `copy()` from the copier's seat with the caps (3 runs of one ability a roll, copies 3 deep, `UNCOPYABLE_IDS`, empty / benched / spent slots can't be copied); the Ringleader's forcing (Point Hit, forcible crew whose trigger doesn't hold, event `forced`); permanent `boost` on own fires; benched seats (Le Prix's charm or `CascadeOptions.benchedSlots`) keep their seat and run their `benched` hook; signals emit events; the post-cascade `tally`; `CascadeResult.slotEffects`. Visit order is exactly `slotOrder` when nothing is benched.
- **Shared helpers:** `crew/ids.ts` (IDs + the rule lists), `crew/registry.ts` (lazy — every template, `isDraftableOnFloor`), rail helpers (`crewCash`, `hasWin`, `gainsBetween`, `scaleGains`, `leftFires`, `cashSoFar`, `onRail`, `blankTicks`, `applySlotEffects`, `memNum` / `memList`), config `guardedSlots` / `charmCandidates` (now behind `pickEntryCharmSlot` and the come-out re-charm — same pick and RNG with neither crew member) / `blankTicksForSlots`, `advanceRuleCounter(…, blankTicks)`.
- **The 22 crew** (IDs 31–52, `crew/*.ts`), each with its starting numbers as named constants for the sim. Bookkeeper + Pressure Cooker read `blankTicks` (identical without the Insomniac). Union Rep cut to +0.05 per member (it fires every roll). Loan Shark: `collectLoanSharkDebts`; Cannibal: `feedCannibal` / `isEdible` (the pub endpoint is Phase 6).
- **Server (`rolls.ts`):** crew memory serialised / hydrated with the slot (`StoredCrewSlot.memory`; the API registry is now built from the shared one, so all 52 hydrate); the blackout benches (all but the Bodyguard's neighbours) instead of passing empty slots; the come-out charm uses `charmCandidates`; `rollBlankTicks` (the Insomniac, not benched) feeds Sarge's clock, his Architect room, `computeNextState` (shooter roll count, blank streak, the clock counter); slot effects applied to the saved crew; the Loan Sharks collect on a marker clear (receipt lines); `martyrSaved` on the payload. **Draft:** `isDraftableOnFloor` filters the pool by the coming floor.
- **Not yet visible anywhere:** not seeded, so not drafted and not usable in dev scenarios (those validate against `crew_definitions`) — Phase 4. The client doesn't yet read `slotEffects` / memory (a crew member leaving shows after the next run fetch) — Phases 5–6.
- **Tests:** shared 530 → 582 (`railCrew.test.ts`: every crew member, the rules of the rail, boss helpers, `minFloor`, the registry); API integration 177 → 187 (`railCrew.test.ts`: memory persists and hydrates, the Loan Shark at the clear (paid / defaulted), the Martyr's save + boosts, the Apprentice's graduation, the blackout with a Bodyguard, the Scapegoat with Le Prix (charm + hazard pay), the Insomniac on Sarge's clock and on the counters).
- **Proof:** golden master byte-identical to the post-fix baseline; seeded economy sim byte-identical to before FB-043; typecheck + build clean.
---

🛑 **Gate:** unit tests for every new crew member and rule of the rail; existing behaviour still identical (golden master, seeded sim).

## Phase 3: The sim (sign-off gate)
1. The economy sim models the new crew, `minFloor`, Buy Another Round (price curve as a parameter) and rail strategies (each named combo as a draft plan + "random synergy").
2. Metrics: clear rate per floor / whole run, variance, ceiling (p95 peak bankroll), how often and where each combo assembles, rounds bought per pub.
3. Answer: the Loner's ceiling; Ringleader + Collector (+ Roadie); Buy Another Round's price (incl. the opening pub); early pieces stay near the mixed baseline.
4. Tune; write up the numbers.

--- Implemented locally (2026-10-18):
- **`scripts/sim/crew-synergy-sim.mjs`** (modes headline / early / rounds / loner / circus / combos / tune / tune2 / edges / solo / confirm). It covers:
  - the real engine with all 52 crew and every boss as `rolls.ts` runs them;
  - a real pub: the draft size, the Starter-only first pubs, the `pubDraft.ts` rarity gate plus `minFloor`, hire costs, replacing seated crew, the Cannibal's feed, Buy Another Round;
  - server details: the Insomniac's ticks, the blank streak reset, per-shooter resets, the Old Pro's 15%, the blackout as benched seats, charm candidates, the Martyr, the Apprentice, the Loan Shark's collection;
  - players: smart (rail evaluation on common random numbers, money-aware), combo chasers, casual, and the economy-sim controls;
  - instrumentation: combo signatures, pick rates, best-roll buckets.
  Study runner `scripts/sim/run-fb043-study.sh`; raw output in `scripts/sim/baselines/fb-043/`.
- **Shared:** `crew/tuning.ts` (`RAIL_CREW_TUNING` — every rail-crew number in one table the crew read at call time; frozen `DEFAULT_RAIL_CREW_TUNING`; `resetRailCrewTuning`; the sim's knobs, never written by the app), plus rule variants behind switches, both off by default: the Alchemist `winsOnly`, and the Anchor `mode: 'each'`. Shared tests 582 → 587.
- **Proof:** golden master byte-identical, seeded economy sim byte-identical, API integration 187.
- **Results:** `docs/design/fb-043-sim-results.md` — the proposed tuning (Wingman 0.4, Hype Man 0.35, the Alchemist wins-only ×0.5, the Anchor per-fire +0.5, Scapegoat hazard pay 0.1, rounds at 0.5× ×2 and not at the opening pub) and five decisions: combo findability, breaking late combos, dismissal for the Lone Wolf, `minFloor` vs the rarity gate, and the existing roster's weak stars.
---

--- Sign-off (2026-10-18): the proposed tuning is now the shipped default (`DEFAULT_RAIL_CREW_TUNING`: Wingman 0.4, Hype Man 0.35, Alchemist ×0.5, Anchor +0.5 per fire, Scapegoat 0.1); the Alchemist wins-only and Anchor per-fire rules permanent (switches removed); the Ringleader got sim knobs (forcedScale / alsoNaturals, defaults off). **Added: the synergy card and dismissal** (design §8.1–8.2; shared `crew/synergy.ts` — `worksWith`, `worksWithSeated`, `pickSynergyCard`). Simmed both and the late buffs (`features.md`, `late.md`; results addendum): features on → all-52 smart 26.5% vs 20.7%; the late buffs barely move anything except the Loner ×2 (+2–3 pts) — availability, not power, limits late combos. Shared tests 592; golden master and seeded economy sim identical; API integration 187. ---

🛑 **Gate:** Mike signs off the numbers and caps. ✅ (2026-10-18)

## Phase 4: Buy Another Round + the first wave in the draft
1. `POST /runs/:id/pub-draft/round` (charges 0.5× max bet ×2 per round, ≤ 3 a visit, none at the opening pub; re-draws the non-guaranteed cards, saves the draft) + `runs.pub_rounds_bought` (reset with the draft). `GET /runs/:id/pub-draft` still never re-rolls.
1b. **The synergy card** in every draft (`pickSynergyCard` over the gated pool; the rest random; none when nobody's seated) — marked ★ SYNERGY on the card (no partner names — see Phase 7). Rounds re-draw it too.
1c. **Dismissal:** `POST /runs/:id/crew/dismiss` (TRANSITION only, any number; no money back; memory goes) + a DISMISS control on the pub's rail.
2. The pub button + price + the fresh-round moment.
3. Seed + `CrewPortrait` tooltips for IDs 31–40; they enter the draft (the three Starters too).

--- Implemented locally (2026-10-19):
- **Cut first:** the survival Legendaries (Getaway Driver, Bail Bondsman, Fixer — IDs 53–55) are **parked** (`PARKED_IDS`: in the engine, never seeded / drafted; the sim skips them) to workshop later. The Ringleader and Cannibal reworks stay.
- **Buy Another Round:**
  - shared `getRoundPriceCents` / `MAX_ROUNDS_PER_PUB` (0.5× the cleared marker's max bet, ×2 a round, ≤ 3, null at the opening pub);
  - `POST /runs/:id/pub-draft/round`: refuses at the opening pub, past 3 rounds, or when it'd leave less than the next table's min bet; keeps the guaranteed cards; optimistic lock;
  - the round count lives in the saved draft (`StoredPubDraft.rounds`), so it resets with the draft — no new column. `GET /pub-draft` still never re-rolls.
- **The synergy card:** `drawFill` puts `pickSynergyCard` first (`StoredPubDraft.synergyId`); every draft entry carries `isSynergy` + `worksWith` (seated crew IDs — the hint). `pubDraft.ts` refactored around a shared `loadPubContext` (the GET and the round draw the same way); parked crew filtered out.
- **Dismissal:** already existed (the pub's hold-to-fire ✕, `DELETE /runs/:id/crew/:slot`). Added: firing a Loan Shark you owe collects first (`collectLoanSharkDebts`; the response carries `bankrollCents` / `loanCollectedCents`; the store updates the bankroll).
- **The first wave in the game:**
  - `seed.ts` seeds IDs 31–40 (brief / detailed / unlock copy; rarity from the crew file; the Wingman and Hype Man are Starters, so they're in every Starter-only pub);
  - `CrewPortrait`: tooltips (the Wingman and Loan Shark as live cash amounts; every number read from `RAIL_CREW_TUNING`), barks, emoji.
  - **The unlock conditions arrive in Phase 8**, so until then the non-Starters (33–40) are only draftable for an account that has them unlocked (Dev Panel → account unlocks).
- **Client:**
  - store `pubRounds` / `pubRoundSeq` / `buyRound()`;
  - `PubScreen`: a gold ★ SYNERGY frame (WORKS WITH names were built, then hidden on 2026-10-21 — discovery is the fun; they return in Phase 7 for found pairings), the 🍺 BUY ANOTHER ROUND · $X (n LEFT) button (BAR'S CLOSED when out; hidden at the opening pub), the fresh-round moment (cards dealt in one after another, "🍺 ANOTHER ROUND!", the `playRoundPour` pour + clink).
- **Dev presets (+5 → 42):** Feedback core; pub — synergy card + rounds (transition entry); Loan Shark; Fence + Arsonist; Understudy · Shark · Middle Child · Roadie.
- **Tests:** API integration 187 → 197 (`pubPhase4.test.ts`: the synergy card + hint, no partner → no synergy card, the round price ladder and the closed bar, a round re-draws and refresh keeps it, hiring from a re-drawn draft, no rounds at the opening pub, the min-bet guard, needs the draft first, firing a Loan Shark collects / leaves quietly); the test app now registers the crew routes. Shared 606.
- **Proof:** golden master byte-identical, seeded economy sim byte-identical, typecheck + build clean.
---

🛑 **Gate:** pub presets — buy rounds, price climbs and resets, refresh keeps the draft; hire the first wave.

## Phase 5: The chain on the rail
1. Links: a spark from the causing portrait to the next; retrigger echoes; copies show the copied face.
2. Link sounds (rising per link); chain pacing.
3. Memory counters on portraits.
4. ~~Pub "works with" hints~~ → moved to Phase 7 (names only once discovered).
5. Chain bark pacing (first + last link; combo name instead once discovered).

--- Implemented locally (2026-10-21):
- **The chain, read once** — shared `crew/chain.ts` `describeChain(events, { crewAt })`: per fire, where the link came from (`from` seats), its kind (`cause` — reacted to a neighbour · `echo` — the Roadie's re-fire · `copy` — the Understudy / Mimic / Middle Child · `forced` — the Ringleader · `feed` — the Fence fed by the last Hype fire, the Alchemist by every cash fire), its `step` (1 + the step it came from), its chain and size, whether it barks, its `flashMs`. No engine change — it reads the events' `causeSlot` / `copyOfSlot(s)` / `forced`. The classic 30 never link, so they look and time exactly as before.
- **The client:** the store re-reads the pending cascade with `describeChain` as each `cascade:trigger` arrives (so the last link knows it's last) and puts it on `QueuedCascadeEvent.chain`.
  - `ChainSparks` (in the rail's box): a spark arcs from the source seat to the firing portrait, coloured by kind (gold cause · violet echo, the source rings twice · cyan dashed copy · green feed · red forced), a burst on arrival, **CHAIN ×N** from the second link (below the portrait — the bark owns the space above). Reduced motion: the trail without the travelling spark.
  - **Copies wear the copied face** while they flash (the Middle Child both faces), the copier's own small in the corner.
  - **Link notes** (`playChainLink(step, kind)`): a plucked note climbing the pentatonic per link; echo repeats, copy shimmers, feed rings a coin, forced thumps.
  - **Pacing:** links flash 600 / 600 / 480 / 400 / 340 ms by step; **barks thin out** — a chain of 3+ barks only on its first and last fire (`selectActiveBark`).
  - **Memory badges** (`lib/crewMemoryBadge.ts`, from the slot's `memory` — now typed on the client's `StoredCrewSlot`): the Loan Shark's −$owed (with interest), the Arsonist's 🔥×stored, the Collector's ×, the Apprentice's n/15, the Streaker's n🔥, the Cannibal's 🍖n; a Martyr's +n% boost top-left. Pops on change.
- **Not here:** neighbour names in barks ("Got you, {left}!") are Phase 8; COMBO DISCOVERED / NEW LINK are Phase 7 (they hang off this spark).
- **Dev presets (+2 → 44):** The Feedback Loop (Lookout · Wingman · Hype Man · Wingman — Starters); The Bank (Holly · Momentum · Fence · Arsonist, Hype 3.0×).
- **Tests:** shared 606 → 622 (`chain.test.ts` — describeChain over real cascades: the Feedback Loop's steps / one chain / thinned barks / quicker flashes, the classic crew never link, the Roadie's echo, the Understudy's copy-first, the Middle Child's two sparks, the Fence's and Alchemist's feeds, benched and forced fires). API 197.
- **Proof:** golden master byte-identical, seeded economy sim byte-identical, typecheck + build clean.
---

🛑 **Gate:** Feedback Loop / Bank presets — the chain reads at full speed and on a phone.

## Phase 6: Second wave + the wacky ones
1. Seed + tooltips for IDs 41–52; into the draft (honouring `minFloor`).
2. The Cannibal's pub feed (UI + endpoint); the Loan Shark's collection at the clear; the Apprentice's graduation; the Martyr's exit.
3. Boss interplay end to end (Le Prix, the Emissary, Sarge).

--- Implemented locally (2026-10-21):
- **Fixed first (found playtesting Phase 5, own commits):** the Roadie replays its neighbour from the neighbour's own seat (`CopyOptions.ownSeat`); an empty half-copy is no fire (no-change check before scaling). Both sims re-run before/after on one seed — sign-off holds (`fb-043-sim-results.md` addenda). The copier preset became Understudy · Shark · Middle Child · Holly · Roadie.
- **The second wave in the game:** `seed.ts` seeds 41–52 (brief / detailed / unlock copy — the unlock conditions arrive in Phase 8; the Union Rep is a **Starter**, so they join every Starter-only pub, the opening pub included — 18 Starters now). `CrewPortrait`: tooltips (numbers from `RAIL_CREW_TUNING`), barks, emoji. The draft already honours `minFloor` and parks 53–55.
- **The rail reaches the client (a bug from Phase 2):** the roll never sent the crew as saved, so the client's rail only caught up on a reload or at the pub — cooldown bars, Phase 5's memory badges, and Phase 6's leaving / graduating crew all stale. Now the socket payload carries `crewSlots` and the HTTP path reads `run.crewSlots`; the store **holds** them (`heldRail`) while the roll's cascade animates and applies them when the queue drains (a Martyr's seat empties after their flash). The classic crew's cooldown bars now move during play too.
- **The rail's moments:** the roll carries `railChanges` (`left` / `became` / `boosted` / `collected`, from the slot effects and the Loan Shark's collection); `RailMoments` plays them over the seats once the rail catches up — the Martyr's ⚰️ "Go on without me." (bell) with +25% off each neighbour, the Apprentice's "I'm you now." (ding), the Loan Shark's "Pay up." −$X / "We're done here." (ka-ching).
- **The Cannibal's pub feed:** `POST /runs/:id/crew/:slot/feed` (shared `feedCannibal`) — at the pub only (409), after the draft opens (409), one meal a visit (`StoredPubDraft.fed`, kept through Buy Another Round; 422), edible crew only (422). `pubRounds.cannibalFed` on the draft / round responses. `PubScreen`: 🍖 FEED THE CANNIBAL · {NAME} under the crew row, a second tap confirms ("EAT {NAME} FOR GOOD? TAP AGAIN" / NO), then "Delicious.".
- **Dev:** `DevScenario.crewMemory` (memory by slot — the dev route stores it; the builder carries it from a preset). **Presets +16 → 60:** one per second-wave crew member (Collector ×1.40, Apprentice 14/15, Streaker 4 in, feed the Cannibal, Cannibal carrying two, Loner + Whale, Union Rep, Anchor, Palindrome, Ringleader, Insomniac + counters, Martyr) and each boss interplay (Le Prix vs the Scapegoat, vs the Bodyguard; the Emissary's blackout vs Bodyguard + Scapegoat; Sarge's clock vs the Insomniac).
- **Tests:** API 197 → 208 (`railPhase6.test.ts`: railChanges for the Martyr / Apprentice / Loan Shark and none on an ordinary roll; the feed — eats for good, once a visit through a round, pub-only / draft-first / edible-only, the meal fires from the Cannibal's seat; Le Prix never charms the Bodyguard's neighbours; the Ringleader forces a missed trigger — never a Dice crew member; `dev.test.ts`: crewMemory). Shared 625 → 641 (the presets).
- **Proof:** golden master byte-identical, seeded economy sim byte-identical, typecheck + build clean.
---

🛑 **Gate:** presets for each new crew member and each boss interplay.

## Phase 7: The Combo Book
1. Signatures checked in the post-cascade tally; `users.discovered_combos`; `combos:discovered` socket; dev runs don't discover.
2. COMBO DISCOVERED on the table; known combos flash their name.
3. The third group in How to Play → Crew & Bosses (riddles, secrets, discovered details, "n / 14").
4. **Tease, then reveal, at the pub** (decided 2026-10-21): the ★ SYNERGY frame stays as the tease with no names; a card names its partners ("WORKS WITH: HOLLY", and which side to seat them) only for **pairings the player has seen fire on their own rail** — record seen pairings alongside `discovered_combos` (`users.seen_pairings` or equivalent; dev runs don't record). The server keeps sending `worksWith`; the pub filters it to seen pairings. Pairs the reveal with the Combo Book: finding it is the reward, the name is the reminder.
5. **NEW LINK on the rail** (decided 2026-10-21): the first time a pairing fires for this player, its Phase 5 spark carries a small **NEW LINK** tag and a slightly bigger link note — smaller than COMBO DISCOVERED, never blocks play. It's the moment that pairing is recorded as seen (item 4), so the player knows the pub will name that partner from now on. The server flags new pairings on the roll payload (it owns the seen-pairings record); dev runs never show it.

--- Implemented locally (2026-10-21):
- **The book** — shared `crew/combos.ts`: `COMBOS` (14: 11 named + 3 secrets — **Two Whales** (an Apprentice graduates into a second Whale), **Home-Grown** (the Palindrome pays on an all-Starter rail), **Last Rites** (the Martyr saves your last shooter in a boss fight)), each with a riddle, what it does and its pieces; `detectCombos` — the Phase 3 sim's signatures, read from the roll's events against its starting turn (no engine change). **The Long Shift's signature changed:** the sim's (a streak of exactly 3, then a double tick) almost never happens — with the Insomniac seated the streak runs 0 → 2 → 4 — so it's now "the Pressure Cooker releases on a double-ticked blank" (three blanks instead of five); the sim's check was changed to match (reporting only). The Fall Guy counts across the fight (`runs.combo_progress`).
- **Pairings:** `pairingsFired` — each chain link (`describeChain`) pairs the firing crew member with where it came from (`pairKey`, unordered; never with themself). `seatHint` (`synergy.ts`) — where a card sits relative to a partner (right-of / left-of / beside / after / before).
- **Server:** migration `0012_fb043_combo_book` (+ startup block): `users.discovered_combos` (id → at / runId / markerIndex / bestCents), `users.seen_pairings`, `runs.combo_progress`. Every roll runs the signatures and the pairings; the roll payload carries `combos: [{ id, first }]` and each new pairing's event `newLink: true` (first fire only). **Dev runs report against the account but never record** (so a preset can be replayed); real runs record discoveries (best roll keeps climbing) and pairings. (The design's separate `combos:discovered` socket event wasn't needed — the roll payload carries it, like `railChanges`.) The pub's entries carry `knownWith` (seen partners + seat). `GET /crew-roster` returns the book — an undiscovered entry sends only its riddle (a secret no name).
- **Dev account:** `POST /dev/account/combos` (discoverAll / seeAllPairings / reset) + Dev Panel → Account → Combo Book. Also fixed: the unlock endpoint took ≤ 30 crew — there are 34 gated now (→ 60).
- **Client:** `ComboStamp` (after the cascade, with the rail's moments): first time ★ COMBO DISCOVERED ★ + the name stamped across the rail, a shine, `playComboStamp` (the link run resolving into a chord); known — the name small, a quiet chord; several play in turn. `ChainSparks`: NEW LINK under the portrait (with CHAIN ×N), a bigger burst, a brighter note. `PubScreen`: WORKS WITH: HOLLY · SEAT TO THEIR RIGHT (several: HOLLY (RIGHT) · SHARK (AFTER)) for seen pairings only. How to Play → Crew & Bosses → **COMBOS · n / 14 DISCOVERED** (riddles, SECRET, pieces — locked crew stay 🔒 — what it does, where found, best roll); a first discovery refetches it.
- **Not done (left for Phase 8 / 9):** the design's "the chain's portraits light in turn" (a shine sweeps the rail instead) and "a known combo shows its name instead of the chain's barks" (the name plays after the cascade; barks unchanged).
- **Presets (+6 → 66):** Burn It Down, the Circus, Full House, and the three secrets; the rest are discovered from earlier presets (checked: every combo discovers on the roll its preset describes). **Fixed:** the Feedback Loop preset had 3 seats (marker 3's default) — the second Wingman was dropped; the copier preset had no point up, so its Point Hit couldn't happen.
- **Tests:** shared 641 → 667 (`combos.test.ts`: every signature on real cascades, pairings, seat hints), API 208 → 218 (`comboBook.test.ts`: first vs known, dev runs don't record, NEW LINK once, a repeated pairing in one roll new once, the Fall Guy across three rolls, the pub names only seen pairings with the seat, the book hides undiscovered details, the dev endpoint); the test app registers the roster route.
- **Proof:** golden master byte-identical, seeded economy sim byte-identical, typecheck + build clean.
---

🛑 **Gate:** discover each combo from its preset; a first-time pairing shows NEW LINK once (not again), and the pub then names that partner; the book on desktop + phone.

## Phase 8: Unlocks, signature entrances, barks
1. The 19 unlock conditions (`unlocks.ts`, with progress) incl. combo-discovery unlocks.
2. Signature entrances for the 22 (shared kit; the two Legendaries full-length) + the hire flourish.
3. Fire + moment barks (neighbour names).

--- Implemented locally (2026-10-22):
- **The 19 unlock conditions** — `apps/api/src/lib/railUnlocks.ts` (`evaluateRailUnlocks`, pure): exactly design §10. evaluateUnlocks() calls it with the run before the roll and the player's Combo Book (this roll's discoveries included); its per-run state is `perRunUnlockCounters.rail` (fires, busy streak, centre flanks, below-10% this marker, the floor's seats, Le Prix's charm counts per fight). Cross-run counts in `unlockProgress`; the roster shows progress for the Understudy (25 Mimic fires), the Anchor (3), the Ringleader (5 combos — progress[49] = combos discovered), the Martyr (10 Lefty saves). Notes: a "centre seat" is the middle one of an odd rail, either inner seat of an even one; a "Le Prix charm" is counted once per come-out; the Palindrome needs 2+ crew (an empty rail reads both ways trivially); the final win counts as a clear. Dev runs never unlock (unchanged).
- **Guaranteed unlocks wait for their floor** (`pubDraft.ts` `queuedIds`): a rail crew member unlocked before their `minFloor` stays queued on the run until a pub where they're draftable — the Graduate can unlock the Cannibal on Floor 3, but they arrive on Floor 6. Classic crew unchanged.
- **Signature entrances** — `components/CrewEntrance.tsx`: the kit (a timeline of elements — the portrait, props, text, empty portraits — arriving and leaving on cue; stage dim / spotlight / shake / flash; sound cues) and the 22 entrances as data, per design §11 (~2.5 s; the Cannibal and the Ringleader ~5 s; the Palindrome's plays forwards then exactly backwards). `UnlockModal` plays it before the card. New stings: drumroll, howl, feedback squeal, match strike, bite, whoosh, and the crowd cheer on its own. **Hire flourish:** hiring a rail crew member puts a `hired` rail moment on their seat (their prop + sound, ~1 s), held until the next marker's cinematics end. **Dev Panel → Preview → Crew entrance** (any of the 22) + the flourish's sound.
- **Barks:** the neighbour-named fire barks (the Wingman "Got you, {left}!", the Hype Man "{left}'s paying! MAKE NOISE!", the Roadie "One more time, {left}!", the Understudy "I know {right}'s lines."; the plain line when nobody's there; a Mimic copy keeps the copied line unnamed). Moment barks derived on the client from the crew's memory before/after and the charm landing (`momentLines`): the Collector's ×0.25 steps "×1.50. Lovely.", the Streaker "…cold.", the Arsonist "Told you.", the Scapegoat "Always me.", the Bodyguard "Hands off." — played with the rail's moments. **A known combo plays its name instead of its chain's barks** (Phase 7's leftover). The Loan Shark / Apprentice / Martyr / Cannibal moment lines were already in (Phase 6).
- **Copy:** the 19 unlock quotes (`seed.ts`). **Fixed:** the rail's crew-name table stopped at 30 — every rail crew member's tooltip header read "Crew #31"…; names / visual ids now fall back to the shared templates.
- **Still not done:** COMBO DISCOVERED's "the chain's portraits light in turn" (a shine sweeps the rail) — Phase 9 if wanted.
- **Tests:** API 218 → 232 (`railUnlocks.test.ts`: every condition, pure; end to end — the Feedback Loop unlocks the Roadie, 4.0× Hype the Fence and never on a dev run, a too-early unlock stays queued). Shared 667.
- **Proof:** golden master byte-identical, seeded economy sim byte-identical, typecheck + build clean.
---

🛑 **Gate:** Dev Panel previews of every entrance; unlock a few for real.

## Phase 9: Copy, presets, docs, validation
1. Copy everywhere (`seed.ts`, `CrewPortrait`, `crew_framework.md`, help, Sal if needed).
2. Dev presets per combo; a "discover" preview in the Dev Panel.
3. A full-run sim validation on the shipped numbers.
4. Docs: CLAUDE.md, backlog, design → Implemented.

--- Implemented locally (2026-10-22):
- **Copy:** `crew_framework.md` gains "The Rail Crew — IDs 31–52" (rules of the rail, a summary table, a full entry per crew member — generated from `seed.ts` + the shipped tuning — and the Combo Book); `boss_framework.md` a "with the rail crew" note on Sarge, Le Prix, the Hierophant, the Commander, the Emissary and the Architect; the PRD's crew count; How to Play → Crew & Bosses → **THE RAIL** (seating, sparks / NEW LINK, ★ SYNERGY and named partners, Buy Another Round, firing, badges, combos); stale "30 crew" comments. `seed.ts` / `CrewPortrait` were audited against the engine (Phase 6 corrected the Apprentice, Streaker and Loner copy; Phase 8 added the unlock quotes). Sal's crew line is still right; the rules screen has no crew copy to change.
- **Dev:** Dev Panel → Preview → **Combo** (COMBO DISCOVERED / Known combo for any entry). Presets: 66 — every combo discoverable from one (Phase 7).
- **Validation:** `run-fb043-study.sh` fixed (it still asked for the retired `proposed` tuning) → `baselines/fb-043/final/`. The rail crew +3.8 to +5.2 points (n = 1200); the classic game's FB-041 validate byte-identical before / after FB-043. Note: the finish-from-Floor-5 bands sit lower than the 10-15 baseline because of FB-040 (pre-existing).
- **Docs:** CLAUDE.md (current state, architecture lines), the backlog (FB-043 → implemented locally), the design doc's status, this manifest moved to `implemented/`, the sim results' Phase 9 addendum.
- **UAT:** `docs/testing/fb-043-uat-test-plan.md` — ~175 manual tests by category with steps, expected results, pass / fail, a defect log and an ideas log. Writing it found two defects, logged open there: **D-1** clearing a marker by ADVANCE / auto-collect skips the Loan Shark's collection; **D-2** hiring over a Loan Shark you owe drops the debt.
- **Still open (by choice):** COMBO DISCOVERED's "the chain's portraits light in turn" (a shine sweeps the rail).
---

🛑 **Gate:** FB-043 complete → Mike reviews everything → push.
