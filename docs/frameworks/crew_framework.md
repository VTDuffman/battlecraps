# Battlecraps Crew Framework — Baseline Values

> Values and descriptions sourced from code. Brief and detailed descriptions are the canonical player-facing copy; code UI strings should be updated to match.
>
> **Implementation status:** All 30 crew are live as of FB-012. IDs 16–30 are Starter rarity (available from the first run). IDs 1–15 are unlock-gated — earned through specific in-game achievements. Technical design: `docs/design/crew-implementation-design.md`.

---

## Framework Overview

Crew members fire sequentially in slots 0→4 during a **cascade**. Each receives and returns a `TurnContext` — an immutable scratchpad containing dice state, roll classification, base payouts, and cascade modifiers. The cascade is resolved server-side only; clients receive WebSocket events for animation.

### Payout Settlement Formula

```
GrossProfit      = basePassLinePayout + baseOddsPayout + baseHardwaysPayout
BoostedProfit    = GrossProfit + additives
CrewMultiplier   = product(multipliers)          ← stacks multiplicatively
FinalMultiplier  = hype × CrewMultiplier
AmplifiedProfit  = floor(BoostedProfit × FinalMultiplier)
FinalPayout      = baseStakeReturned + AmplifiedProfit
```

Stakes (1:1 returns) are **never** amplified — only profit above stake is multiplied.

### Cooldown Types

| Type | Behavior |
|---|---|
| `none` | Always ready; fires every qualifying roll |
| `per_roll` | Countdown; cascade decrements each roll |
| `per_shooter` | Binary (0=ready / 1=spent); resets when new shooter begins after SEVEN_OUT |

### Trigger / Apply (FB-043)

Every crew member is split into `trigger(ctx, rail)` — "would I fire on this turn?" (no side effects, no dice) — and `apply(ctx, rollDice, rail)` — what they do. `execute()` stays and is always `runCrew(this, …)` = `trigger ? apply : unchanged` (`crew/rail.ts`). `apply` may still decline when the effect is impossible (the Physics Prof can't nudge past 6; the Floor Walker doesn't refund on the last shooter). The Drunk Uncle triggers on every roll — his 33% is rolled in `apply`. The Mechanic, Mimic and Old Pro never trigger.

The `rail` (`RailView`) is what a crew member sees of the crew around them during the cascade: their slot, the adjacent neighbours (an empty slot is **not** skipped), who fired so far this roll, the empty slots and the active slot count. Direct calls see `SOLO_RAIL`. The Mimic runs the copied crew member's trigger / apply **from its own seat**; its event carries `copyOfSlot`, and a fire caused by a neighbour carries `causeSlot`. New crew must implement `trigger` / `apply` (never only `execute`).

### Rarity Tiers

| Rarity | Description | Hire cost (× cleared marker's max bet) |
|---|---|---|
| **Starter** | New-player crew; available immediately, no unlock required | 2× |
| **Common** | Simple, narrow effects; unlock via basic play milestones | 3× |
| **Uncommon** | Reliable conditional bonuses; unlock via moderate engagement | 4× |
| **Rare** | Strong effects with meaningful build implications; unlock via skilled play | 5× |
| **Epic** | Run-shaping; unlock requires mastery or sustained effort | 7× |
| **Legendary** | Multiplicative or meta-defining; unlock via exceptional achievement | 9× |

Hire cost is dynamic (FB-023): `getCrewHireCost(rarity, clearedMarkerTargetCents)` in `config.ts` = multiplier × 10% of the target just cleared. The Pub reads `hireCostCents` from `/crew-roster`.

**Floor-scaled additives (FB-024, tapered in FB-041):** cash crew add `Math.round(MULT × ctx.crewCashBaseCents / 100) × 100`, rounded to the dollar. `crewCashBaseCents = getCrewCashBaseCents(markerIndex)` (shared `config.ts`) = the current max bet × the floor's crew-cash scale: ×1.0 on Floors 1–4, then ×0.8 / 0.7 / 0.6 / 0.5 / 0.45 on Floors 5–9. Crew files never compute 10% of the target themselves. Additives are amplified by Hype and crew multipliers, ×1.2 with The Vig.

**Crew Hype (FB-041):** every Hype crew member's boost was raised ×1.5. The values below are current.

**Source of truth:** player-facing Brief/Detailed/Unlock text below is copied from `apps/api/src/db/seed.ts` (which Render re-seeds on every API deploy); numbers come from each `crew/*.ts` file.

### Description Fields

Two player-facing copy fields are defined per crew member. The canonical strings live in `apps/api/src/db/seed.ts` and reach the Pub, help screen and unlock modal via the `crew_definitions` table; this document mirrors them. **`CrewPortrait.tsx` has its own separate tooltip copy** (with live dollar amounts for cash crew) — update it alongside `seed.ts`.

| Field | Purpose | Length guidance |
|---|---|---|
| **Brief Description** | One sentence shown on crew cards and hover tooltips. States the trigger and effect plainly. | ≤ 80 characters |
| **Detailed Description** | Two–three sentences shown in an expanded or help view. Adds numbers, edge cases, and slot-order notes relevant to strategy. | ≤ 300 characters |

---

## Crew Member Baseline Values

### Category: DICE
*Manipulate dice or outcomes before resolution*

---

#### 1. "Lefty" McGuffin
| Field | Value |
|---|---|
| **ID** | 1 |
| **Visual ID** | `lefty` |
| **Emoji** | 🎰 |
| **Category** | DICE |
| **Hire cost** | 7× the cleared marker's max bet (Epic) |
| **Cooldown** | `per_shooter` |
| **Rarity** | Epic |
| **Unlock Mechanism** | Lose 3 or more shooters to Seven Out within a single marker segment and still clear it. |
| **Brief Description** | Re-rolls a Seven Out once per shooter. |
| **Detailed Description** | When the shooter rolls a Seven Out, Lefty steps in with a second chance. The dice are re-rolled — if the new roll isn't a 7, the shooter lives and play continues. Any Hype or bonuses already built up in the cascade carry through. One use per shooter. |

**Ability:** On `SEVEN_OUT`, re-rolls new dice and reclassifies the outcome. If the new roll escapes a 7, the shooter survives. Sets flag `sevenOutBlocked` regardless of result. Preserves cascade modifiers (additives, multipliers, hype) from any earlier crew in the same cascade.

---

#### 2. The Physics Prof
| Field | Value |
|---|---|
| **ID** | 2 |
| **Visual ID** | `physics_prof` |
| **Emoji** | 🧪 |
| **Category** | DICE |
| **Hire cost** | 5× the cleared marker's max bet (Rare) |
| **Cooldown** | `none` |
| **Rarity** | Rare |
| **Unlock Mechanism** | Roll 3 doubles in a row — three consecutive paired rolls within a single run. |
| **Brief Description** | On a paired roll in the point phase, nudges both dice one pip toward the point — sometimes right onto it. |
| **Detailed Description** | During the point phase, whenever both dice show the same face, the Physics Prof shifts each die one pip toward the point. When the point is exactly one step away — a pair of 3s with the point on 8, say — that turns a near-miss into a Point Hit, and because the dice stay paired, a matching Hardway bet pays too. Does nothing on the come-out or when you've already hit the point; no cooldown. |

**Ability:** During the point phase only, on paired dice rolls (both faces equal) that don't already hit the point, shifts both dice one pip toward the active point — a `POINT_HIT` when the point was exactly one step away. Safety-checks die bounds (1–6); recalculates outcome and payouts after shift. *Example: Point=8, dice=[3,3]=6 → [4,4]=8 POINT_HIT.*

---

#### 3. The Mechanic
| Field | Value |
|---|---|
| **ID** | 3 |
| **Visual ID** | `mechanic` |
| **Emoji** | 🔧 |
| **Category** | DICE |
| **Hire cost** | 9× the cleared marker's max bet (Legendary) |
| **Cooldown** | `per_shooter` |
| **Rarity** | Legendary |
| **Unlock Mechanism** | Roll the exact same dice combination 3 times in a row. |
| **Brief Description** | Once per shooter: lock a die to any face for up to 4 rolls. |
| **Detailed Description** | Tap the Mechanic to choose a die face (1–6). That value is held on one die for the next 4 rolls or until the shooter sevens out. The lock is applied before any other crew fires, so the rest of your crew sees it. One use per shooter. |

**Ability:** Once per shooter, the player locks one die face (1–6) for the next 4 rolls via `POST /runs/:id/mechanic-freeze`. The freeze is applied in `resolveRoll()` before the cascade fires. `execute()` is an intentional no-op — the cooldown blocks re-activation within the same shooter's life.

---

### Category: TABLE
*Modify bet resolution or protection rules*

---

#### 4. The Mathlete
| Field | Value |
|---|---|
| **ID** | 4 |
| **Visual ID** | `mathlete` |
| **Emoji** | 🧮 |
| **Category** | TABLE |
| **Hire cost** | 5× the cleared marker's max bet (Rare) |
| **Cooldown** | `none` |
| **Rarity** | Rare |
| **Unlock Mechanism** | Win a Hardway bet on 3 different numbers in a single run. |
| **Brief Description** | Active Hardway bets survive a soft-number hit — and earn a floor-scaled bonus when they do. |
| **Detailed Description** | When a roll hits a hardway total (4, 6, 8, or 10) with unmatched dice — a soft result that would normally wipe your Hardway bet — the Mathlete cancels that loss and keeps the bet alive. When the save fires, a floor-scaled bonus is also added to the payout pool — the Mathlete rewards the near-miss. Doesn't protect against a Seven Out, and doesn't interfere with hardway wins. Fires every qualifying roll; no cooldown. |

**Ability:** Protects Hardways bets from "soft" rolls. When a non-paired roll of a hardway number would clear the bet, Mathlete negates the loss and keeps the bet alive (restores value in `resolvedBets`, sets flag `hardwayProtected`). Does **not** fire on `SEVEN_OUT` (seven-out clears everything) or on hardway wins. Also adds `Math.round(0.25 * Math.floor(ctx.markerTargetCents * 0.10) / 100) * 100` to `ctx.additives` when protection triggers.

---

#### 5. The Floor Walker
| Field | Value |
|---|---|
| **ID** | 5 |
| **Visual ID** | `floor_walker` |
| **Emoji** | 🪬 |
| **Category** | TABLE |
| **Hire cost** | 4× the cleared marker's max bet (Uncommon) |
| **Cooldown** | `per_shooter` |
| **Rarity** | Uncommon |
| **Unlock Mechanism** | Lose a shooter to Seven Out on 8 separate occasions across all runs (cumulative). |
| **Brief Description** | On Seven Out, refunds your Pass Line bet — except on the final shooter. |
| **Detailed Description** | When any shooter except the last sevens out, the Floor Walker gets your Pass Line stake back instead of losing it. Your Odds bet is not covered. Protection is used once per shooter and resets when a new shooter takes the table. |

**Ability:** The first `SEVEN_OUT` per shooter does not lose the Pass Line bet — the stake is refunded instead of forfeited. Does **not** protect the Odds bet. Implementation adds stake to `baseStakeReturned` and sets flag `passLineProtected`.

---

#### 6. The Regular
| Field | Value |
|---|---|
| **ID** | 6 |
| **Visual ID** | `regular` |
| **Emoji** | 🪑 |
| **Category** | PAYOUT |
| **Hire cost** | 4× the cleared marker's max bet (Uncommon) |
| **Cooldown** | `none` |
| **Rarity** | Uncommon |
| **Unlock Mechanism** | Hit 3 Naturals in a single run. |
| **Brief Description** | Adds a floor-scaled bonus to every Natural. |
| **Detailed Description** | Every time the come-out roll is a Natural (7 or 11), the Regular adds a floor-scaled bonus to the payout pool — amplified by Hype and any active multipliers just like every other additive crew. No longer tied to your Pass Line bet size, so the bonus stays meaningful at every floor. Fires on every Natural; no cooldown. |

**Ability:** On `NATURAL` (7 or 11 on come-out), adds `Math.round(0.40 * Math.floor(ctx.markerTargetCents * 0.10) / 100) * 100` to `ctx.additives`. Fires unconditionally — no Pass Line size check. Amplified by Hype + multipliers.

---

### Category: PAYOUT
*Add flat bonuses or multipliers to winning payouts*

---

#### 7. The Big Spender
| Field | Value |
|---|---|
| **ID** | 7 |
| **Visual ID** | `big_spender` |
| **Emoji** | 💸 |
| **Category** | PAYOUT |
| **Hire cost** | 4× the cleared marker's max bet (Uncommon) |
| **Cooldown** | `none` |
| **Rarity** | Uncommon |
| **Unlock Mechanism** | Win 3 Hardway bets in a single run. |
| **Brief Description** | Adds a floor-scaled cash bonus to every Hardway win. |
| **Detailed Description** | Whenever a Hardway bet pays out, the Big Spender throws in a floor-scaled cash bonus. That bonus enters the payout pool before Hype is applied, so it scales up with your multiplier stack. Fires on every Hardway win; no cooldown. |

**Ability:** Floor-scaled bonus (0.75× max bet) on any Hardway win. Fires when `baseHardwaysPayout > 0`; adds `Math.round(0.75 * maxBet / 100) * 100` to `additives`.

---

#### 8. The Shark
| Field | Value |
|---|---|
| **ID** | 8 |
| **Visual ID** | `shark` |
| **Emoji** | 🦈 |
| **Category** | PAYOUT |
| **Hire cost** | 5× the cleared marker's max bet (Rare) |
| **Cooldown** | `none` |
| **Rarity** | Rare |
| **Unlock Mechanism** | Accumulate 40 total Point Hits across all runs. |
| **Brief Description** | Adds a floor-scaled cash bonus to every Point Hit. |
| **Detailed Description** | Every time the shooter hits their point, the Shark adds a floor-scaled bonus to the payout pool. The bonus is applied before Hype and multipliers, so it gets amplified along with everything else. Fires on every Point Hit regardless of bet size; no cooldown. |

**Ability:** Floor-scaled bonus on any `POINT_HIT`. Adds `Math.round(0.65 * Math.floor(ctx.markerTargetCents * 0.10) / 100) * 100` to `ctx.additives`. Fires regardless of bet size; no cooldown.

---

#### 9. The Whale
| Field | Value |
|---|---|
| **ID** | 9 |
| **Visual ID** | `whale` |
| **Emoji** | 🐋 |
| **Category** | PAYOUT |
| **Hire cost** | 9× the cleared marker's max bet (Legendary) |
| **Cooldown** | `none` |
| **Rarity** | Legendary |
| **Unlock Mechanism** | Reach a bankroll of $20,000 in a single run. |
| **Brief Description** | Multiplies all winning payouts by 1.2×. |
| **Detailed Description** | On any roll that produces a winning payout, the Whale applies a 1.2× multiplier to the final result. Multiple multipliers from different crew stack by product — pair the Whale with the Mimic for a 1.44× combined boost. Does not fire on rolls where nothing wins. |

**Ability:** 1.2× multiplicative multiplier on all winning payouts. Fires when any payout component > 0; pushes `1.2` onto `multipliers`. Does **not** fire on pure-loss rolls. Stacks multiplicatively with Hype: `FinalMult = ctx.hype × product(ctx.multipliers)`.

---

### Category: HYPE
*Boost the global hype multiplier*

---

#### 10. The Nervous Intern
| Field | Value |
|---|---|
| **ID** | 10 |
| **Visual ID** | `nervous_intern` |
| **Emoji** | 🫣 |
| **Category** | HYPE |
| **Hire cost** | 3× the cleared marker's max bet (Common) |
| **Cooldown** | `none` |
| **Rarity** | Common |
| **Unlock Mechanism** | Roll a Natural (7 or 11) while on the first or second marker of a run. |
| **Brief Description** | Adds +0.45× Hype on every Natural. |
| **Detailed Description** | Each come-out Natural (7 or 11) pumps global Hype up by 0.45×. Hype persists across rolls and amplifies every payout, so a steady stream of Naturals quietly compounds into a serious multiplier. No cooldown; fires on every Natural. |

**Ability:** +0.45× Hype on `NATURAL` (7 or 11 on come-out). Adds `0.45` to `ctx.hype`.

---

#### 11. "Hype-Train" Holly
| Field | Value |
|---|---|
| **ID** | 11 |
| **Visual ID** | `hype_train_holly` |
| **Emoji** | 📣 |
| **Category** | HYPE |
| **Hire cost** | 4× the cleared marker's max bet (Uncommon) |
| **Cooldown** | `none` |
| **Rarity** | Uncommon |
| **Unlock Mechanism** | Hit the point 3 consecutive times within a single shooter's run. |
| **Brief Description** | Adds +0.25× Hype on every Point Hit. |
| **Detailed Description** | Every time the shooter hits their point, Holly adds 0.25× to global Hype. A run of consecutive Point Hits can stack Hype fast, turning every subsequent win into a bigger payout. No cooldown; fires on every Point Hit. |

**Ability:** +0.25× Hype on any `POINT_HIT`. Adds `0.25` to `ctx.hype`; rounds to 4 decimal places to prevent IEEE-754 accumulation errors.

---

#### 12. The Drunk Uncle
| Field | Value |
|---|---|
| **ID** | 12 |
| **Visual ID** | `drunk_uncle` |
| **Emoji** | 🍺 |
| **Category** | HYPE |
| **Hire cost** | 5× the cleared marker's max bet (Rare) |
| **Cooldown** | `none` |
| **Rarity** | Rare |
| **Unlock Mechanism** | See Hype reach 3.0× in any single run. |
| **Brief Description** | 33% chance per roll: +0.75× Hype or −0.25× Hype. |
| **Detailed Description** | Each roll, the Drunk Uncle secretly rolls his own dice. He fires roughly one roll in three — when he does, an odd second die means +0.75× Hype; an even second die means −0.25× Hype. The upside is big, the downside is real, and he's unpredictable. |

**Ability:** 33% chance per roll to fire (d1 ∈ {1,2}). When it fires: if d2 is odd → +0.75 Hype; if d2 is even → −0.25 Hype. Uses a separate `rollDice()` call (logged in RNG audit, not the main game dice). Rounds `ctx.hype` to 4 decimal places.

---

### Category: WILDCARD
*Meta-progression or special cascade effects*

---

#### 13. The Mimic
| Field | Value |
|---|---|
| **ID** | 13 |
| **Visual ID** | `mimic` |
| **Emoji** | 👥 |
| **Category** | WILDCARD |
| **Hire cost** | 7× the cleared marker's max bet (Epic) |
| **Cooldown** | `per_shooter` (only spent when it copies a once-per-shooter save — KI-085) |
| **Rarity** | Epic |
| **Unlock Mechanism** | Have 4 or more distinct crew bonuses activate in a single cascade. |
| **Special Constant** | `MIMIC_ID = 13` |
| **Brief Description** | Copies the ability of the last crew member that fired. |
| **Detailed Description** | The Mimic repeats the exact action of whichever crew member fired immediately before it in the cascade. Place it after your most valuable crew to double that effect. In slot 0 the Mimic does nothing — there's no prior crew to copy. Slot 4 is the sweet spot. Copying a once-per-shooter save (Floor Walker, Lefty, Lucky Charm) uses the Mimic up until the next shooter, like the original. |

**Ability:** Copies the previous firing crew member's ability during the cascade. Its own `trigger` is always false; `cascade.ts` detects `member.id === MIMIC_ID` and runs `lastFiredMember`'s trigger / apply from the Mimic's seat (FB-043; the event carries `copyOfSlot`). Mimic in slot 0 does nothing (no prior crew). Best placed in slot 4 to double a high-value crew member.

---

#### 14. The Old Pro
| Field | Value |
|---|---|
| **ID** | 14 |
| **Visual ID** | `old_pro` |
| **Emoji** | 🦯 |
| **Category** | WILDCARD |
| **Hire cost** | 7× the cleared marker's max bet (Epic) |
| **Cooldown** | `none` |
| **Rarity** | Epic |
| **Unlock Mechanism** | Clear all 27 Gauntlet markers and defeat The Architect in a single run (win the game once). |
| **Special Constant** | `OLD_PRO_ID = 14` |
| **Brief Description** | Raises the table bet ceiling from 10% to 15% of the Marker target. |
| **Detailed Description** | The Old Pro raises your table bet ceiling from 10% to 15% of the Marker target — every roll, for the entire run. Bigger bets mean bigger payouts, and bigger payouts mean bigger records on the High Roller's Club leaderboard. No cooldown; the ceiling lift is always active while he's in your crew. |

**Ability:** Raises the bet ceiling to 15% of marker target (default is 10%). `execute()` is a no-op; the server-side bet validation step detects `OLD_PRO_ID` in `run.crewSlots` and passes `ceilingPct = 0.15` to `getMaxBet()`.

---

#### 15. The Lucky Charm
| Field | Value |
|---|---|
| **ID** | 15 |
| **Visual ID** | `lucky_charm` |
| **Emoji** | 🍀 |
| **Category** | HYPE |
| **Hire cost** | 5× the cleared marker's max bet (Rare) |
| **Cooldown** | `per_shooter` |
| **Rarity** | Rare |
| **Unlock Mechanism** | Clear all 3 markers of any Gauntlet floor with only 1 crew member in your slots each time you clear. |
| **Special Constant** | `LUCKY_CHARM_ID = 15` |
| **Brief Description** | On the first Seven Out per shooter, injects +1.0 Hype before the reset. |
| **Detailed Description** | The first time each shooter sevens out, the Lucky Charm fires a +1.0 Hype boost before the reset kicks in. The server captures that delta, so the next shooter always starts with a Hype advantage. Once per shooter — the Charm resets when a new shooter takes the table. Stack with The Keepsake for an even softer landing. |

**Ability:** On the first `SEVEN_OUT` per shooter, `execute()` returns `ctx.hype + 1.0` and sets `newCooldown: 1` to mark spent. The server's `cascadeHypeDelta = max(0, finalCtx.hype - run.hype)` captures this +1.0, and `nextHype = max(1.0, 1.0 + cascadeHypeDelta)` — 2.0× unless another crew lowered Hype in the same cascade. With The Keepsake active: `nextHype = max(1.0, seaLegsBaseline + 1.0)`, e.g. at 2.0× pre-seven-out → 2.5×. Cooldown resets when a new shooter takes the table.

---

## Original 15 — Summary Table

| # | Name | Category | Rarity | Hire cost | Cooldown | Trigger | Effect |
|---|---|---|---|---|---|---|---|
| 1 | "Lefty" McGuffin | DICE | Epic | 7× | per_shooter | SEVEN_OUT | Re-rolls dice; may save shooter |
| 2 | The Physics Prof | DICE | Rare | 5× | none | Paired dice (point phase) | Shifts both dice one pip toward point |
| 3 | The Mechanic | DICE | Legendary | 9× | per_shooter | Manual (API) | Lock one die face for 4 rolls |
| 4 | The Mathlete | TABLE | Rare | 5× | none | Soft hardway roll | Prevents hardway bet loss + 0.25× max bet |
| 5 | The Floor Walker | TABLE | Uncommon | 4× | per_shooter | SEVEN_OUT | Refunds Pass Line stake (not on last shooter) |
| 6 | The Regular | PAYOUT | Uncommon | 4× | none | NATURAL | Floor-scaled additive (0.40× max bet) |
| 7 | The Big Spender | PAYOUT | Uncommon | 4× | none | Hardway win | Floor-scaled additive (0.75× max bet) |
| 8 | The Shark | PAYOUT | Rare | 5× | none | POINT_HIT | Floor-scaled additive (0.65× max bet) |
| 9 | The Whale | PAYOUT | Legendary | 9× | none | Any winning payout | ×1.2 multiplier on all payouts |
| 10 | The Nervous Intern | HYPE | Common | 3× | none | NATURAL | +0.45× Hype |
| 11 | "Hype-Train" Holly | HYPE | Uncommon | 4× | none | POINT_HIT | +0.25× Hype |
| 12 | The Drunk Uncle | HYPE | Rare | 5× | none | 33% per roll | ±Hype (random: +0.75 or −0.25) |
| 13 | The Mimic | WILDCARD | Epic | 7× | per_shooter | After any firing crew | Copies previous crew's ability (a copied save is spent for the shooter) |
| 14 | The Old Pro | WILDCARD | Epic | 7× | none | Always active | Bet ceiling 15% of marker target (vs. 10%) |
| 15 | The Lucky Charm | HYPE | Rare | 5× | per_shooter | SEVEN_OUT | First SEVEN_OUT per shooter: +1.0 Hype carried to next shooter |

### Unlock Progression Reference

| Rarity | # | Name | Unlock Condition |
|---|---|---|---|
| Common | 10 | The Nervous Intern | Roll a Natural on your very first come-out roll |
| Uncommon | 5 | The Floor Walker | Lose a shooter to Seven Out on 8 separate occasions across all runs |
| Uncommon | 6 | The Regular | Hit 3 Naturals in a single run |
| Uncommon | 7 | The Big Spender | Win 3 Hardway bets in a single run |
| Uncommon | 11 | "Hype-Train" Holly | Hit the point 3 consecutive times within a single shooter's run |
| Rare | 2 | The Physics Prof | Roll 3 doubles in a row — three consecutive paired rolls in a single run |
| Rare | 4 | The Mathlete | Win a Hardway bet on 3 different numbers in a single run |
| Rare | 8 | The Shark | Accumulate 40 total Point Hits across all runs |
| Rare | 12 | The Drunk Uncle | See Hype reach 3.0× in any single run |
| Rare | 15 | The Lucky Charm | Clear all 3 markers of any Gauntlet floor with only 1 crew member in your slots |
| Epic | 1 | "Lefty" McGuffin | Lose 3+ shooters to Seven Out in a single run and still clear the floor marker |
| Epic | 13 | The Mimic | Have 4 or more distinct crew bonuses activate in a single cascade |
| Epic | 14 | The Old Pro | Clear all 9 Gauntlet markers in a single run (win the game once) |
| Legendary | 3 | The Mechanic | Roll the exact same dice combination 3 times in a row |
| Legendary | 9 | The Whale | Reach a bankroll of $20,000 in a single run |

---

## TurnContext Reference

| Field | Type | Description |
|---|---|---|
| `dice` | `[number, number]` | Current dice values (may be modified by DICE crew) |
| `diceTotal` | `number` | Convenience sum, kept in sync with `dice` |
| `isHardway` | `boolean` | Both dice equal and total ∈ {4,6,8,10} |
| `rollResult` | `RollResult` | NATURAL / CRAPS_OUT / POINT_SET / POINT_HIT / SEVEN_OUT / NO_RESOLUTION |
| `activePoint` | `number \| null` | Active point; null during come-out |
| `bets` | `Readonly<Bets>` | Original bet amounts (read-only) |
| `basePassLinePayout` | `number` | Pass Line profit in cents |
| `baseOddsPayout` | `number` | True-odds profit in cents |
| `baseHardwaysPayout` | `number` | Gross hardway profit in cents |
| `baseStakeReturned` | `number` | Stake amount (1:1, never amplified) |
| `additives` | `number` | Flat currency bonuses (applied before multiplier stack) |
| `multipliers` | `number[]` | Multiplicative modifiers (product stacks) |
| `hype` | `number` | Global multiplier (persisted post-cascade) |
| `flags.sevenOutBlocked` | `boolean` | Set by Lefty on re-roll |
| `flags.passLineProtected` | `boolean` | Set by Floor Walker on first seven-out |
| `flags.hardwayProtected` | `boolean` | Set by Mathlete on soft roll protection |
| `resolvedBets` | `Bets` | Bets remaining after this roll |
| `mechanicLockedValue` | `number \| null` | Die face locked by The Mechanic |

---

## New Starter Crew — IDs 16–30

> All 15 crew are live as of FB-012. State fields `previousRollTotal`, `shooterRollCount`, and `pointPhaseBlankStreak` are implemented.
>
> **Design goal:** Trigger on dice values and roll patterns rather than bet outcomes, eliminating dead space between resolutions.
>
> **Rarity:** All starter crew are **Starter** rarity. No unlock required — they are available to all players from the start of their first run, providing an accessible foundation before players unlock the original 15.

---

### Category: DICE
*Trigger on dice face patterns regardless of game outcome*

---

#### 16. The Lookout
| Field | Value |
|---|---|
| **ID** | 16 |
| **Visual ID** | `lookout` |
| **Emoji** | 🔭 |
| **Category** | DICE |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Adds Hype whenever a 6 appears on either die. |
| **Detailed Description** | The Lookout watches for the big number — any roll where at least one die lands on 6 generates +0.30 Hype. Fires on roughly 1 in 3 rolls, making it one of the most consistently active crew members. No conditions beyond the die face; no cooldown. |

**Design Intent:** Trigger on `ctx.dice[0] === 6 || ctx.dice[1] === 6`. Frequency: 11/36 ≈ 31%. Pairs with Ace McGee for 56% combined roll coverage.

---

#### 17. "Ace" McGee
| Field | Value |
|---|---|
| **ID** | 17 |
| **Visual ID** | `ace_mcgee` |
| **Emoji** | 🎯 |
| **Category** | DICE |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Adds a flat bonus whenever a 1 appears on either die. |
| **Detailed Description** | Snake eyes feel lucky now. Any roll where at least one die shows a 1 adds a floor-scaled bonus to your payout pool. Fires on roughly 1 in 3 rolls regardless of game phase or outcome. Pairs with The Lookout to cover more than half of all rolls between them. |

**Design Intent:** Trigger on `ctx.dice[0] === 1 || ctx.dice[1] === 1`. Frequency: 11/36 ≈ 31%.

---

#### 18. The Close Call
| Field | Value |
|---|---|
| **ID** | 18 |
| **Visual ID** | `close_call` |
| **Emoji** | 😬 |
| **Category** | DICE |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Pays out whenever the dice show consecutive face values. |
| **Detailed Description** | When dice land on adjacent values — [1,2], [2,3], [3,4], [4,5], or [5,6] in either order — the Close Call adds a floor-scaled bonus to the payout pool. So close to a pair. Fires on roughly 1 in 4 rolls regardless of outcome or phase. |

**Design Intent:** Trigger on `Math.abs(ctx.dice[0] - ctx.dice[1]) === 1`. Frequency: 10/36 ≈ 28%.

---

### Category: HYPE
*Build the multiplier through roll patterns, not just wins*

---

#### 19. The Momentum
| Field | Value |
|---|---|
| **ID** | 19 |
| **Visual ID** | `momentum` |
| **Emoji** | 📈 |
| **Category** | HYPE |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Adds Hype whenever this roll's total is higher than the last. |
| **Detailed Description** | When the dice climb — any roll whose total beats the previous roll's total — the Momentum adds +0.3 Hype. The table reads the dice like a scoreboard. Fires on roughly 45% of rolls after the first of a shooter. Partners with The Echo and The Contrarian to cover nearly every roll with distinct rewards. |

**Design Intent:** Trigger on `ctx.diceTotal > ctx.previousRollTotal`.

---

#### 20. The Echo
| Field | Value |
|---|---|
| **ID** | 20 |
| **Visual ID** | `echo` |
| **Emoji** | 🔁 |
| **Category** | HYPE |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Pops Hype when the dice repeat the same total as the last roll. |
| **Detailed Description** | When the total matches the previous roll exactly, the Echo fires a +0.6 Hype burst — bigger than most Hype crew because repetition is rarer. Fires roughly 17% of rolls. Works alongside Momentum and Contrarian to cover almost every roll of a shooter with different rewards. |

**Design Intent:** Trigger on `ctx.diceTotal === ctx.previousRollTotal`.

---

#### 21. The Silver Lining
| Field | Value |
|---|---|
| **ID** | 21 |
| **Visual ID** | `silver_lining` |
| **Emoji** | 🌤️ |
| **Category** | HYPE |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Converts a Craps Out into a Hype bump. |
| **Detailed Description** | When the come-out craps out (2, 3, or 12), the Silver Lining adds +0.6 Hype as consolation. The worst come-out result now builds toward something — turning grief into momentum for the next roll. Fires on every Craps Out; no cooldown. |

**Design Intent:** Trigger on `ctx.rollResult === 'CRAPS_OUT'`. Frequency: 4/36 ≈ 11% of come-out rolls.

---

#### 22. The Odd Couple
| Field | Value |
|---|---|
| **ID** | 22 |
| **Visual ID** | `odd_couple` |
| **Emoji** | 🤪 |
| **Category** | HYPE |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Adds Hype whenever both dice show odd faces. |
| **Detailed Description** | When both dice land on odd values (1, 3, or 5), the Odd Couple adds +0.3 Hype. Fires on 25% of all rolls regardless of phase or outcome. Pairs with The Even Keel to cover 50% of rolls between them — Hype on odd rolls, cash on even ones. |

**Design Intent:** Trigger on `ctx.dice[0] % 2 === 1 && ctx.dice[1] % 2 === 1`. Frequency: 9/36 = 25%.

---

### Category: TABLE
*Steady income and phase coverage*

---

#### 23. The Even Keel
| Field | Value |
|---|---|
| **ID** | 23 |
| **Visual ID** | `even_keel` |
| **Emoji** | ⚖️ |
| **Category** | TABLE |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Pays a flat bonus whenever both dice show even faces. |
| **Detailed Description** | When both dice land on even values (2, 4, or 6), the Even Keel adds a floor-scaled bonus to the payout pool. Smooth and steady — fires on 25% of rolls. Partners with The Odd Couple to cover half of all rolls: Even Keel provides cash income while Odd Couple builds Hype. |

**Design Intent:** Trigger on `ctx.dice[0] % 2 === 0 && ctx.dice[1] % 2 === 0`. Frequency: 9/36 = 25%.

---

#### 24. The Doorman
| Field | Value |
|---|---|
| **ID** | 24 |
| **Visual ID** | `doorman` |
| **Emoji** | 🚪 |
| **Category** | TABLE |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Pays a small bonus on every come-out roll regardless of outcome. |
| **Detailed Description** | Every time a come-out roll happens — Natural, Craps Out, or Point Set — the Doorman adds a floor-scaled bonus to the payout pool. The Doorman means every new come-out earns something, making the transition between shooters feel productive. |

**Design Intent:** Trigger on `ctx.rollResult === 'NATURAL' || ctx.rollResult === 'CRAPS_OUT' || ctx.rollResult === 'POINT_SET'`.

---

#### 25. The Grinder
| Field | Value |
|---|---|
| **ID** | 25 |
| **Visual ID** | `grinder` |
| **Emoji** | ⚙️ |
| **Category** | TABLE |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Earns a steady bonus on every in-between point-phase roll. |
| **Detailed Description** | Every point-phase roll that doesn't resolve — no Point Hit, no Seven Out — the Grinder adds a floor-scaled bonus to the payout pool. Most point-phase rolls are blanks, so the Grinder turns the longest stretches of waiting into steady income. |

**Design Intent:** Trigger on `ctx.rollResult === 'NO_RESOLUTION'`. Frequency: ~65–70% of point-phase rolls.

---

### Category: PAYOUT
*Rewards on currently underserved triggers*

---

#### 26. The Handicapper
| Field | Value |
|---|---|
| **ID** | 26 |
| **Visual ID** | `handicapper` |
| **Emoji** | 📊 |
| **Category** | HYPE |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Adds Hype when a point is set — more for harder points. |
| **Detailed Description** | Every time the come-out establishes a point, the Handicapper adds Hype scaled to difficulty: Point 6 or 8 gives +0.15 Hype, Point 5 or 9 gives +0.3, and Points 4 or 10 give +0.45. The Handicapper makes hard points feel like an opportunity instead of a threat. |

**Design Intent:** Trigger on `ctx.rollResult === 'POINT_SET'`. Scale Hype delta on the new point — `ctx.diceTotal` (`ctx.activePoint` is still null on the point-setting roll): {4,10} → 0.3, {5,9} → 0.2, {6,8} → 0.1. Frequency: 24/36 ≈ 67% of come-out rolls.

---

#### 27. The Mirror
| Field | Value |
|---|---|
| **ID** | 27 |
| **Visual ID** | `mirror` |
| **Emoji** | 🪞 |
| **Category** | HYPE |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Adds Hype on any roll totalling 7, regardless of phase. |
| **Detailed Description** | Opposite faces of a real die always sum to 7. When the dice show that balance — Natural on come-out or Seven Out in point phase — the Mirror banks +0.3 Hype regardless. Seven Outs are still costly, but you carry Hype into the next shooter. Naturals get an extra Hype bump on top of the win. |

**Design Intent:** Trigger on `ctx.diceTotal === 7`. Frequency: 6/36 ≈ 17%.

---

### Category: WILDCARD
*Meta, rhythm, and cross-roll synergy*

---

#### 28. The Bookkeeper
| Field | Value |
|---|---|
| **ID** | 28 |
| **Visual ID** | `bookkeeper` |
| **Emoji** | 📒 |
| **Category** | WILDCARD |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Pays out on every 3rd roll of the current shooter, like clockwork. |
| **Detailed Description** | Every third roll — regardless of outcome, phase, or dice values — the Bookkeeper adds a floor-scaled bonus to the payout pool. You can count it out loud: "One, two, THREE." The count resets when a new shooter steps up. |

**Design Intent:** Trigger on `ctx.shooterRollCount % 3 === 0`.

---

#### 29. The Pressure Cooker
| Field | Value |
|---|---|
| **ID** | 29 |
| **Visual ID** | `pressure_cooker` |
| **Emoji** | 🌡️ |
| **Category** | WILDCARD |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Releases a big payout after 5 consecutive blank point-phase rolls. |
| **Detailed Description** | Every fifth blank roll in a row during the point phase — no Point Hit, no Seven Out — triggers a release: +0.75 Hype and a floor-scaled cash bonus. Each blank roll builds pressure; every five it releases, so long point phases become something to root for. The count resets whenever the point resolves. |

**Design Intent:** Track `pointPhaseBlankStreak` (increment on NO_RESOLUTION, reset on any other result). Fire on the 5th blank in a row (streak 4 entering the roll); `rolls.ts` resets the streak to 0 that roll so it fires again on the 10th, 15th…

---

#### 30. The Contrarian
| Field | Value |
|---|---|
| **ID** | 30 |
| **Visual ID** | `contrarian` |
| **Emoji** | 📉 |
| **Category** | WILDCARD |
| **Hire cost** | 2× the cleared marker's max bet (Starter) |
| **Cooldown** | `none` |
| **Rarity** | Starter |
| **Unlock Mechanism** | None (available from the start) |
| **Brief Description** | Pays cash whenever this roll's total is lower than the last. |
| **Detailed Description** | When the dice fall — any roll whose total is below the previous roll's total — the Contrarian adds a floor-scaled bonus to the payout pool. Going down? Bank some cash. Different reward from The Momentum (Hype on ascent) and The Echo (big Hype on repeat) — together the three cover nearly every roll of a shooter with distinct rewards. |

**Design Intent:** Trigger on `ctx.diceTotal < ctx.previousRollTotal`.

---

## New Starter Crew — Summary (IDs 16–30)

| # | Name | Emoji | Category | Rarity | Hire cost | Trigger | Freq. | Effect |
|---|---|---|---|---|---|---|---|---|
| 16 | The Lookout | 🔭 | DICE | Starter | 2× | Any die = 6 | 31% | +0.30 Hype |
| 17 | "Ace" McGee | 🎯 | DICE | Starter | 2× | Any die = 1 | 31% | Floor-scaled additive (0.40× max bet) |
| 18 | The Close Call | 😬 | DICE | Starter | 2× | Consecutive faces | 28% | Floor-scaled additive (0.35× max bet) |
| 19 | The Momentum | 📈 | HYPE | Starter | 2× | Total > last roll | ~45% | +0.3 Hype |
| 20 | The Echo | 🔁 | HYPE | Starter | 2× | Total = last roll | ~17% | +0.6 Hype |
| 21 | The Silver Lining | 🌤️ | HYPE | Starter | 2× | CRAPS_OUT | 11%† | +0.6 Hype |
| 22 | The Odd Couple | 🤪 | HYPE | Starter | 2× | Both dice odd | 25% | +0.3 Hype |
| 23 | The Even Keel | ⚖️ | TABLE | Starter | 2× | Both dice even | 25% | Floor-scaled additive (0.50× max bet) |
| 24 | The Doorman | 🚪 | TABLE | Starter | 2× | Every come-out | ~20%‡ | Floor-scaled additive (0.25× max bet) |
| 25 | The Grinder | ⚙️ | TABLE | Starter | 2× | NO_RESOLUTION point phase | ~67%§ | Floor-scaled additive (0.15× max bet) |
| 26 | The Handicapper | 📊 | HYPE | Starter | 2× | POINT_SET | 67%† | +Hype by difficulty |
| 27 | The Mirror | 🪞 | HYPE | Starter | 2× | Any total = 7 | 17% | +0.3 Hype |
| 28 | The Bookkeeper | 📒 | WILDCARD | Starter | 2× | Every 3rd roll | 33% sched. | Floor-scaled additive (0.25× max bet) |
| 29 | The Pressure Cooker | 🌡️ | WILDCARD | Starter | 2× | Every 5th blank point-phase roll in a row | per streak | +0.75 Hype + 0.75× max bet |
| 30 | The Contrarian | 📉 | WILDCARD | Starter | 2× | Total < last roll | ~40% | Floor-scaled additive (0.25× max bet) |

*†of come-out rolls; ‡of all rolls (come-out phase proportion); §of point-phase rolls*

### Synergy Clusters

| Cluster | Members | Coverage / Effect |
|---|---|---|
| **Dice Watchers** | Lookout + Ace McGee | 56% of all rolls between two crew |
| **Parity Split** | Odd Couple + Even Keel | 50% coverage; Hype vs. cash split |
| **The Counter** | Momentum + Echo + Contrarian | ~100% of rolls after first; three different rewards |
| **Dead Space Killers** | Doorman + Grinder + Bookkeeper | Income on come-outs, blank rolls, and every 3rd |
| **Long Game** | Handicapper + Grinder + Pressure Cooker | Hard-point long shoots become jackpot events |
| **7 Redemption** | Silver Lining + Mirror | Bad outcomes (CRAPS_OUT, SEVEN_OUT) generate Hype |

### New State Fields Required

| Field | Type | Used By |
|---|---|---|
| `previousRollTotal` | `number \| null` | Momentum, Echo, Contrarian |
| `shooterRollCount` | `number` | Bookkeeper |
| `pointPhaseBlankStreak` | `number` | Pressure Cooker |
