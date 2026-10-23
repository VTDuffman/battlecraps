# BattleCraps — Feature Backlog

A running log of QoL improvements, bugs, and feature ideas surfaced during playtesting.
Each entry includes findings and a proposed solution so implementation can start immediately
when the item is picked up.

---

## FB-001 — Clamp bets to max instead of rejecting

**Type:** Quality of Life
**Area:** Betting / `useGameStore.ts`
**Status:** Implemented

### Problem

When a player places chips that would push a bet over the table maximum (or over the 3-4-5x
Odds cap), the chip click is silently ignored — a no-op. This is confusing: the player
clicked something and nothing happened.

**Example:** $30 table max. Player has $25 on the Pass Line. Clicks a $25 chip again.
Nothing happens. Expected: the bet tops out at $30.

### Affected caps

1. **Table max** — 10% of the current marker target (applies to Pass Line and each hardway).
2. **3-4-5x Odds cap** — maximum Odds bet relative to the active Pass Line bet and point number.

### Proposed solution

**Single-file change:** `apps/web/src/store/useGameStore.ts`, `placeBet()` action only.
No server changes, no UI component changes.

**Logic:**

1. Compute `effectiveAmount` based on the field:
   - **Non-odds fields:** `room = maxBet - currentBet`. If `room <= 0` → no-op (already
     at cap). Otherwise `effectiveAmount = Math.min(chipAmount, room)`.
   - **Odds field:** `cappedTotal = validateOddsBet(passLine, proposed, point)`.
     `room = cappedTotal - bets.odds`. If `room <= 0` → no-op. Otherwise
     `effectiveAmount = room`.

2. **Bankroll check** moves to after `effectiveAmount` is computed, comparing
   `state.bankroll >= effectiveAmount`. This allows the clamped amount to go through
   even if the full chip denomination exceeds the bankroll.

3. Final `return` uses `effectiveAmount` throughout (`bankroll - effectiveAmount`,
   `bets + effectiveAmount`, `lastBetDelta = -effectiveAmount`).

**Behavior table:**

| Scenario | Before | After |
|---|---|---|
| $30 table max, bet $25 → click $25 chip again | 2nd click: no-op | 2nd click: places $5, bet = $30 |
| Odds max $60, current odds $50, click $25 chip | Rejected | Places $10, odds = $60 |
| Already at table max, click any chip | No-op | No-op (room = 0) |
| Can't afford effective amount | No-op | No-op |

**What stays the same:**
- Server validates independently — no risk of illegal bets reaching the engine
- `removeBet`, `BettingGrid`, `DiceZone` are unchanged
- Boss min-bet soft guard is unchanged (informational log only)
- Odds `point === null` guard is unchanged

---

## FB-002 — Round all payouts up to the nearest dollar

**Type:** Quality of Life
**Area:** Payout engine / `packages/shared/src/crapsEngine.ts`
**Status:** Implemented

### Problem

Bet payouts can produce fractional dollar amounts (e.g. $37.50, $67.50) that accumulate
as cents in the bankroll. Since chips are in whole-dollar denominations, cents can never
be bet and just sit as dead weight.

### Root causes

Two places in the engine produce sub-dollar payout amounts:

1. **Odds true-odds math** (`calcOddsPayout`): fractional ratios (3:2, 6:5) applied to
   whole-dollar bets can produce 50¢ remainders. E.g. $25 bet at 3:2 → $37.50.

2. **Hype multiplier** (`settleTurn`): `Math.floor(boostedProfit × finalMultiplier)`
   floors to the nearest cent, not dollar. E.g. $50 profit × 1.35× hype → $67.50.

`baseStakeReturned` (the original bet returned on a win) is always whole dollars — stakes
are placed in chip denominations ($1/$5/$10/$25/$50) — so only the *profit* component
needs fixing.

### Proposed solution

**One-line change in `packages/shared/src/crapsEngine.ts`, inside `settleTurn()`:**

```typescript
// Before:
const amplifiedProfit = Math.floor(boostedProfit * finalMultiplier);

// After:
const amplifiedProfit = Math.ceil((boostedProfit * finalMultiplier) / 100) * 100;
```

`Math.ceil(x / 100) * 100` rounds up to the nearest 100 cents = nearest dollar. The
player always gets the better side of any fractional amount.

**Scope: 1 line in 1 file.**

| File | Change |
|---|---|
| `packages/shared/src/crapsEngine.ts` | `Math.floor` → `Math.ceil(x/100)*100` in `settleTurn()` |

**What stays the same:**
- `calcOddsPayout` — its `Math.floor` still guards against fractional cents internally;
  the final dollar-rounding in `settleTurn` absorbs any remainder.
- `rolls.ts`, all crew files, the store, all UI components — no changes needed.
- Floating `+$X.XX` payout pops in the UI are computed separately and remain unchanged
  (display-only, do not affect bankroll).

---

## FB-003 — Fix layout shift when Roll button text changes

**Type:** Bug / Quality of Life
**Area:** Dice animation / `apps/web/src/components/DiceZone.tsx`
**Status:** Implemented

### Problem

The Roll button text toggles between `"ROLL"` and `"ROLLING…"` during a roll. Because
the button is `flex-none` (no flex grow/shrink) but has no fixed width, it resizes to fit
its text content. This causes a visible layout shift:

1. Roll starts → button expands to fit `"ROLLING…"` → dice column (`flex-1`) shrinks →
   dice jump left.
2. Roll resolves → button snaps back to `"ROLL"` width → dice jump right.

`transition-all duration-150` on the button does not smooth this because the width change
is content-driven, not a CSS property transition.

### Proposed solution

Add a fixed width `w-28` (112px) to the button. One class, one element, no logic changes.

```diff
- 'flex-none px-6 py-4 rounded',
+ 'flex-none w-28 px-6 py-4 rounded',
```

`w-28` = 112px comfortably fits `"ROLLING…"` at `font-pixel text-[10px]` with `px-6`
padding, and `"ROLL"` centers naturally within the fixed box.

**Scope: 1 class on 1 element in `DiceZone.tsx`. No other files touched.**

---

## FB-004 — Crew portrait animations spoil roll result before dice land

**Type:** Bug / Quality of Life
**Area:** Cascade animation timing / `apps/web/src/store/useGameStore.ts`
**Status:** Implemented

### Problem

Crew portrait glow animations (e.g. Hype Train Holly flashing during a Point Hit) fire
during the dice tumbling phase — before the dice have landed and the result popup has
appeared. This spoils the outcome, because seeing Holly's portrait light up tells the
player a Point Hit is coming before the dice have visually resolved.

### Root cause

The server emits events in this order after every roll:
1. One `cascade:trigger` per crew member that fired
2. One `turn:settled` (dice result + deferred state)

`turn:settled` is correctly gated — it sits in `pendingSettlement` and is only applied
after the result popup fades (2 seconds post-landing). But `cascade:trigger` has no
equivalent gate. Events are pushed directly into the live `cascadeQueue` the instant
they arrive, and portrait animations begin consuming the queue immediately — during the
throw/tumble phase, long before the result is revealed.

### Proposed solution

Mirror the existing `pendingSettlement` pattern for cascade events. One file, three
small changes to `useGameStore.ts`:

1. Add `pendingCascadeQueue: QueuedCascadeEvent[]` to state (initial value `[]`,
   cleared in `disconnect()`).
2. In the `cascade:trigger` socket handler: push to `pendingCascadeQueue` instead
   of `cascadeQueue`.
3. In `applyPendingSettlement()`: splice `pendingCascadeQueue` into `cascadeQueue`
   and reset `pendingCascadeQueue` to `[]`.

**Result timeline:**

| Before | After |
|---|---|
| Holly glows during dice tumble phase | Dice land → result popup appears (2s) → popup fades → Holly glows |

Portrait animations now play as the result is being revealed, not before it.

**Scope: `useGameStore.ts` only. No changes to `CrewPortrait`, `TableBoard`,
`DiceZone`, or any other file.**

---

## FB-005 — Show winning animations before Marker Cleared modal appears

**Type:** Quality of Life
**Area:** Screen routing / `apps/web/src/App.tsx`
**Status:** Implemented

### Problem

When a roll clears a marker, `applyPendingSettlement()` updates all state at once —
bankroll, payout pops, win flash, and `status: 'TRANSITION'`. React re-renders
immediately and `App.tsx` replaces `TableBoard` with `MarkerCelebration` in the same
frame. The payout pop animations, bankroll delta flash, and gold win screen flash are
all set but never rendered — `TableBoard` is already gone. The transition feels abrupt
and the player misses their winning moment.

### Root cause

`App.tsx` routes to `MarkerCelebration` the instant `status === 'TRANSITION'` with no
delay. All the celebration animations live inside `TableBoard` components
(`BettingGrid`, `DiceZone`) which are unmounted at that exact moment.

### Proposed solution

Add a `markerCelebrationReady` gate to `App.tsx` — the same pattern already used by
`pubReady`. When status becomes `TRANSITION`, start a 2-second timer. Until it fires,
keep rendering `<TableBoard />`. Once it fires, hand off to the normal
`MarkerCelebration` / `BossVictoryModal` routing.

**Changes to `App.tsx` only (~5 lines added):**

1. New state + timer wired into the existing `prevStatus` useEffect:

```typescript
const [markerCelebrationReady, setMarkerCelebrationReady] = useState(false);

// Inside the existing prevStatus useEffect:
if (prevStatus.current !== 'TRANSITION' && runStatus === 'TRANSITION') {
  setPubReady(false);
  setMarkerCelebrationReady(false);
  const t = setTimeout(() => setMarkerCelebrationReady(true), 2000);
  return () => clearTimeout(t);
}
```

2. One new branch at the top of the render chain:

```diff
  {runStatus === 'GAME_OVER'
    ? <GameOverScreen ... />
+   : runStatus === 'TRANSITION' && !markerCelebrationReady
+     ? <TableBoard />
    : runStatus === 'TRANSITION' && !pubReady && bossVictoryConfig
      ? <BossVictoryModal ... />
    ...
  }
```

**Result timeline:**

| Phase | What the player sees | Duration |
|---|---|---|
| Dice land | "POINT HIT!" result popup | 2s |
| Popup fades | Bankroll jumps, payout pops float up, gold win flash | ~0.2s |
| Soak window | `TableBoard` stays visible — player soaks in the win | 2s |
| Modal appears | `MarkerCelebration` or `BossVictoryModal` | player-gated |

Covers both normal marker clears and boss victories — both go through TRANSITION and
benefit from the soak window automatically.

**Scope: `App.tsx` only. No store changes, no component changes.**

---

## FB-006 — Session Management & Authentication

**Type:** Infrastructure / Security
**Area:** Auth / `apps/api/src/` + `apps/web/src/App.tsx`
**Status:** Implemented

### Summary

Replaced the dev-only UUID stub with production Clerk auth (Google OAuth). Validated end-to-end in production on 2026-04-11.

### What Was Built

**Auth provider:** Clerk (`@clerk/react@6.x` frontend, `@clerk/backend@3.x` API)

**Frontend (`apps/web/`):**
- `ClerkProvider` wraps the app; `useAuth` / `useUser` replace all `localStorage` identity logic
- `SignIn` / `SignUp` Clerk-hosted UI components handle the Google OAuth flow
- Clerk JWT attached as `Authorization: Bearer <token>` header on all API calls and in the Socket.IO handshake `auth` payload

**Backend (`apps/api/src/`):**
- `lib/clerkAuth.ts` — `requireClerkAuth` Fastify preHandler: verifies Clerk JWT via `verifyToken()`, attaches `req.clerkId`
- `routes/auth.ts` — `POST /api/v1/auth/provision`: upserts user record on first sign-in; handles legacy email re-association (users created before Clerk with `clerk_id = 'legacy:<uuid>'`)
- `server.ts` — Socket.IO middleware verifies Clerk JWT in handshake, resolves to internal `userId` via `resolveUserByClerkId()`
- All game routes (`rolls`, `recruit`, `mechanic`, `crew`) use `requireClerkAuth`; `req.clerkId` → `resolveUserByClerkId()` replaces `x-user-id` header

**DB migrations (run on boot in `server.ts`):**
- `clerk_id` column added to `users` (NOT NULL, unique constraint `users_clerk_id_unique`)
- `password_hash` made nullable (Clerk users have no password)
- Legacy users back-filled: `clerk_id = 'legacy:' || id::text`
- `max_bankroll_cents` column ensured

**Infrastructure:**
- `render.yaml`: `healthCheckPath: /health` added to prevent Render redeploy loop; `CLERK_SECRET_KEY` env var documented

### Key Implementation Details

- `clerkId` is always read from the verified JWT payload — never from the request body
- `.onConflictDoNothing({ target: users.clerkId })` scopes conflict suppression to the clerk_id constraint only; email conflicts surface as real errors
- Legacy email re-association: if a real Clerk user provisions with an email that matches a legacy record, the existing row's `clerk_id` is updated in-place rather than inserting a duplicate

---

## FB-007 — Tutorial & "How to Play" System

**Type:** Feature
**Area:** Onboarding / `apps/web/src/`, `apps/api/src/`
**Status:** Implemented
**UX design:** `docs/requirements/tutorial-user-journey.md`
**Technical design:** `docs/design/tutorial-technical-design.md`

### Problem

Playtesters without craps experience are hitting Floor 1 cold with no mental model of the rules. Confusion about pass line, points, and seven-outs prevents engagement with the BattleCraps-specific systems (hype, crew, markers, bosses).

### Design

Full UX/design spec: `docs/requirements/tutorial-user-journey.md`
Full technical design: `docs/design/tutorial-technical-design.md`

**Summary:**

- Tutorial auto-launches on every player's **first run**, before the Title cinematic
- Always **skippable** via a persistent "Skip Tutorial →" button
- **"How to Play"** button on `TitleLobbyScreen` lets any player replay any section at any time
- Adaptive **knowledge gate** up front: "You ever shot dice before?" branches to full tutorial (11 beats) or BattleCraps-only (4 beats)
- Guide character **"Sal the Fixer"** — in-world NPC portrait, gritty cinematic voice, appears only during tutorial
- Each beat uses a **spotlight/dim** mechanic (SVG mask overlay): table dims, relevant zone glows, player takes one real action to advance
- Tutorial flows seamlessly into the actual run — no menu return; `TITLE` cinematic fires normally after tutorial

**Tutorial paths:**

| Path | Beats | Audience |
|---|---|---|
| Full (Path A → B) | 11 beats | Craps novice |
| BattleCraps only (Path B) | 4 beats | Knows craps, new to BattleCraps |

**Main Menu "How to Play" sections:**
- Craps Basics — static reference cards (come-out, pass line, point, odds, hardways, seven-out)
- BattleCraps Rules — marker system, hype formula, gauntlet targets (reads from `@battlecraps/shared`)
- Crew & Bosses — card gallery; bosses blurred until player has reached that marker

### Implementation tickets (7 incremental shippable items)

| Ticket | Description | Size | Depends on |
|---|---|---|---|
| T-001 | DB migration + API changes (`tutorial_completed` flag) | Small | — |
| T-002 | How to Play static reference (independent, zero risk) | Medium | — |
| T-003 | Sal portrait + Knowledge Gate component | Small-Med | T-001 |
| T-004 | Tutorial overlay shell + spotlight system | Large | T-003 |
| T-005 | Interactive beats: Path A (Beats 1–7) | Large | T-004 |
| T-006 | BattleCraps beats: Path B (Beats 8–11) | Medium | T-004 |
| T-007 | Polish, completion tracking, in-game HTP access | Small-Med | T-005, T-006 |

### Key technical decisions

- **Tutorial state is isolated from the game store** — local state in `AuthenticatedApp`; `TransitionOrchestrator` untouched
- **Simulated rolls are purely visual** — no API calls, no game state changes
- **`tutorial_completed` column on `users`** — persisted via new `POST /auth/tutorial-complete` endpoint; existing users backfilled to true in migration
- **Spotlight: SVG mask approach** — `getBoundingClientRect()` on `data-tutorial-zone` / `aria-label` elements; golden ring overlay; pointer events pass through to spotlighted zone only

### Files affected

See `docs/design/tutorial-technical-design.md` §18 for the complete file change table.

---

## FB-008 — Transition Timing Overhaul

**Type:** Bug / Quality of Life
**Area:** Transition system / `TransitionOrchestrator.tsx`, `useGameStore.ts`,
          `TableBoard.tsx`, `CompCardFan.tsx`, `useFloorTheme.ts`, `ChipRain.tsx`
**Status:** Implemented

### Problem

Five timing issues were degrading the cinematic flow of game progression:

1. **VFW marker screen appears before title screen** — on new runs, the Marker 1
   intro ("VFW Hall") flashed before the title splash.
2. **Marker meter flips immediately to new limit** — bar filled to 100%, then
   instantly reset to the new marker's partial fill with no drama.
3. **Boss banner appears during ChipRain** — the boss room header rendered before
   the player reached the pub or saw any transition modal.
4. **ChipRain spills into the next round** — winning chips from the clearing roll
   re-fired on the fresh board after the pub.
5. **Comp card deals in and felt changes before victory phase** — defeating a boss
   immediately triggered the new floor's palette and comp animation before the
   BossVictory cinematic played.

### Root causes

**Cause A — Effect race in TransitionOrchestrator** (Bug 1):
Five separate `useEffect` hooks fired in the same React render cycle. Each read
stale closure values from the pre-render snapshot. The marker intro effect read
`activeTransition=null` even though the title effect already called
`setActiveTransition('TITLE')` in the same cycle, and overwrote it.

**Cause B — Instant `currentMarkerIndex` advance** (Bugs 2, 3, 5):
`applyPendingSettlement()` set `currentMarkerIndex` to the new value immediately,
even though the player was still watching the clearing animation. Three components —
`MarkerProgress`, `BossRoomHeader`, `CompCardFan` — and `useFloorTheme` all subscribed
directly to `currentMarkerIndex` and reacted before the celebration sequence completed.

**Cause C — Stale `_popsKey` on ChipRain remount** (Bug 4):
After the pub, TableBoard remounted. ChipRain's trigger effect fired on mount with the
stale `_popsKey` value from the clearing roll, and `payoutPops` was never cleared.
ChipRain re-fired the old win-rain on an otherwise fresh board.

### Solution

**Fix A:** Consolidated the five `TransitionOrchestrator` detection `useEffect` hooks
into one, with an explicit priority chain. One effect, one `setActiveTransition()` call
per firing, no stale-state overlap.

**Fix B:** Added `selectDisplayMarkerIndex` selector — returns
`celebrationSnapshot.markerIndex` during any transition window, `currentMarkerIndex`
otherwise. Switched `MarkerProgress`, `BossRoomHeader`, `CompCardFan`, and `useFloorTheme`
to this selector. Added a distinct "marker smashed" visual to `MarkerProgress`: bar locks
at 100% with an `animate-marker-smash` burst before the new target is revealed.

**Fix C:** Clear `payoutPops: null` in `clearTransition()` for marker-clear/boss-victory
completions. Added belt-and-suspenders mount guard in `ChipRain` so a stale `_popsKey` on
first render is skipped.

### Files changed

| File | Change |
|---|---|
| `apps/web/src/store/useGameStore.ts` | Added `selectDisplayMarkerIndex`; clear `payoutPops` in `clearTransition` |
| `apps/web/src/transitions/TransitionOrchestrator.tsx` | Consolidated 5 detection effects → 1 prioritized effect |
| `apps/web/src/components/TableBoard.tsx` | `MarkerProgress` + `BossRoomHeader` use display index; added "smash" animation |
| `apps/web/src/components/CompCardFan.tsx` | Use display index for threshold check |
| `apps/web/src/hooks/useFloorTheme.ts` | Use display index for floor selection |
| `apps/web/src/components/ChipRain.tsx` | Mount guard on trigger effect |
| `apps/web/tailwind.config.ts` | Added `animate-marker-smash` keyframe |

---

## FB-009 — Dice Roll Sound Effect

**Type:** Quality of Life / Audio
**Area:** `apps/web/src/hooks/useCrowdAudio.ts`, `apps/web/src/store/useGameStore.ts`
**Status:** Implemented
**Source:** Playtester feedback

### Request

> "There should be a soothing dice roll sound effect when you roll."

### Context

The game already has a fully synthesized Web Audio API audio system in `useCrowdAudio.ts` — crowd cheer on win, crowd groan on loss, mute toggle persisted to localStorage. No audio asset files exist or are needed; all sounds are generated procedurally. The dice roll sound should follow the same pattern.

"Soothing" points toward soft wooden/baize physics rather than sharp casino clattering — two short bandpass-filtered noise bursts mimicking dice settling on felt, ~200ms total, with gentle high-frequency rolloff.

### Implementation plan

**1. Add `playDiceRattle(ctx: AudioContext)` to `useCrowdAudio.ts`**
Two bandpass white-noise bursts (~80ms each, ~40ms apart) at a low amplitude. Same synthesis pattern as the existing `makeNoiseBuf` + filter + gain envelope approach already used for cheer/groan.

**2. Add `_rollKey` to the store (`useGameStore.ts`)**
A monotonic counter incremented alongside `isRolling: true` in `rollDice()`. Same pattern as `_flashKey` / `_popsKey`. Three lines total: one field in `GameState`, one initial value, one increment in `rollDice()`.

**3. Add a trigger `useEffect` in `useCrowdAudio.ts`**
Watch `_rollKey` (not `isRolling` directly, to avoid double-fire on the `false` toggle). Fires `playDiceRattle()` when `_rollKey` increments. Gated by `mutedRef` like the existing sting effects.

### Scope

~25 lines across 2 files. No new components, no assets, no config changes. Mute toggle covers it automatically.

---

## FB-010 — Boss Mechanic Framework

**Type:** Feature / Architecture
**Area:** `packages/shared/src/config.ts`, `packages/shared/src/bossRules/`, `packages/shared/src/types.ts`, `packages/shared/src/cascade.ts`, `apps/api/src/routes/rolls.ts`, `apps/web/src/transitions/phases/Boss*.tsx`, `apps/web/src/components/BossRoomHeader.tsx`
**Status:** Implemented
**Technical design:** `docs/design/boss-mechanic-technical-design.md`
**Reference:** `docs/frameworks/boss_framework.md`

### What was built

1. **Extended `BossConfig`** — 18 fields covering identity, vibe copy (dreadTagline, entryLines, ruleBlurb, victoryQuote, defeatAnnouncement), mechanic params, and comp data. Replaces the old `risingMinBets?` accessor with a `BossRuleParams` discriminated union.

2. **Boss rule hook architecture** — `packages/shared/src/bossRules/` directory mirroring the crew `execute()` pattern. Three hooks: `validateBet`, `modifyOutcome`, `modifyCascadeOrder`. One file per rule type. New boss rule = new file + one new union variant.

3. **Full boss data** — All vibe copy, rule params, and comp descriptions filled in for Sarge, Mme. Le Prix, and The Executive directly in `GAUNTLET[]`.

4. **Enforcement** — `DISABLE_CREW` suppresses the cascade entirely via `modifyCascadeOrder → []`. `FOURS_INSTANT_LOSS` sets `ctx.flags.instantLoss = true` → immediate GAME_OVER before cascade fires. `RISING_MIN_BETS` refactored from inline `rolls.ts` block to `validateBet` hook.

5. **UI components read from config** — All five boss UI components (`BossEntryDreadPhase`, `BossEntryPhase`/`BossEntryModal`, `BossVictoryPhase`, `BossVictoryCompPhase`, `BossRoomHeader`) read exclusively from `BossConfig` — no hardcoded boss strings remain.

6. **Reference document** — `docs/frameworks/boss_framework.md` covering all fields, hook interface, boss profiles, comp reference, and a "how to add a new boss" checklist.

### Files

| File | Action |
|---|---|
| `docs/frameworks/boss_framework.md` | Create |
| `packages/shared/src/config.ts` | Extend BossConfig + BossRuleParams + fill boss data |
| `packages/shared/src/bossRules/types.ts` | Create |
| `packages/shared/src/bossRules/risingMinBets.ts` | Create (refactor from inline) |
| `packages/shared/src/bossRules/disableCrew.ts` | Create (new enforcement) |
| `packages/shared/src/bossRules/foursInstantLoss.ts` | Create (new enforcement) |
| `packages/shared/src/bossRules/index.ts` | Create (registry) |
| `packages/shared/src/types.ts` | Add `instantLoss` to `TurnContextFlags` |
| `packages/shared/src/cascade.ts` | Add `modifyCascadeOrder` hook point |
| `apps/api/src/routes/rolls.ts` | Replace inline boss logic with hook calls |
| `apps/web/src/transitions/phases/BossEntryDreadPhase.tsx` | Read from config |
| `apps/web/src/transitions/phases/BossEntryPhase.tsx` | Read from config |
| `apps/web/src/transitions/phases/BossVictoryPhase.tsx` | Read from config |
| `apps/web/src/transitions/phases/BossVictoryCompPhase.tsx` | Read from config, delete REWARD_LABELS |
| `apps/web/src/components/BossRoomHeader.tsx` | Read `ruleHeaderText` from config |

---

## FB-011 — Title Lobby Screen

**Type:** Feature
**Area:** `apps/web/src/App.tsx`, `apps/web/src/components/TitleLobbyScreen.tsx`
**Status:** Implemented
**Technical design:** `docs/design/title-screen-technical-design.md`

### Problem

Every page load bootstraps immediately into the game without giving the player a chance
to choose what to do. Players with an active run have no explicit "continue" action, and
starting a new run requires a small, easily-missed button in the top-left corner with no
confirmation guard.

### Desired behavior

- Every session (page load) opens on a title screen first
- If an active run exists: offer **Continue Run** and **New Run**
- **New Run** requires an inline confirmation before wiping the current run
- The only bypass is **Play Again** from a Game Over screen — this goes directly to the
  first VFW marker screen without passing through the lobby

### Solution summary

- New `TitleLobbyScreen` component — full-screen title UI (Floor 1 theme, matches
  `TitleScreenPhase` aesthetic) with Continue/New Run buttons and an inline confirmation
  overlay
- `showTitleLobby: boolean` local state in `AuthenticatedApp` (defaults `true`)
- `bootstrap()` is deferred; called only when the user makes a choice on the lobby
- `onPlayAgain` callback bypasses the lobby entirely (`bootstrap(true)` direct call)
- The existing one-time `TITLE` cinematic transition is preserved unchanged — it is a
  different concept (first-ever player intro, not a session-start nav screen)
- Remove the top-left "NEW RUN" button, superseded by the lobby

### Files

| File | Action |
|---|---|
| `apps/web/src/App.tsx` | Refactor bootstrap flow; add lobby rendering |
| `apps/web/src/components/TitleLobbyScreen.tsx` | Create |

---

## FB-012 — Crew Expansion & Unlock System

**Type:** Feature / Architecture
**Area:** `packages/shared/src/crew/`, `packages/shared/src/types.ts`, `apps/api/src/db/`, `apps/api/src/routes/`, `apps/api/src/lib/`, `apps/web/src/components/PubScreen.tsx`, `apps/web/src/components/UnlockNotification.tsx`, `apps/web/src/store/useGameStore.ts`
**Status:** Implemented
**Technical design:** `docs/design/crew-implementation-design.md`
**Reference:** `docs/frameworks/crew_framework.md`

### Problem

The Pub screen drew randomly from the same 15 crew on every visit with no gating — players never felt progression. New players had access to high-cost Legendary crew immediately, and the original 15 were available without any in-game achievement. Additionally, come-out and blank rolls had no crew coverage, creating dead stretches where nothing fired.

### What Was Built

**Starter Roster (IDs 16–30):** Fifteen new `CrewMember` implementations, all Starter rarity, available from the first run. Designed to fire on dice-face patterns and roll types rather than bet outcomes, eliminating dead space:
- DICE: The Lookout (16), "Ace" McGee (17), The Close Call (18)
- HYPE: The Momentum (19), The Echo (20), The Silver Lining (21), The Odd Couple (22)
- TABLE: The Even Keel (23), The Doorman (24), The Grinder (25)
- PAYOUT: The Handicapper (26), The Mirror (27)
- WILDCARD: The Bookkeeper (28), The Pressure Cooker (29), The Contrarian (30)

Five of the new crew required three new cross-roll game state fields: `previousRollTotal`, `shooterRollCount`, and `pointPhaseBlankStreak`.

**Unlock System for IDs 1–15:** Each original crew member is gated behind a specific achievement across five unlock types (one-time event, per-run counter, cross-run cumulative, per-cascade event, run achievement). Unlock progress is tracked in-run via `perRunUnlockCounters` (JSONB on `runs`) and cross-run via `unlockProgress` (JSONB on `users`). Evaluated after each roll as a fire-and-forget operation in `lib/unlocks.ts`. New unlocks are written to `users.unlockedCrewIds` and emitted as an `unlocks:granted` WebSocket event. Client shows an auto-dismissing toast notification (`UnlockNotification.tsx`).

**Pub Screen Overhaul:** Hard-coded `ALL_CREW` list replaced by a `GET /crew-roster` API call that returns only crew available to the current user. Rarity badges added to crew cards. 3-card draft draws from available crew only.

### Files

| File | Action |
|---|---|
| `packages/shared/src/types.ts` | Added `previousRollTotal`, `shooterRollCount`, `pointPhaseBlankStreak` to `TurnContext`; `rarity` to `CrewMember` |
| `packages/shared/src/crew/` (15 new files) | `lookout`, `aceMcgee`, `closeCall`, `momentum`, `echo`, `silverLining`, `oddCouple`, `evenKeel`, `doorman`, `grinder`, `handicapper`, `mirror`, `bookkeeper`, `pressureCooker`, `contrarian` |
| `packages/shared/src/crew/index.ts` | Added 15 new barrel exports |
| `apps/api/src/db/schema.ts` | New columns: `runs` (+3 counters + `perRunUnlockCounters`), `users` (+`unlockProgress`), `crewDefinitions` (+`rarity`, `briefDescription`, `detailedDescription`, `unlockDescription`) |
| `apps/api/src/db/seed.ts` | All 30 crew seeded with rarity, descriptions, and unlock conditions |
| `apps/api/src/lib/crewRegistry.ts` | All 30 crew registered |
| `apps/api/src/lib/unlocks.ts` | New: `evaluateUnlocks()` — all 15 unlock conditions |
| `apps/api/src/routes/crewRoster.ts` | New: `GET /crew-roster` — availability-filtered roster with progress metadata |
| `apps/api/src/routes/recruit.ts` | Unlock gate (403 on locked crew) |
| `apps/api/src/routes/rolls.ts` | Counter maintenance in `computeNextState()`; fire-and-forget unlock evaluation |
| `apps/api/src/routes/runs.ts` | `unlockedCrewIds` included in create/fetch responses |
| `apps/web/src/components/PubScreen.tsx` | API-fetched roster, rarity badges, availability-filtered 3-card draft |
| `apps/web/src/components/UnlockNotification.tsx` | New: auto-dismissing toast for `unlocks:granted` events |
| `apps/web/src/store/useGameStore.ts` | `crewRoster`, `unlockedCrewIds`, `unlockNotification` state; `fetchCrewRoster()`, `clearUnlockNotification()` actions; `unlocks:granted` WS listener |

---

## FB-013 — Cinematic Crew Unlock Experience

**Type:** Feature / Polish
**Area:** UI / Animation / Store / API (`apps/web/src/`, `apps/api/src/`)
**Status:** Implemented (2026-05-08 — shipped in PR #17, commit f0d857a, labeled "FB-012")

### Problem

When a player unlocks a new crew member, they currently receive a small, auto-dismissing toast notification with just the crew member's name. This tells them *that* something happened, but not *why* it happened or *who* they just unlocked. There is no flavor, and it feels like a sterile system message rather than a hard-earned reward. 

Furthermore, the player has no immediate way to interact with their new reward, and if they miss the toast, they might not realize what they achieved until they dig through menus.

### Design Requirements

**1. The Cinematic "Drop" Modal (Immediate Interruption)**
* **Trigger:** The exact moment the `unlocks:granted` socket event fires, a dedicated full-screen (or large centered) modal overlay overtakes the screen.
* **Animation:** The modal should visually "drop" into the screen from above. When it hits the center, trigger a heavy screen shake (CSS or framer-motion) to give the unlock a sense of weight and impact.
* **Content:** Prominently displays the Crew emoji, name, the **unlock flavor text** ("why they showed up"), and the **brief description** (what they do).
* **CTA:** A single "Got It" button to dismiss the modal and resume gameplay.

**2. The "Next Pub" Guarantee**
* To immediately pay off the reward without forcing mid-roll roster management, the newly unlocked crew member is **guaranteed** to appear as one of the 3 draft options on the player's *very next* visit to the Pub.
* After this guaranteed appearance, the crew member enters the standard draft pool with normal rarity-based spawn odds.

**3. Persistent Unseen Queue**
* If multiple unlocks occur, or if the player refreshes the browser *before* clicking "Got It", the cinematic drop must not be lost.
* The system must track unacknowledged unlocks. The modal will continue to "drop" (re-queueing one by one) on page load until the player explicitly dismisses each one.

**4. End-of-Run Recap Celebration**
* At the conclusion of a run (whether ending in a Boss Victory or a Game Over death), a new "Unlock Recap" phase occurs.
* During this recap, the full crew card of every member unlocked *during that specific run* is dramatically "dealt" onto the screen, accompanied by a screen shake as each card lands.
* A final "Continue" button closes this recap screen and transitions the player to start their next run.

### Technical Implementation

**1. Backend / API Updates**
* **Payload Enrichment:** Modify `unlocks.ts` to enrich the `unlocks:granted` emit with the full `CrewDefinition` data (name, emoji, flavor text, etc.).
* **Acknowledgment Endpoint:** Create a `POST /api/v1/crew/acknowledge-unlock` endpoint to clear the crew ID from an `unacknowledged_unlocks` list on the user's record, ensuring persistence across refreshes.
* **Guaranteed Draft Logic:** Update `apps/api/src/routes/crewRoster.ts` to check if any crew were unlocked during the current marker phase, and if so, forcefully inject them into the 3-card draft array before filling the rest randomly.

**2. Frontend / UI Updates**
* **`UnlockModal.tsx`:** Create the new drop-and-shake modal component.
* **Store Wiring:** Replace the simple `unlockNotification: string | null` in `useGameStore.ts` with an `unacknowledgedUnlocks: UnlockPayload[]` queue.
* **Recap Phase:** Create a `VictoryRecapPhase.tsx` (or inject into existing Game Over screens) that reads `crewUnlockedThisRun` and sequences the dramatic card-dealing animations.

### Files Affected

| File | Action |
|---|---|
| `apps/web/src/components/UnlockModal.tsx` | Create: Drop-and-shake full-screen modal |
| `apps/web/src/components/UnlockNotification.tsx` | Delete: Replaced by UnlockModal |
| `apps/web/src/transitions/phases/VictoryRecapPhase.tsx` | Create/Update: Add card-dealing sequence for end of run |
| `apps/web/src/components/GameOverScreen.tsx` | Update: Trigger Recap sequence before final dismissal |
| `apps/web/src/store/useGameStore.ts` | Update: Handle persistent unlock queue and acknowledgment |
| `apps/api/src/lib/unlocks.ts` | Update: Enrich payload and track run-specific unlocks |
| `apps/api/src/routes/crew.ts` | New: Add `/acknowledge-unlock` endpoint |
| `apps/api/src/routes/crewRoster.ts` | Update: Inject guaranteed unlocks into the draft pool |

---

## FB-014 — High Roller's Club & Leaderboards

**Type:** Feature  
**Area:** Leaderboard / Title Screen / `apps/api/src/`  
**Status:** Implemented  

### Summary  
Add a comprehensive high-score and run-history system accessible from the Title Lobby. This provides meta-progression and global competition, allowing players to compare their best builds and record-breaking rolls.  

### Design Requirements  

**1. Access & Navigation**
* Accessible via a new **"High Roller's Club"** button on the `TitleLobbyScreen`.  
* Supports two primary views: **Global** (Tab 1) and **Personal** (Tab 2).  

**2. Global Tab (The Hall of Fame)**
* **High Roller's Club (Top Section):** Lists players who successfully cleared the final floor (Floor 3, Marker 2) by defeating **The Executive**.  
* **"Gone but not Forgotten" (Bottom Section):** Dedicated to players who died mid-run. Entries include the **Highest Marker Achieved** to show exactly how close they were to victory.  
* **Display Logic:** Both sections show the Top 10 by default and are internally scrollable to the Top 25.  

**3. Personal Tab (Run History)**
* Lists the active player's top 25 runs regardless of outcome (no boss-victory requirement).  
* Displayed as a single static list.  

**4. Entry Data & Tie-Breaking**
* Each entry displays: Player Name (via Clerk/Google), Bankroll, Date, and **Highest Single Roll Win**.  
* **Highest Single Roll Win** is calculated using **Amplified Profit**: `floor(BoostedProfit × FinalMultiplier)`.  
* **Expandable Drawer:** Each entry can be expanded to reveal the specific **Crew Arrangement** (5 slots) used during that run.  
* **Tie-Breaker:** In the event of identical bankrolls, the entry with more **Remaining Shooters** ranks higher.  

### Technical Implementation  

**1. Database Schema (`apps/api/src/db/schema.ts`)**
A new `leaderboard_entries` table to avoid expensive aggregate logic on the `runs` table:  
* `id` (uuid, PK)  
* `user_id` (references `users.id`)  
* `run_id` (references `runs.id`)  
* `final_bankroll_cents` (integer)  
* `highest_roll_amplified_cents` (integer)  
* `highest_marker_index` (integer)  
* `shooters_remaining` (integer)  
* `crew_layout` (jsonb - array of crew IDs)  
* `did_win_run` (boolean)  
* `created_at` (timestamp)  

**2. API Endpoints**
* `GET /api/v1/leaderboard`: Returns filtered results for Global (Winners), Global (Non-winners), and Personal.  
* `POST /api/v1/leaderboard/submit`: Internal-only logic triggered during `GAME_OVER` resolution to upsert a run into the leaderboard table if it qualifies for a top-25 slot.  

**3. UI Components**
* `LeaderboardScreen.tsx`: The main container with Tab switching.  
* `LeaderboardEntry.tsx`: The row component with the expandable crew drawer.  
* Update `TitleLobbyScreen.tsx` to include the entry point.  

### Files Affected  

| File | Action |
|---|---|
| `apps/api/src/db/schema.ts` | Add `leaderboard_entries` table |
| `apps/api/src/routes/leaderboard.ts` | New: GET and internal submission logic |
| `apps/web/src/components/TitleLobbyScreen.tsx` | Add leaderboard navigation button |
| `apps/web/src/components/LeaderboardScreen.tsx` | Create: Main leaderboard UI and tabs |
| `apps/web/src/components/LeaderboardEntry.tsx` | Create: Entry row with crew drawer |
| `packages/shared/src/types.ts` | Add `LeaderboardEntry` type definitions |

---

## FB-015 — Expanded Gauntlet (9-Floor Progression)

**Type:** Feature / Content  
**Area:** Progression / `packages/shared/src/config.ts` / `apps/web/src/lib/floorThemes.ts`  
**Status:** Implemented

### Summary  
Expand the game's core progression gauntlet from the MVP 3 floors to a full 9-floor experience. This requires defining new aesthetics, marker targets, boss rules, and comp rewards for each new venue.   

This ticket serves as the living master tracker for the 9-floor gauntlet. It will be updated iteratively as new floors are conceptualized, documented, and merged into the engine. The feature is considered complete when all 9 floors are fully playable.

### Floor Progression Tracker  

| Floor | Name | Status | Boss | Rule | Comp |
|---|---|---|---|---|---|
| **1** | The Loading Dock | 🟢 Implemented | The Foreman | `EXTORTION_FEE` | The Vig |
| **2** | VFW Hall | 🟢 Implemented | Sarge | `RISING_MIN_BETS` | Member's Jacket |
| **3** | Riverboat | 🟢 Implemented | Mme. Le Prix | `DISABLE_CREW` | Sea Legs |
| **4** | The Suite | 🟢 Implemented | The Executive | `FOURS_INSTANT_LOSS` | Golden Touch |
| **5** | The Lodge | 🟢 Implemented | The Hierophant | `TRIBUTE` | The Covenant |
| **6** | Atlantis | 🟢 Implemented | The Sovereign | `TIDAL_SURGE` | Poseidon's Favor |
| **7** | The Station | 🟢 Implemented | The Commander | `ORBITAL_DECAY` | Zero Point |
| **8** | The Signal | 🟢 Implemented | The Emissary | `FIRST_CONTACT_PROTOCOL` | The Frequency |
| **9** | The Null Space | 🟢 Implemented | The Architect | `CONVERGENCE` | *(none — final floor)* |

### Implementation Details

**Boss rule hook architecture extensions (shared across all new floors):**
- `BossRuleHooks` interface extended with two new optional hooks:
  - `modifyPayout(payoutCents, baseStakeReturned, params, state): number` — called after `settleTurn()`, before bankroll credit; only fires on winning rolls. Used by `EXTORTION_FEE`.
  - `modifySevenOut(bankrollAfterLoss, params, state): number` — called after bet-loss is deducted on a SEVEN_OUT, before `computeNextState`. Used by `TRIBUTE`.
- `modifyCascadeOrder` signature extended to `(slotCount, params, state?: BossRuleState)` — the optional `state` arg lets `CONVERGENCE` read `bossPointHits` without coupling the hook to `TurnContext`.
- `resolveCascade()` gains a 6th parameter `bossState?: BossRuleState` passed through to the hook.
- `BossRuleState` gains `covenantActive: boolean` — indicates the player holds THE_COVENANT comp, which halves the TRIBUTE drain.

**Floor 1 — The Loading Dock (`EXTORTION_FEE`):**
- Targets: $50 / $100 / $200. Boss at index 2.
- `packages/shared/src/bossRules/extortionFee.ts` — `modifyPayout` deducts `floor(profit × 0.20)` from each winning payout.
- Floor theme: sodium-vapor orange / concrete palette. `FloorAtmosphere: 'exposed'`. FloorEmblem: Share Tech Mono.
- Comp: THE_VIG — crew cash abilities pay out 20% more.
- All legacy floors renumbered +1. `floorThemes.ts` constants renamed (`FLOOR_1_THEME` → `FLOOR_2_THEME`, etc.).
- Tutorial beats updated to reference 4 floors/12 markers and The Foreman.

**Floor 5 — The Lodge (`TRIBUTE`):**
- Targets: $30,000 / $50,000 / $100,000. Boss at index 14.
- `packages/shared/src/bossRules/tribute.ts` — `modifySevenOut` seizes `floor(bankroll × tributePct)`. THE_COVENANT comp halves the drain.
- Floor theme: dark oak / amber. `FloorAtmosphere: 'occult'`.
- Comp: THE_COVENANT — direct bankroll drains from boss mechanics permanently reduced by 50%.
- TDD: `docs/design/fb-015-floor-5-lodge-tdd.md` (if present).

**Floor 6 — Atlantis (`TIDAL_SURGE`):**
- Targets: $150,000 / $250,000 / $500,000. Boss at index 17.
- No hook file — tide counter is tracked via `bossPointHits` inline in `computeNextState` in `rolls.ts`. On POINT_HIT the counter increments; at `cycleLength` (5) the surge window opens for `surgeDuration` (2) rolls with a min-bet of `surgePct` (15%) of target; then resets.
- `BossRoomHeader` shows tide pip track (5 normal + 2 surge pips) and status line.
- Floor theme: deep ocean / teal-gold. `FloorAtmosphere: 'ancient'`.
- Comp: POSEIDON'S_FAVOR — first come-out per shooter can never craps-out (treated as blank re-roll).

**Floor 7 — The Station (`ORBITAL_DECAY`):**
- Targets: $1,000,000 / $1,500,000 / $3,000,000. Boss at index 20.
- No hook file — hype decay is applied inline in `computeNextState` SEVEN_OUT branch: `hype = Math.max(hypeFloor, hype - decayAmount)`. `hypeFloor = 0.5`, `decayAmount = 0.5`. Below 1.0× hype the payout is penalized.
- `BossRoomHeader` shows current hype multiplier with yellow/red warning at <1.25× and <1.0×.
- Floor theme: midnight blue / steel. `FloorAtmosphere: 'cosmic'`.
- Comp: ZERO_POINT — hype multiplier permanently floored at 1.25× for all future floors.
- TDD: `docs/design/fb-015-floor-7-station-tdd.md`.

**Floor 8 — The Signal (`FIRST_CONTACT_PROTOCOL`):**
- Targets: $5,000,000 / $7,500,000 / $15,000,000. Boss at index 23.
- No hook file — natural nullification applied inline in `rollHandler()` in `rolls.ts`, *before* the base-game hype tick. Rolls that are NATURAL on 7 or 11 become NO_RESOLUTION blank rolls. `naturalBlocked: true` flag added to `TurnContextFlags`; `computeNextState` returns IDLE_TABLE / COME_OUT (not POINT_ACTIVE) on the NO_RESOLUTION branch when this flag is set.
- Pre-hype-tick placement is critical — placing it after the tick would incorrectly award +0.10 momentum for a blank.
- Floor theme: deep space / alien green. `FloorAtmosphere: 'alien'`.
- Comp: THE_FREQUENCY — come-out naturals award a flat bonus equal to 3% of current marker target.
- TDD: `docs/design/fb-015-floor-8-signal-tdd.md`.

**Floor 9 — The Null Space (`CONVERGENCE`):**
- Targets: $20,000,000 / $30,000,000 / $60,000,000. Boss at index 26 (final marker in gauntlet).
- `packages/shared/src/bossRules/convergence.ts` — `modifyCascadeOrder(slotCount, params, state)` returns `Array.from({ length: Math.max(0, 5 - sevenOutCount) }, (_, i) => i)`. Returns `[]` at sevenOutCount ≥ 5 (naked craps).
- `bossPointHits` repurposed as seven-out counter for this boss — increments on SEVEN_OUT (capped at 5), held on POINT_HIT. This deviates from the standard counter behavior (which normally increments on POINT_HIT).
- `TurnContext` gains optional field `bossSevenOutCount?: number`; injected by `rolls.ts` pre-cascade for CONVERGENCE only. `resolveCascade` receives `bossState` and passes it to the hook.
- Floor theme: pure black / phosphor green. `FloorAtmosphere: 'digital'`.
- `CompRewardType: 'NONE'` sentinel — no comp awarded. `BossVictoryCompPhase` calls `onAdvance()` via `useEffect` (not during render) and returns `null` immediately.
- Final marker transitions to `GAME_OVER` (not `TRANSITION`) — the recruit/comp flow is never reached.

**Marker count:** `GAUNTLET[]` now contains 27 entries across 9 floors (indices 0–26).

### Definition of Done (per Floor)  
For a floor to be marked as **Implemented**, the following components must be complete:  
1. **Engine Config:** Entry added to `GAUNTLET[]` in `packages/shared/src/config.ts` with correct marker scales.  
2. **Boss Configured:** Boss identity, vibe copy, rule params, and comp reward fully defined.  
3. **Boss Rule Hook:** Mechanic enforcement file created in `packages/shared/src/bossRules/`.  
4. **Theme Defined:** Color palette and aesthetic variables added to `apps/web/src/lib/floorThemes.ts`.  
5. **Assets:** Floor emblem/iconography generated and integrated into the transition screens.

---

## FB-016 — Mobile-First UI/UX & Readability Overhaul

**Type:** UX/UI / Accessibility  
**Area:** Global Typography / `RollLog` / Modals / Layout  
**Status:** Stashed in Feature Branch - Pending Heavy Re-Work 

### Summary  
A global UI overhaul to address severe readability issues, particularly on mobile viewports. The current reliance on sub-12px pixel fonts and low-opacity text over textured backgrounds causes eye strain. This feature introduces an "HD-Retro" typography stack, enforces strict minimum font sizes, replaces translucent text with high-contrast alternatives, and repositions the Roll Log into a mobile-friendly Bottom Sheet.

### Design Requirements  

**1. The "HD-Retro" Typography Stack (Global Sweep)** * **Enforce a strict 12px minimum** font size across the entire application.  
* **Display Font (`"Press Start 2P"`):** Restrict usage to high-level headers, titles, boss names, and critical game-state flashes (e.g., "POINT HIT").  
* **Data Font (`"Share Tech Mono"`):** Retain for numeric data, bankroll, and betting grids (enforcing the 12px minimum).  
* **Dense Text Font (NEW):** Introduce a clean, high-resolution sans-serif font (e.g., *Inter*, *Roboto*, or *Space Grotesk*) for all dense reading material. Apply this globally to: Crew ability descriptions, "How to Play" text, Transition/Boss Modals, and the Roll Log.  

**2. High Contrast & Solid Colors** * **Remove Low-Opacity Text:** Eliminate styles like `text-white/30`. Replace with solid, low-luminance colors (e.g., a solid gray or dimmed gold).  
* **Opaque Data Panels:** Data-heavy panels must use solid, opaque backgrounds (e.g., `#0f2a1d` `felt-dark`) with heavy borders to completely block out the table felt texture behind them.  
* **Universal Text Shadows:** Apply a hard 1px drop-shadow (`text-shadow: 1px 1px 0px #000`) to any text floating directly over the table to guarantee contrast.  

**3. Roll Log Bottom Sheet** * **Convert to Drawer:** Replace the floating bottom-right `RollLog` box with a mobile-standard Bottom Sheet component.  
* **Collapsed State (Trigger):** A prominent "View Log" button or tab anchored at the bottom of the screen. **Crucial:** The trigger must be positioned so it does not overlap or obscure the Crew Portrait rail.  
* **Expanded State:** Tapping the trigger slides the drawer up from the bottom, occupying ~60-80% of the screen with a dark, opaque background. Displays the full transaction history using the new sans-serif/mono fonts.  

**4. Tutorial State Compatibility** * The `SpotlightMask` in the tutorial relies on `getBoundingClientRect()`. Since the Roll Log is now hidden inside a drawer, the tutorial state machine must be updated.  
* If a tutorial beat requires highlighting the Roll Log, the system must programmatically force the drawer open (`isOpen = true`) *before* the spotlight calculates its position, and automatically close it when the player advances the beat.  

### Files Affected (Estimated)  

| File | Action |
|---|---|
| `apps/web/tailwind.config.ts` | Add new sans-serif font to the theme family |
| `apps/web/src/index.css` | Import new font; add global text-shadow utility classes |
| `apps/web/src/components/RollLog.tsx` | Complete refactor into a Bottom Sheet layout |
| `apps/web/src/components/PubScreen.tsx` | Typography updates for Crew descriptions |
| `apps/web/src/components/CompCardFan.tsx` | Typography updates for comp text |
| `apps/web/src/components/tutorial/*` | Typography updates globally |
| `apps/web/src/contexts/TutorialContext.tsx` | Add state control to programmatically open the Roll Log drawer |
| `apps/web/src/transitions/phases/*` | Typography updates for all transition modals |

---

## FB-017 — Tutorial Replay & State Reset

**Type:** Feature / UX  
**Area:** API Auth / `AuthenticatedApp` / `HowToPlayScreen`  
**Status:** Pending Implementation  

### Summary  
Allow players to manually trigger a replay of the interactive tutorial from the "How to Play" screen. This requires a dedicated backend state reset to re-authorize the use of `cheat_dice` simulated rolls, along with frontend safety guards to prevent accidental deletion of active runs.

### Design Requirements  

**1. Access & UI Placement**
* Add a prominent "Replay Interactive Tutorial" button pinned to the bottom of the `SectionPicker` view inside `HowToPlayScreen.tsx`.
* The button should be visually distinct from the static reading sections (e.g., using the `chip.red` or `gold.dim` theme colors) to indicate it is an executable action.

**2. The Active Run Guard (Safety Check)**
* When the replay button is clicked, the system must check if the player currently has an active, saved run.
* **If an active run exists:** Show a confirmation modal (similar to the "New Run" guard) stating: *"Starting the tutorial will abandon your current run. Are you sure?"*
* **If no active run exists (or upon confirmation):** Proceed with the state reset.

**3. Application Flow & State Reset**
* Triggering the replay must unmount the `HowToPlayScreen` and `TitleLobbyScreen`.
* The system calls the new API endpoint to reset the backend flag.
* `AuthenticatedApp` resets its local state (`tutorialCompleted = false`, `tutorialGateDismissed = false`), which automatically mounts the `KnowledgeGate` and begins the tutorial flow on a fresh Floor 1 board.
* If an active run was abandoned, the system must properly wipe/reset that run in the database (leveraging the existing "New Run" logic) before the tutorial mounts.

### Technical Implementation  

**1. Backend API (`apps/api/src/routes/auth.ts`)**
* Create a new `POST /api/v1/auth/tutorial-reset` endpoint.
* **Logic:** `UPDATE users SET tutorial_completed = false WHERE clerk_id = req.clerkId;`
* This correctly re-authorizes the `POST /api/v1/runs/:id/roll` endpoint to accept the `cheat_dice` payloads required for Beats 1, 5, and 6.

**2. Frontend Wiring (`apps/web/src/App.tsx`)**
* Create a `handleReplayTutorial` function in `AuthenticatedApp`.
* Pass this function down through `<TitleLobbyScreen />` to `<HowToPlayScreen />`.
* Inside `handleReplayTutorial`:
  1. Await the `POST /tutorial-reset` API call.
  2. If abandoning an active run, trigger the existing "abandon run" store action.
  3. `setTutorialCompleted(false)`
  4. `setTutorialGateDismissed(false)`
  5. `setShowHowToPlay(false)` / `setShowTitleLobby(false)` to return to the game board context.

### Files Affected  

| File | Action |
|---|---|
| `apps/api/src/routes/auth.ts` | Add `POST /tutorial-reset` endpoint |
| `apps/web/src/App.tsx` | Add `handleReplayTutorial` logic and prop drilling |
| `apps/web/src/components/TitleLobbyScreen.tsx` | Propagate `onReplayTutorial` prop |
| `apps/web/src/components/tutorial/HowToPlayScreen.tsx` | Add action button and confirmation modal guard |

---

---

## FB-018 — Playtester Feedback System (Deep Context)

**Type:** Research / QoL
**Area:** UI / API / `TitleLobbyScreen`
**Status:** Implemented

### Problem
As the game enters Beta, there is no formal channel to capture bug reports, sentiment, or feature ideas from playtesters. Relying on manual messages results in "low-signal" feedback where the developer has to guess the game state during a bug.

### Proposed Solution
An in-game feedback modal accessible from the Title Lobby.

**1. Entry Point:** A "Submit Feedback" link or button anchored on the `TitleLobbyScreen`.
**2. The Modal UI:**
   - **Type Selector:** Dropdown for `Bug`, `Sentiment`, `Idea`.
   - **Vibe Rating:** A 1-5 star or chip rating (optional).
   - **Comment Box:** Multi-line text area for the user's observation.
**3. The "Deep Context" Payload:**
   Every submission automatically attaches a `context` JSON object containing:
   - `floor`: current floor index.
   - `bankroll`: current bankroll in cents.
   - `crew`: array of active crew IDs.
   - `history`: the last 10 entries from the game's roll log.
   - `metadata`: device type (mobile/desktop) and session duration.

### Technical Implementation
- **API:** New `POST /api/v1/feedback` endpoint.
- **DB:** New `feedback_submissions` table (User ID, Type, Rating, Comment, Context JSON, Timestamp).
- **Frontend:** A standalone `FeedbackModal` component; triggered via a new action in `useGameStore` to pull the current state snapshot for the payload.

### Files Affected (Estimated)

| File | Action |
|---|---|
| `apps/api/src/db/schema.ts` | Add `feedback_submissions` table |
| `apps/api/src/routes/feedback.ts` | New: POST feedback endpoint |
| `apps/web/src/store/useGameStore.ts` | Add state/actions for context capture |
| `apps/web/src/components/TitleLobbyScreen.tsx` | Add trigger link/button |
| `apps/web/src/components/FeedbackModal.tsx` | Create: New feedback UI |

---

## FB-019 — Versioning and Release Notes

**Type:** Feature / Infrastructure
**Area:** Build Pipeline / UI / `TitleLobbyScreen`
**Status:** Implemented

### Summary

Establish an automated Beta versioning system and an in-game Release Notes UI. This will help playtesters track updates, understand what new features or fixes have been deployed, and provide accurate version numbers when submitting bug reports, bridging the gap between Git history and the player experience.

### Design Requirements

**1. Automated Semantic Versioning (SemVer)**
* The game is currently in Beta, utilizing the `v0.MINOR.PATCH` structure.
* **Patch Increments (`v0.X.+1`):** Any production push containing only `fix`, `chore`, or `KI-xxx` commit messages increments the Patch version (e.g., `v0.2.5` → `v0.2.6`).
* **Minor Increments (`v0.+1.0`):** Any push containing `feat` or `FB-xxx` increments the Minor version and resets the Patch version to zero (e.g., `v0.2.6` → `v0.3.0`).

**2. Title Screen UI & "New" Indicator**
* The current version (e.g., `v0.3.0`) is displayed on the `TitleLobbyScreen` as a clickable text button.
* **"New" Badge:** The system checks the browser's `localStorage` for the last seen version. If the active game version is newer, a prominent "NEW" badge or dot appears next to the version number.
* Clicking the version number updates `localStorage` (dismissing the badge for future sessions) and opens the Release Notes Modal.

**3. Release Notes Modal**
* **Header:** Displays the current version prominently.
* **Current Push:** Lists the formatted commit messages, features, and fixes included in the most recent deployment.
* **History:** A scrollable timeline showing previous versions and their respective changelogs.

### Technical Implementation

**1. Build Pipeline Script (`scripts/generate-release-notes.js`)**
* Create a Node script that runs during the build step (`npm run build`).
* The script parses the `git log`, applies the SemVer math based on commit message prefixes since the last baseline, and generates a static `apps/web/src/lib/releaseNotes.json` file.

**2. State Management (`localStorage`)**
* Introduce a `battlecraps_last_seen_version` key in the browser's `localStorage`.
* On mount of `TitleLobbyScreen`, compare this value against `releaseNotes[0].version` to determine if the "New" indicator should render.

**3. Frontend Components**
* **`VersionDisplay.tsx`:** The clickable trigger component for the title screen.
* **`ReleaseNotesModal.tsx`:** The modal UI that maps over the imported `releaseNotes.json` to render the scrollable history.

### Files Affected

| File | Action |
|---|---|
| `package.json` | Add pre-build script hook |
| `scripts/generate-release-notes.js` | Create: Git parsing and JSON generation logic |
| `apps/web/src/components/TitleLobbyScreen.tsx` | Integrate `VersionDisplay` component |
| `apps/web/src/components/VersionDisplay.tsx` | Create: Render version text and "New" badge |
| `apps/web/src/components/ReleaseNotesModal.tsx` | Create: Scrollable modal reading from JSON |
| `apps/web/src/lib/releaseNotes.json` | Auto-generated target (add to `.gitignore` and `.claudeignore`) |

---

## FB-020 — 3D Physics Dice Animation (Three.js + cannon-es)

**Type:** Quality of Life / Polish
**Area:** `apps/web/src/components/DiceZone.tsx`, `apps/web/src/index.css`
**Status:** Attempted to Implement - Total Shitshow - Stashed in Feature Branch

### Problem

The current dice are 2D flat `<div>` elements animated with CSS keyframes. The "3D" effect is an illusion created by oscillating `rotateX`/`rotateY` values baked into keyframe percentages. While functional, it lacks the visceral physicality that makes rolling dice satisfying — there is no real depth, no true tumble, no sense of weight.

The reference implementation (Three.js + cannon-es) renders actual 3D geometry in a WebGL canvas with lighting, shadows, and rigid-body physics. The dice have mass, bounce off surfaces with real restitution, and spin in ways that can't be replicated with CSS transforms.

### Core Engineering Challenge: Guided Physics

In the reference implementation, physics determines the dice outcome — random initial conditions produce a random result. BattleCraps is the inverse: **the server determines the outcome via crypto RNG**, and the animation is purely decorative. The physics simulation cannot be the source of truth.

This requires a "guided physics" approach: run the real cannon-es simulation for visual drama, then correct the final resting orientation to match the server-determined result before the player can read the face. Three strategies exist:

| Strategy | Mechanism | Tradeoff |
|---|---|---|
| **Re-simulation** | Re-run with new random initial conditions until the physics naturally produces the correct face | Unpredictable timing; may loop many times for rare faces |
| **Lookup table** | Pre-compute per-face initial throw vectors that reliably produce each value | Looks repetitive after a few rolls; fragile if physics params change |
| **Late snap** (recommended) | Run real physics; in the final ~100ms as velocity approaches zero, lerp the die rotation to the correct face orientation | Imperceptible if timed well; one-time calibration effort |

The late-snap approach is recommended: it preserves the organic drama of the throw, and the correction window is invisible because the die is nearly still when it fires.

### What Needs to Be Built

**1. New dependencies**

```
three          ~170KB gzipped   3D WebGL renderer
cannon-es      ~50KB gzipped    Rigid-body physics engine (maintained cannon.js fork)
```

Total bundle impact: ~220KB addition. Acceptable for a game client; worth noting.

**2. `DiceZone.tsx` — primary rewrite target**

The dice rendering section (the two `Die` `<div>` components and their container) is replaced with a `<canvas>` element managed by a new `useDicePhysics` hook or inline ref logic. The `throwPhase` state machine concept is preserved but drives physics initial conditions instead of CSS class toggles:

- `idle` → canvas shows static dice at rest
- `throwing` → apply random throw impulse + spin torque to cannon-es bodies; start render loop
- `tumbling` → physics simulation running; Three.js render loop syncs mesh transforms from physics bodies each frame
- `landing` → velocity threshold crossed; late-snap lerp fires; render loop slows to idle

The `<canvas>` replaces the dice `<div>`s in the JSX. Everything outside the dice display box (roll button, result popup overlay, delta flash, wall flash trigger, `--dice-travel` measurement) is unchanged.

Three.js scene requirements:
- `WebGLRenderer` targeting the canvas element; `antialias: true`; transparent background so the felt shows through
- `BoxGeometry(1, 1, 1)` per die with a `MeshStandardMaterial` per face (pip textures or programmatic dot geometry)
- `DirectionalLight` + `AmbientLight` matching the current floor theme colors (readable from `useFloorTheme`)
- `PlaneGeometry` floor and back-wall collision planes in the cannon-es world; invisible in Three.js

cannon-es world requirements:
- `Body` per die with mass ~0.1, `linearDamping: 0.3`, `angularDamping: 0.4`
- `Plane` floor body at y=0; `Plane` back-wall body at the appropriate z depth
- Fixed-timestep world step (`world.step(1/60, delta, 3)`) called in the render loop for frame-rate-independent behavior
- Throw impulse applied at `throwPhase='throwing'`: upward + forward velocity vector + random angular velocity

Face-up detection (needed for the late-snap correction):
```typescript
// For each die body, test which face normal is most aligned with world up (0,1,0)
const faceNormals = [
  new Vec3(1,0,0), new Vec3(-1,0,0),  // 1, 6
  new Vec3(0,1,0), new Vec3(0,-1,0),  // 2, 5
  new Vec3(0,0,1), new Vec3(0,0,-1),  // 3, 4
];
// bodyQuaternion.vmult(normal) → world-space normal; argmax(dot(n, up))
```

Late-snap trigger: when `body.velocity.length() < SNAP_THRESHOLD` (empirically ~0.05), compute target quaternion for the correct face from `lastDice`, then `slerp` the body quaternion over ~80ms.

**3. `apps/web/src/index.css`**

Remove the three main dice animation keyframes: `dice-throw`, `dice-tumble`, `dice-land`. The `dice-converge`, `dice-gold-glow`, `point-ring-set`, `point-ring-hit`, result popup, and all other animations are untouched — they remain CSS-driven and apply on top of the canvas.

**4. Zustand store — no changes**

`lastDice`, `pendingSettlement`, `applyPendingSettlement`, the cascade queue, and all socket event handlers are identical. The physics renderer consumes the same `lastDice` selector it does today.

### What Stays Identical

- All server-side game logic (RNG, payout, cascade, settlement)
- The `useGameStore` state shape and all socket event handling
- The roll button, min-bet label, and disabled-state logic in `DiceZone.tsx`
- Result popup (NATURAL, POINT HIT, etc.), wall flash, delta flash, point ring
- Crew portrait cascade timing and `applyPendingSettlement` gating
- All other components — `TableBoard`, `BettingGrid`, `CrewPortrait`, etc.

### Risks

- **Late-snap visibility:** If the die is still moving perceptibly when the snap fires, the correction is noticeable. Requires empirical tuning of `SNAP_THRESHOLD` and lerp duration.
- **Performance:** A cannon-es + Three.js render loop adds CPU/GPU load. Should be profiled on low-end mobile (relevant to FB-016 goals).
- **Floor theme lighting:** The Three.js scene lights should respond to floor theme changes to avoid the dice looking visually detached from the table felt.
- **`DiePlaceholder` parity:** The current initial state (no dice shown) uses placeholder `<div>`s. The canvas equivalent needs a matching idle state.

### Files Affected

| File | Action |
|---|---|
| `apps/web/src/components/DiceZone.tsx` | Replace `Die`/`DiePlaceholder` divs with `<canvas>`; rewrite throw animation to drive cannon-es physics; add face-up detection + late-snap correction |
| `apps/web/src/index.css` | Remove `dice-throw`, `dice-tumble`, `dice-land` keyframes |
| `apps/web/package.json` | Add `three` and `cannon-es` dependencies |

---

## FB-021 — "NBA Jam" Style Dice Hype Visualization (2D CSS & Canvas Hybrid)

**Type:** Feature / Polish
**Area:** Dice Rendering / `DiceZone.tsx` / `useGameStore.ts`
**Status:** Implemented
**Dependencies:** None (Decoupled from 3D physics rewrite)

### Summary

Introduce an "NBA Jam" style visual indicator for the Hype multiplier to give players a visceral, non-UI read on their current momentum. As the Hype multiplier climbs, the CSS dice "heat up," emit smoke, and eventually catch fire. This feature overlays retro 2D particle effects and CSS filters onto the existing DOM-based dice animations, avoiding the overhead of a full 3D physics engine.

### Design Requirements

**1. Hype Thresholds & Visual Tiers**
The dice visuals transition through three distinct phases based on the current Hype multiplier:
* **Tier 1: Base (Hype < 1.5x)** — Standard dice. No effects.
* **Tier 2: Heating Up (Hype 1.5x – 2.5x)** — Dice faces take on a reddish-orange tint. A faint, dark smoke particle trail follows the dice through the air during the `dice-throw` and `dice-tumble` phases.
* **Tier 3: On Fire (Hype > 2.5x)** — Dice take on a glowing gold/orange tint. A vibrant fire trail and heavy smoke particles emit from the dice during the throw.

**2. Idle State & Pulsating Glow**
When the dice are resting in the `DiceZone` waiting for the player to roll:
* The dice emit a subtle, slow-rising smoke to remind the player they are currently "hot."
* The dice container emits a glowing aura (via CSS `drop-shadow`). This glow **pulsates**, and the frequency of the pulse scales dynamically with the exact Hype multiplier level (e.g., faster throbbing at 3.5x than at 2.6x).

**3. Arcade UI Flashes**
Crossing a tier threshold triggers a localized, retro arcade-style text flash over the table:
* Crossing 1.5x triggers: **"HEATING UP!"**
* Crossing 2.5x triggers: **"ON FIRE!"**

### Technical Implementation

**1. CSS Styling & Pulsation**
* Use CSS `filter: sepia(1) saturate(5) hue-rotate(-30deg)` (or similar combinations) dynamically applied to the Die `<div>` to tint them without needing new sprite assets.
* Drive the idle pulsation by passing a CSS variable to the dice container: `style={{ '--pulse-speed': `${calculatePulse(hypeMultiplier)}s` }}`.
* Create a new `@keyframes hype-pulse` in `index.css` that utilizes this variable to animate a `drop-shadow` filter.

**2. 2D Canvas Particle Emitter (`DiceZone.tsx`)**
* Insert a `pointer-events-none` full-width/height `<canvas>` element absolutely positioned exactly behind the dice container.
* Create a `useParticleTrail` hook containing a `requestAnimationFrame` loop.
* **Tracking:** During a roll, the loop uses `getBoundingClientRect()` (or reads the computed transform matrix) of the two dice `<div>`s to find their current screen X/Y coordinates.
* **Emission:** The canvas draws simple 2D primitives (circles/squares) fading out over time at those coordinates, simulating fire and smoke trails matching the CSS trajectory.

**3. UI Flash Triggers (`useGameStore.ts`)**
* Introduce logic during `settleTurn` to detect if the newly calculated Hype multiplier crosses the 1.5x or 2.5x boundaries compared to the previous turn.
* Dispatch an ephemeral trigger (similar to `_flashKey` or `_popsKey`) to render a new `<HypeFlash />` overlay component.

### Files Affected

| File | Action |
|---|---|
| `apps/web/src/components/DiceZone.tsx` | Add background `<canvas>` layer; wire up `requestAnimationFrame` coordinate tracking; apply dynamic CSS inline variables for tint/pulse |
| `apps/web/src/index.css` | Add `@keyframes hype-pulse` and related utility classes |
| `apps/web/src/components/HypeFlash.tsx` | Create: CSS-animated retro text popup for "HEATING UP" and "ON FIRE" |
| `apps/web/src/store/useGameStore.ts` | Add threshold detection logic in settlement; add flash trigger state |

---

## FB-022 — Drag-and-Drop Crew Rail Sorting

**Type:** Feature / UX
**Area:** Crew System / `TableBoard.tsx`, `CrewPortrait.tsx`, `useGameStore.ts`
**Status:** Implemented
**Technical design:** `docs/design/fb-022-crew-rail-dnd-tdd.md`

### Summary

The crew system currently dictates the cascade order automatically. Because cascade sequence deeply impacts hype multipliers and specific ability synergies, allowing players to manually reorder their active crew members elevates the system from a passive collection mechanic into an active deck-building/puzzle mechanic. This feature implements smooth, inline drag-and-drop sorting on the crew rail.

### Design Requirements

**1. Inline Sorting & Safety Constraints**
* **Fluid Reordering:** Players should be able to drag a `CrewPortrait` directly on the rail, with the other portraits smoothly shifting out of the way. No separate "Edit Mode" button is required.
* **Drag-Delay (Mobile Safety):** Because the portraits sit near the active betting grid, dragging must require a short hold (e.g., 150ms activation constraint). This prevents normal taps or scrolls from accidentally picking up a crew member.
* **Timing & Lockout:** The entire rail must lock down (disable dragging) the instant `isRolling` becomes true. It remains locked through the roll resolution and cascade phase, unlocking only after `turn:settled` animations complete.

**2. State Syncing**
* Reordering must feel instant on the client (optimistic UI update).
* Once a drop is completed, the new layout must sync with the server so the next roll's cascade executes in the correct order.

### Technical Implementation

**1. React Drag-and-Drop Library**
`@dnd-kit/core`, `@dnd-kit/sortable`, and `@dnd-kit/utilities` added to the frontend. `PointerSensor` + `TouchSensor` with a 150ms activation constraint prevent accidental drags on the betting grid.

**2. HTTP over WebSocket**
Reorder persists via `POST /api/v1/runs/:id/crew/reorder` (not WebSocket — all mutations are HTTP per the architectural contract). Body: `{ slotOrder: number[] }` where `slotOrder[newPos] = oldPos`. Server remaps `crewSlots`, writes with an optimistic lock on `updatedAt`, returns `{ crewSlots }`. `rolls.ts` required no changes — it already iterates `crewSlots` in index order.

**3. Frontend Wiring**
`DndContext` + `SortableContext` wrap the crew rail in `TableBoard.tsx`. `slotIds: string[]` (`["slot-0"…"slot-4"]`) is stored in Zustand and passed to `SortableContext` — React keys and `useSortable` IDs key off these stable strings. `handleDragEnd` resolves indices via `slotIds.indexOf()`. The `useSortable` hook in `CrewPortrait.tsx` is `disabled` when `isEmpty || isRolling`. Sensors are emptied (`[]`) when `isRolling || isCascading` to lock the rail during rolls and cascade animations. A `useEffect` on `isDragging` calls `cancelHold()` to prevent the FIRE countdown completing mid-drag.

**4. `slotOrder` Permutation Bug Fix**
The initial `findIndex`-based permutation derivation (`previousSlots.findIndex(s => s === newSlots[newPos])`) produced duplicate indices when multiple slots were `null` (all `null === null` comparisons resolved to the first null's index). The server's duplicate-check rejected these as 422, triggering rollback and a visible snap-back. Fixed by computing the inverse permutation mathematically from `oldIndex`/`newIndex` directly.

### Files Changed

| File | Action |
|---|---|
| `apps/web/package.json` | Added `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` |
| `apps/api/src/routes/reorder.ts` | **New** — `POST /runs/:id/crew/reorder` handler |
| `apps/api/src/server.ts` | Registered `reorderPlugin` |
| `apps/web/src/store/useGameStore.ts` | Added `slotIds` state + `reorderCrew` action |
| `apps/web/src/components/TableBoard.tsx` | `DndContext` + `SortableContext` + `handleDragEnd` |
| `apps/web/src/components/CrewPortrait.tsx` | `useSortable` hook wiring + `cancelHold` on drag |

---

## FB-023 — Dynamic Crew Hiring Costs

**Type:** Balance / Architecture
**Area:** Crew Recruitment / `packages/shared/src/config.ts`, `apps/api/src/routes/recruit.ts`, `apps/api/src/routes/crewRoster.ts`, `apps/web/src/components/PubScreen.tsx`
**Status:** Implemented (shipped alongside FB-015 and FB-024)

### Problem

Crew `baseCost` is an absolute dollar value baked into each of the 30 crew files, originally calibrated for the old 3-floor gauntlet that started at the VFW Hall (~$300 bankroll at first pub). With the Loading Dock added as Floor 1, this breaks in both directions:

- **Too expensive early:** After clearing Loading Dock marker 0 ($50 target), bankroll is ~$52–70. Common starter crew cost $60–130 — sometimes more than the entire stack. Hiring isn't a strategic decision, it's a coin flip on whether you can afford anything.
- **Too cheap late:** By the Riverboat, even a $425 Legendary (Whale) is ~10% of bankroll. By the Strip it's noise. The hiring decision carries no weight at floors 3 and 4.

The root cause is structural: absolute costs cannot span a 250× bankroll range (Loading Dock pub ~$55 → Strip late-game $8,000+) and stay meaningful at both ends.

### Solution

Replace the static `baseCost` field with **dynamic pricing computed at hire time**, anchored to the cleared marker's max bet and scaled by rarity. The cleared marker's max bet is already a known, in-game concept (10% of marker target) and expresses cost naturally as "N max bets" — a unit that scales with the stakes everywhere in the game.

**Formula:** `actualCostCents = RARITY_COST_MULTIPLIERS[crew.rarity] × getMaxBet(clearedMarkerTargetCents)`

**Rarity multiplier table:**

| Rarity | Multiplier | Dock m0 ($5 max) | VFW m0 ($30 max) | Riverboat m0 ($150 max) | Strip m0 ($600 max) |
|---|---|---|---|---|---|
| Starter | 4× | $20 | $120 | $600 | $2,400 |
| Common | 6× | $30 | $180 | $900 | $3,600 |
| Uncommon | 8× | $40 | $240 | $1,200 | $4,800 |
| Rare | 12× | $60 | $360 | $1,800 | $7,200 |
| Epic | 18× | $90 | $540 | $2,700 | $10,800 |
| Legendary | 25× | $125 | $750 | $3,750 | $15,000 |

At every pub, a Starter hire costs ~27–36% of the cleared marker target — a real decision, consistently. Legendary is always a major investment; it's aspirational at Loading Dock and achievable but significant at the Strip.

The `clearedMarkerTarget` is the target of the marker the player just cleared — the pub they are currently in. This is the natural anchor: prices are proportional to what you just won, not what you're about to face.

### Retirement of `baseCost`

`baseCost` (and its DB counterpart `base_cost_cents` on `crew_definitions`) becomes vestigial. It should be removed from:
- The `CrewMember` interface in `types.ts`
- All 30 crew implementation files
- The `crew_definitions` DB schema (Drizzle migration)
- The DB seed data

Removing it cleanly is preferable to keeping a dead field that will confuse future contributors. `RARITY_COST_MULTIPLIERS` in `config.ts` becomes the single source of truth for crew cost.

### Technical Implementation

**1. `packages/shared/src/config.ts`**
- Add `RARITY_COST_MULTIPLIERS: Record<CrewRarity, number>` constant with the table above.
- Add `getCrewHireCost(rarity: CrewRarity, clearedMarkerTargetCents: number): number` helper — pure function, returns `RARITY_COST_MULTIPLIERS[rarity] × getMaxBet(clearedMarkerTargetCents)`.

**2. `packages/shared/src/types.ts`**
- Remove `readonly baseCost: number` from `CrewMember` interface.
- Add `CrewRarity` type alias (extract from the existing inline union on `rarity` field) so `RARITY_COST_MULTIPLIERS` can be typed against it.

**3. All 30 crew files (`packages/shared/src/crew/*.ts`)**
- Remove the `baseCost` field from each crew object.

**4. `apps/api/src/db/schema.ts`**
- Drop `baseCostCents` column from `crewDefinitions` table (Drizzle migration).

**5. `apps/api/src/db/seed.ts`**
- Remove `baseCostCents` from all 30 seed entries.

**6. `apps/api/src/routes/recruit.ts`**
- Replace `crewDef.baseCostCents` affordability check with `getCrewHireCost(crewDef.rarity, clearedMarkerTargetCents)`.
- The `clearedMarkerTargetCents` is derivable from `run.currentMarkerIndex - 1` → `GAUNTLET[clearedIndex].targetCents`. Since the recruit route fires during `TRANSITION` status (after a marker clear), `currentMarkerIndex` has already been incremented to the new value, so the cleared marker index is `currentMarkerIndex - 1`.

**7. `apps/api/src/routes/crewRoster.ts`**
- Include `hireCostCents: getCrewHireCost(crew.rarity, clearedMarkerTargetCents)` in each crew entry returned by the pub draft response. The client must not compute costs independently — receiving it from the server is the single source of truth.

**8. `apps/web/src/components/PubScreen.tsx`**
- Replace reads of `crew.baseCost` with the `hireCostCents` field returned from `/crew-roster`.
- Update any cost display formatting accordingly.

### Files Affected

| File | Action |
|---|---|
| `packages/shared/src/config.ts` | Add `RARITY_COST_MULTIPLIERS` + `getCrewHireCost()` helper |
| `packages/shared/src/types.ts` | Remove `baseCost` from `CrewMember`; extract `CrewRarity` type alias |
| `packages/shared/src/crew/*.ts` (30 files) | Remove `baseCost` field from each crew object |
| `apps/api/src/db/schema.ts` | Drop `base_cost_cents` column from `crew_definitions` (migration) |
| `apps/api/src/db/seed.ts` | Remove `baseCostCents` from all 30 seed entries |
| `apps/api/src/routes/recruit.ts` | Replace `baseCostCents` affordability check with `getCrewHireCost()` |
| `apps/api/src/routes/crewRoster.ts` | Include computed `hireCostCents` in draft response |
| `apps/web/src/components/PubScreen.tsx` | Read `hireCostCents` from roster response instead of `crew.baseCost` |

---

## FB-024 — Dynamic Crew Additive Scaling

**Type:** Balance / Architecture
**Area:** Crew Cascade / `packages/shared/src/types.ts`, `packages/shared/src/config.ts`, `packages/shared/src/crew/*.ts`
**Status:** Implemented (shipped alongside FB-015 and FB-023)
**Depends on:** FB-023 (shares the same crew-file pass; implemented together)

### Problem

Ten crew members add a flat cent value to `ctx.additives` each time they fire. Like `baseCost`, these amounts were calibrated for the old 3-floor gauntlet starting at VFW Hall. They now break in both directions across the 4-floor range:

- **Too powerful early:** At Loading Dock (max bet $5), Ace McGee's $50 additive is 10× the max bet — it fires on ~31% of rolls and dwarfs the actual bet profit. The flat amounts overwhelm normal game economics at low stakes.
- **Trivial late:** By the Riverboat and Strip, $30–$100 additives are a rounding error. Shark's $100 on a Point Hit is less than 3% of a typical Strip roll's gross profit. The crew might as well not be in the slot.

The ten affected crew, their triggers, and current flat amounts:

| Crew | Rarity | Flat Amount | Trigger | Approx. Frequency |
|---|---|---|---|---|
| Grinder | Starter | $30 | `NO_RESOLUTION` (blank point roll) | Moderate |
| Doorman | Starter | $40 | Any come-out (NATURAL / CRAPS_OUT / POINT_SET) | High — every come-out |
| Ace McGee | Starter | $50 | Either die shows 1 | ~31% of all rolls |
| Big Spender | Uncommon | $50 | Hardway win | Low |
| Bookkeeper | Starter | $60 | Every 3rd shooter roll | Moderate |
| Contrarian | Starter | $75 | This roll total < last roll total | ~Moderate (after first roll) |
| Even Keel | Starter | $80 | Both dice even | ~25% of rolls |
| Close Call | Starter | $100 | Dice values differ by exactly 1 | ~28% of rolls |
| Pressure Cooker | Starter | $100 + 0.5× hype | 5th consecutive blank point roll | Rare |
| Shark | Rare | $100 | `POINT_HIT` | Moderate |

**The Regular** and **Floor Walker** are already correctly designed — The Regular adds `ctx.bets.passLine` and Floor Walker refunds `ctx.bets.passLine`, both inherently proportional to current stakes. No change needed for either.

### Solution

Replace each flat `ADDITIVE_BOOST` constant with an `ADDITIVE_MULT` coefficient (a fractional multiple of the current marker's max bet) and compute the actual additive at execute time. This makes every additive crew's contribution scale with the floor, exactly as hiring costs scale in FB-023.

**Formula:** `actualAdditive = Math.round(ADDITIVE_MULT × getMaxBet(ctx.markerTargetCents))`

**Calibration principle:** A typical max-bet pass+odds roll on a 6 or 8 produces approximately 7× maxBet in gross profit (1× pass line + 6× odds at 6:5 with 5× odds cap). An additive of 1× maxBet therefore contributes ~14% to that typical roll's profit — a noticeable but not dominant bump. That's the right baseline. Trigger frequency drives the final coefficient: a crew that fires every come-out should boost less per-fire than one that fires only on rare conditions.

**Proposed coefficient table:**

| Crew | Trigger Frequency | Proposed `ADDITIVE_MULT` | Effective at Dock m0 ($5) | Effective at Strip m0 ($600) |
|---|---|---|---|---|
| Doorman | High (every come-out) | 0.5× | $2.50 → $3 | $300 |
| Grinder | Moderate (blanks only) | 0.75× | $3.75 → $4 | $450 |
| Ace McGee | Moderate-high (~31%) | 0.75× | $3.75 → $4 | $450 |
| Bookkeeper | Moderate (every 3rd) | 1.0× | $5 | $600 |
| Contrarian | Moderate (~after 1st roll) | 1.0× | $5 | $600 |
| Even Keel | Moderate (~25%) | 1.0× | $5 | $600 |
| Close Call | Moderate (~28%) | 1.25× | $6.25 → $6 | $750 |
| Big Spender | Low (hardway wins) | 1.5× | $7.50 → $8 | $900 |
| Pressure Cooker | Rare (5 blank streak) | 1.5× | $7.50 → $8 | $900 |
| Shark | Moderate (point hits, Rare rarity) | 2.0× | $10 | $1,200 |

*Dollar amounts should be rounded to the nearest $1 (`Math.round(x / 100) * 100`) to stay consistent with the payout rounding convention.*

**Note on hype amplification:** Additives are amplified by hype and multipliers before reaching the bankroll — `(GrossProfit + additives) × hype × ∏multipliers`. This is intentional and working correctly. The coefficients above are calibrated against base hype (1.0×); at 2.5× hype, they will scale up accordingly. This is desirable: getting hype hot should make additive crew meaningfully more powerful, and the scaling is already built in.

### Architectural Change: `markerTargetCents` in TurnContext

The crew `execute()` function currently receives only `TurnContext`, which has no reference to the current marker target. To compute `getMaxBet(ctx.markerTargetCents)` inside execute, `markerTargetCents: number` must be added to `TurnContext`.

The server builds `TurnContext` before the cascade runs and already knows `GAUNTLET[run.currentMarkerIndex].targetCents` — this is a one-line addition when constructing the context in `rolls.ts`. The field is read-only during the cascade; no crew modifies it.

### Sequencing with FB-023

Both tickets touch all 30 crew files (FB-023 removes `baseCost`; this removes flat `ADDITIVE_BOOST` constants and adds `ADDITIVE_MULT`). Implementing them in the same pass avoids two rounds of identical file edits. The recommended order within a combined implementation:

1. Add `CrewRarity` type alias and `RARITY_COST_MULTIPLIERS` to `config.ts` (FB-023)
2. Add `markerTargetCents` to `TurnContext` in `types.ts` (this ticket)
3. Single pass through all 30 crew files: remove `baseCost`, replace flat additive constants with `ADDITIVE_MULT` coefficients where applicable
4. Update routes and DB as described in FB-023

### Files Affected

| File | Action |
|---|---|
| `packages/shared/src/types.ts` | Add `markerTargetCents: number` to `TurnContext` |
| `packages/shared/src/config.ts` | Add `getMaxBet` usage note; no new exports needed (helper already exists) |
| `packages/shared/src/crew/grinder.ts` | Replace `ADDITIVE_BOOST = 3_000` with `ADDITIVE_MULT = 0.75` |
| `packages/shared/src/crew/doorman.ts` | Replace `ADDITIVE_BOOST = 4_000` with `ADDITIVE_MULT = 0.5` |
| `packages/shared/src/crew/aceMcgee.ts` | Replace `ADDITIVE_BOOST = 5_000` with `ADDITIVE_MULT = 0.75` |
| `packages/shared/src/crew/bigSpender.ts` | Replace `BONUS_CENTS = 5_000` with `ADDITIVE_MULT = 1.5` |
| `packages/shared/src/crew/bookkeeper.ts` | Replace `ADDITIVE_BOOST = 6_000` with `ADDITIVE_MULT = 1.0` |
| `packages/shared/src/crew/contrarian.ts` | Replace `ADDITIVE_BOOST = 7_500` with `ADDITIVE_MULT = 1.0` |
| `packages/shared/src/crew/evenKeel.ts` | Replace `ADDITIVE_BOOST = 8_000` with `ADDITIVE_MULT = 1.0` |
| `packages/shared/src/crew/closeCall.ts` | Replace `ADDITIVE_BOOST = 10_000` with `ADDITIVE_MULT = 1.25` |
| `packages/shared/src/crew/pressureCooker.ts` | Replace `ADDITIVE_BOOST = 10_000` with `ADDITIVE_MULT = 1.5` |
| `packages/shared/src/crew/shark.ts` | Replace `BONUS_CENTS = 10_000` with `ADDITIVE_MULT = 2.0` |
| `apps/api/src/routes/rolls.ts` | Set `markerTargetCents` on `TurnContext` before cascade |

---

## FB-025 — Crew Slot Progression

**Type:** Feature / Balance
**Area:** Crew System / `packages/shared`, `apps/api`, `apps/web`
**Status:** Implemented (2026-05-27, PR #24)
**Technical design:** `docs/design/fb-025-crew-slot-progression-tdd.md`

### Problem

Players start with all 5 crew slots available, which removes meaningful triage pressure from early floors and makes the dominant Grinder/Doorman additive build trivially constructible from run start. One playtester cleared the game with a $276M bankroll — the lack of slot scarcity is a contributing factor.

### Solution

New runs start with **3 active crew slots**. Two additional slots unlock as boss comp rewards at natural difficulty inflection points:

- **Slot 4 — BOARD SEAT** — awarded for defeating The Executive (Floor 4). Replaces `GOLDEN_TOUCH`.
- **Slot 5 — CARGO HOLD** — awarded for defeating The Commander (Floor 7). Replaces `ZERO_POINT`.

The crew rail physically grows from 3 → 4 → 5 slots as slots are earned. Existing in-progress runs are grandfathered to `unlockedSlots = 5` via migration.

### Key Decisions

- Slot unlocks **replace** the existing comp rewards for F4 and F7 (not stacked on top)
- `GOLDEN_TOUCH` and `ZERO_POINT` are removed from `CompRewardType` entirely
- Slot fills happen at the existing post-boss pub visit — no new game flow required
- `unlockedSlots` (integer 3/4/5) is stored on the `runs` table; `crew_slots` remains a fixed 5-element JSONB array
- `TurnContext` carries `unlockedSlots` so `resolveCascade()` only iterates active slots
- The Architect's CONVERGENCE is unaffected — all F9 players have 5 unlocked slots by definition

### Files Changed

| File | Action |
|---|---|
| `packages/shared/src/types.ts` | Add `unlockedSlots` to `TurnContext` |
| `packages/shared/src/config.ts` | Swap `CompRewardType`; update GAUNTLET F4/F7; update `COMP_PERK_IDS` |
| `packages/shared/src/cascade.ts` | Slice crew loop to `unlockedSlots` |
| `apps/api/src/db/schema.ts` | Add `unlocked_slots` column |
| `apps/api/src/db/migrations/migrate-add-unlocked-slots.ts` | Create (backfill existing rows to 5) |
| `apps/api/src/routes/runs.ts` | Include `unlockedSlots` in all run responses |
| `apps/api/src/routes/rolls.ts` | Inject into `TurnContext`; remove Golden Touch + Zero Point blocks |
| `apps/api/src/routes/recruit.ts` | Slot unlock handler; slot index guard |
| `apps/api/src/routes/reorder.ts` | `slotOrder` length validation |
| `apps/web/src/store/useGameStore.ts` | `unlockedSlots` state; dynamic `slotIds` |
| `apps/web/src/components/TableBoard.tsx` | Slice crew rail to `unlockedSlots` |
| `apps/web/src/components/PubScreen.tsx` | Active slot filtering |
| `apps/web/src/transitions/phases/BossVictoryCompPhase.tsx` | Slot unlock display branch |
| `apps/web/src/components/BossVictoryModal.tsx` | Label/subtext map updates |
| `apps/web/src/lib/tutorialBeats.ts` | Crew rail copy update |

---

## FB-027 — The Executive: Cross Calibration

**Type:** Boss Redesign / Character
**Area:** Boss mechanics / `apps/api/src/routes/rolls.ts`, `apps/web/src/components/BossRoomHeader.tsx`, `apps/web/src/store/useGameStore.ts`, `packages/shared/src/config.ts`
**Status:** Implemented (2026-10-12 commit; branch `feature/fb-027-executive-cross-calibration`, pending merge to `main`)

### Overview

Replace The Executive's (Floor 4) three-strike mechanic with "Cross Calibration" — a persistent Performance Review rating that tracks player performance across the entire boss fight. The mechanic gives The Executive a corporate villain character voice, a visible tension meter, and a brutal instant-death condition that escalates naturally from the player's own play.

### The Performance Review

Players enter The Executive's fight with a rating of **Strong**. Every roll outcome shifts the rating one step up or down. The rating persists across come-out rolls for the entire boss fight.

| Rating | Style | Effect |
|---|---|---|
| **Exceptional** | Gold / celebratory | +15% payout bonus applied to gross profit |
| **Very Strong** | Green | No effect |
| **Strong** | Neutral (default) | No effect |
| **Below Strong** | Yellow / warning | No effect |
| **Action Required** | Flashing red | One more bad roll = instant game over |

**Rating movement — one step per event, symmetric:**

| Event | Direction |
|---|---|
| Natural (7 or 11 on come-out) | +1 |
| Point Hit | +1 |
| Craps Out (2, 3, 12 on come-out) | −1 |
| Seven-Out | −1 |

Rating is clamped at both ends (cannot go above Exceptional or below Action Required before the PIP trigger).

### The PIP (Instant Death)

If the player is at **Action Required** and rolls any negative outcome (Craps Out or Seven-Out), The Executive puts them on a Performance Improvement Plan — immediate `GAME_OVER`.

A **Pink Slip modal** displays before the game-over screen, styled as a cold corporate HR document:

> **PERFORMANCE IMPROVEMENT PLAN**
> Effective immediately, your employment has been terminated.
> We wish you the best in your future endeavors.

The modal replaces the standard game-over flow for this specific loss condition — same underlying `GAME_OVER` outcome, distinct presentation.

### Character Voice — Corporate Speak Barks

When the rating changes, The Executive delivers a bark in the boss room header (same bark bubble mechanism as Mme. Le Prix). Barks fire on every rating change event.

**Rating goes up (positive corporate nonsense):**
- "Let's circle back on that synergy."
- "You're really moving the needle."
- "Excellent value-add. Very on-brand."
- "I'm seeing real alignment with our objectives."
- "That's the kind of paradigm shift we're looking for."
- "You're leveraging your bandwidth effectively."

**Rating goes down (ominous corporate nonsense):**
- "We need to discuss your engagement metrics."
- "This isn't aligned with our Q4 objectives."
- "I'm concerned about your trajectory."
- "Let's schedule a touch-base about your performance pathway."
- "This is not the culture fit we were looking for."
- "I'd like to loop in HR on this one."

Barks are selected randomly from the appropriate pool. One bark per rating-change event.

### UI — Rating Display

The current rating is displayed persistently in the `BossRoomHeader` during The Executive's fight. The display style reflects the current rating:

- **Exceptional:** Gold text, subtle glow
- **Very Strong / Strong:** Standard theme color
- **Below Strong:** Yellow / amber text
- **Action Required:** Bold red text, CSS flash animation (same pattern as fire-glow on dice) — player should feel panic

The rating label uses the exact tier names: Exceptional / Very Strong / Strong / Below Strong / Action Required.

### Implementation Notes

- **State:** Use `bossPointHits` (general-purpose boss state int) to store the rating index. Initialize to `2` (Strong = index 2 in a 0–4 scale where 0 = Action Required, 4 = Exceptional). This mirrors how `bossPointHits` tracks seven-out count for The Architect.
- **Rating index mapping:** `0` = Action Required, `1` = Below Strong, `2` = Strong, `3` = Very Strong, `4` = Exceptional.
- **Hook pattern:** Implement inline in `rolls.ts` (same pattern as `TIDAL_SURGE`, `ORBITAL_DECAY`, `FIRST_CONTACT_PROTOCOL`). No new `bossRules/` hook file needed.
- **PIP game-over:** Emit `GAME_OVER` via the existing loss path. The Pink Slip modal is a client-side presentation layer — server emits a `turn:settled` with `outcome: GAME_OVER` plus a new flag `pipTermination: true` so the client can route to the correct modal.
- **Payout bonus:** At Exceptional (`bossPointHits === 4`), apply a `1.15×` multiplier to gross profit in the payout calculation — same layer as the Foreman's extortion tax but additive in the player's favor.
- **Bark delivery:** Emit a `bossRating` field on the `turn:settled` socket event containing `{ rating: number, changed: boolean, direction: 'up' | 'down' | null }`. Client reads this to trigger the bark animation and select the line.
- **Replaces:** The three-strike 4s mechanic (`FOURS_INSTANT_LOSS` in `bossRules/`) is fully removed for The Executive. The `FOURS_INSTANT_LOSS` boss rule implementation may be deleted.

### Out of Scope

- The Executive's comp (Board Seat — +1 crew slot) is unchanged.
- The Covenant comp has no interaction with this mechanic — no changes needed.

---

## FB-026 — Boss Fight & Comp Overhaul

**Type:** Balance / Boss Redesign
**Area:** Boss mechanics / `packages/shared/src/config.ts`, `packages/shared/src/bossRules/`, `apps/api/src/routes/rolls.ts`, `apps/api/drizzle/`
**Status:** Implemented (2026-05-28 — all 11 manifest steps; Executive three-strike later superseded by FB-027)
**Manifest:** `docs/manifests/fb-026-boss-fight-overhaul-manifest.md`

### Problem

The dominant Grinder/additive build trivially steamrolls most boss encounters. Six of nine bosses either don't interact with crew additives at all, or impose static handicaps that additive builds easily absorb. The result: late-game floors lack meaningful threat.

### Solution

Redesign 6 of 9 bosses to counter additive strategies directly. All changes are calibrated to feel dangerous but beatable with smart play. The Foreman (F1) is unchanged. The Sovereign's comp is unchanged.

### Boss Changes

| Boss | Floor | Old Mechanic | New Mechanic |
|---|---|---|---|
| **The Sovereign** | F6 | 5-roll calm / 2-roll surge (15% target flood) | Four-stage per-come-out tide cycle: LOW (1×) → EBB (2×) → HIGH (3×) → FLOW (2×) |
| **Mme. Le Prix** | F3 | Crew fully disabled | **The Enchantment** — one random crew member sits out the cascade each come-out (through the point phase), reselected on resolution. *(Shipped first as a 35% additive tariff; replaced 2026-05-30.)* |
| **The Executive** | F4 | Roll a 4 = instant loss | Three-strike system: 1st 4 = −20% bankroll; 2nd = −40%; 3rd = game over |
| **The Hierophant** | F5 | 15% bankroll tribute seized on 7-out | Additive escrow — crew bonuses held, 25% seized on 7-out (rest released) |
| **The Commander** | F7 | Flat 0.5× hype decay per 7-out (no floor) | Tier-scaled decay + death spiral: normal decay + extra punishment below 0.75× hype |
| **The Emissary** | F8 | 7/11 naturals nullified (blank re-roll) | Transmission delay — additives buffered one roll, evaporate entirely on 7-out |
| **Sarge** | F2 | Rising min-bets only | Rising min-bets + non-compliance fine on underbets + odds minimum enforced |
| **The Architect** | F9 | One crew slot removed per 7-out (up to 5) | Targeted demolition — last-triggered slot removed; load-bearing slots carry a penalty |

### Unchanged

- **The Foreman (F1):** 20% payout tax — no change
- **The Sovereign's comp:** Poseidon's Favor — no change
- **Comp rewards for F1, F2, F4, F6, F7:** The Vig, Member's Jacket, Board Seat, Poseidon's Favor, Cargo Hold — no change

### Comp Updates (FB-026)

- **The Covenant (F5):** Updated to reflect Hierophant Escrow — seizure halved from 25% to 12.5%; Sarge non-compliance fines also halved
- **Sea Legs (F3):** Description updated to note defensive value vs. The Commander's High Altitude zone
- **The Frequency (F8):** No description change needed — naturals that resolve through The Emissary's delay still trigger the 3% bonus normally



---

## FB-028 — Developer Mode

**Type:** Developer tooling
**Area:** `apps/api/src/routes/dev.ts` (new), `apps/api/src/lib/devAuth.ts` (new), `packages/shared/src/devScenario.ts` (new), `apps/web/src/components/dev/` (new)
**Status:** Implemented (2026-10-12/13) — all phases (0–5) shipped
**Design:** `docs/design/fb-028-developer-mode-design.md`
**Manifest:** `docs/manifests/fb-028-developer-mode-manifest.md`

### Problem

Testing late-game content (bosses, comps, bug repros) requires replaying the gauntlet to reach the right state. This repetition was a major burnout factor near the end of beta.

### Solution

A developer-only mode, bound to Mike's Clerk login via a server-side allowlist, that can create any game state instantly: Scenario Builder (any marker, bankroll, shooters, hype, crew, comps, boss state), forced dice, a live in-game dev panel, saved scenarios, and cinematic previews. Dev runs are flagged (`runs.is_dev_run`) and never touch the leaderboard, unlocks, or account stats.

---

## FB-029 — The Covenant Comp Redesign

**Type:** Game design
**Area:** `packages/shared/src/config.ts` (Floor 5 boss comp), `apps/api/src/routes/rolls.ts`, `apps/web/src/components/CompCard.tsx`
**Status:** Implemented (2026-10-14) in FB-036 Phase 5 as **The Order Protects** (once per marker, the first Seven Out doesn't cost a shooter)
**Source:** Documentation audit, 2026-10-13

### Problem

The Covenant is awarded for defeating The Hierophant (Floor 5), but its only effect is to halve The Hierophant's escrow seizure (25% → 12.5%). Once earned, that fight is over, so the comp does nothing for the rest of the run. Its old description also promised halved Sarge fines, which were never implemented (`BossRuleState.covenantActive` is never read) and would be moot anyway (Sarge is Floor 2).

### Goal

Give the Floor 5 comp an effect that matters on Floors 6–9 (Sovereign tide minimums, Commander Hype decay, Emissary escrow evaporation, Architect crew removal), in keeping with the secret-order theme.

### Candidate directions (from the audit)

- **The Order Protects:** once per marker, the first Seven-Out doesn't cost a shooter life (bets still lost, Hype still resets).
- **Halve later drains:** Emissary evaporation 100% → 50%; Architect load-bearing 15% → 7.5% per Seven-Out.
- **Sanctified crew:** slot 1 can never be charmed or demolished.
- **Tithe returned:** 10% of Pass Line + Odds lost on a Seven-Out comes back.

### Acceptance

- New effect implemented with integration tests, reachable on Floors 6–9.
- `compDescription` (config.ts), `COMP_DEFS` (CompCard.tsx), `boss_framework.md`, `floors.md`, `PRD.md`, `CLAUDE.md` updated together.

---

## FB-030 — Sarge Redesign: "Double Time" (roll clock)

**Type:** Game design / boss mechanic
**Area:** `packages/shared/src/config.ts` (Floor 2 boss), `packages/shared/src/bossRules/`, `apps/api/src/routes/rolls.ts`, `apps/web/src/components/BossRoomHeader.tsx`, `apps/web/src/components/DiceZone.tsx`
**Status:** Implemented (2026-10-13)
**Source:** Playtest feedback, 2026-10-13
**Decisions (signed off 2026-10-13):**
1. Crew that trigger on a Seven-Out (Lefty, Floor Walker, Lucky Charm) do **not** trigger on a timeout.
2. The comp stays: Member's Jacket.
3. Runs that are mid-Sarge-fight at deploy are accepted as-is (no counter reset).

**Alternative:** FB-031 ("Orders") — kept in reserve if Double Time doesn't play well

### Problem

Sarge's `RISING_MIN_BETS` (come-out minimum rises with every Point Hit, fine if you come out under it) is redundant with The Sovereign's `TIDAL_SURGE`, which also pressures the minimum bet — and does it better (visible, rhythmic tide). Sarge needs a mechanic no other boss owns. Unclaimed territory: **time and pace**.

### Solution — "Double Time"

Every point phase in Sarge's fight runs on a **roll clock**. Once a point is set, the shooter has **6 rolls** to hit it. If the 6th point-phase roll doesn't resolve the point, Sarge calls **"TIME'S UP!"** and the roll counts as a **Seven-Out**.

- **Clock starts** on the first roll *after* the point is set (the point-setting roll doesn't count).
- **Clock resets** whenever the point resolves (Point Hit or Seven-Out); come-out rolls never tick it.
- **A real Seven-Out before the clock expires** is just a normal Seven-Out.
- **Time's up** — the 6th roll was a blank (`NO_RESOLUTION`). After the cascade (so blank-roll crew such as the Grinder still pay for that roll), the result is converted to `SEVEN_OUT` and handled exactly like one:
  - Pass Line and Odds are lost; all Hardway bets clear.
  - The shooter is lost, and Hype resets (Sea Legs applies).
- **Tunable:** `rollLimit` (default 6) in `ruleParams`.

**Odds** (chance of winning a point / chance of timing out):

| Point | Normal | With 6-roll clock | Times out |
|---|---|---|---|
| 4 / 10 | 33.3% | 27.4% | 17.8% |
| 5 / 9 | 40.0% | 34.3% | 14.2% |
| 6 / 8 | 45.5% | 40.4% | 11.2% |

For comparison: a 5-roll clock times out 16–24% of points, a 7-roll clock 8–13%. 6 is a noticeable squeeze for an early floor without being brutal.

**Why it works at Floor 2:**
- Dead simple to understand, and a countdown is very readable on a phone.
- Distinct from every other boss.
- It directly counters the "slow" crew (Grinder, Pressure Cooker), so it asks the player to rethink their crew for one fight.

### Player-facing copy (draft)

| Field | Draft |
|---|---|
| `dreadTagline` | `DOUBLE TIME.` |
| `entryLines` | "You want to shoot in MY hall? You shoot on MY clock." / "Six rolls to make your point. Not seven. Six." / "Dawdle and you're out, soldier." |
| `ruleBlurb` | "Once your point is set, you have 6 rolls to hit it. Run out the clock and Sarge calls it — the 6th blank roll counts as a Seven-Out." |
| `ruleHeaderText` | `HIT YOUR POINT IN 6 ROLLS — OR IT'S A SEVEN-OUT` |
| Header badge | "DOUBLE TIME" + a two-digit seven-segment digital clock (`SevenSegmentDisplay`) counting rolls left, `06` → `01`. Gold while running, red for the last two rolls, blinking on the last; dimmed on the come-out. *(Originally `CLOCK 6` text; restyled after playtest.)* |
| Dice popup on timeout | `TIME'S UP!` |
| `victoryQuote` / `defeatAnnouncement` | Keep: "…not bad, soldier. Dismissed." / `ENEMY NEUTRALIZED` |
| Comp | **Keep Member's Jacket** (+1 shooter at every marker) — still on-theme |

Also update: `floors.ts` Floor 2 `bossTeaser` and intro line 2; Sal's tutorial line ("Sarge jacks the minimums" → "Sarge puts you on the clock"); `CompCard`/help text if they mention minimums.

### Implementation notes

*As built:* matches the notes below. One addition: the timeout also clears crew save flags (`sevenOutBlocked`, `passLineProtected`, `hardwayProtected`), so a Lefty re-roll of a real 7 into a blank on the last roll doesn't rescue the shooter. The `{ fine }` variant of `validateBet` was removed; the hook now only rejects.


- **New rule type** `DOUBLE_TIME` with `ruleParams: { rule: 'DOUBLE_TIME', rollLimit: 6 }`. The hook object is empty; the logic is inline in `rolls.ts`, following the existing Executive/Commander pattern.
- **Counter:** reuse `bossPointHits` (DB `boss_roll_count`) as "point-phase rolls used":
  - +1 on each `NO_RESOLUTION`.
  - Reset to 0 on POINT_SET, POINT_HIT and SEVEN_OUT.
  - Entry value 0 via `getBossEntryCounter`.
- **Timeout:** in the roll handler, after `resolveCascade`, if `isDoubleTime && finalContext.rollResult === 'NO_RESOLUTION' && bossPointHits + 1 >= rollLimit`, rebuild the context as a SEVEN_OUT:
  - Recompute base payouts with `calculateBasePayouts(dice, 'SEVEN_OUT', …)` so all bets resolve as lost.
  - Set `flags.clockExpired`, and emit `clockExpired: true` in the roll response and in `turn:settled`.
- **Crew interactions (recommended — confirm at sign-off):** the timeout is applied after the cascade, so crew that react to a dice Seven-Out do **not** trigger on a timeout:
  - Lefty: there are no dice to re-roll.
  - Floor Walker: no refund.
  - Lucky Charm: no +1.0 Hype.
  - Mirror: the roll didn't total 7.

  This keeps "beat the clock" meaningful. The alternative (letting Floor Walker refund) is a one-line change if playtests feel harsh.
- **Remove Sarge's old rule:**
  - Code: `RISING_MIN_BETS` and `risingMinBets.ts`; the legacy `RisingMinBetsParams` / `boss.risingMinBets`; the Sarge branch of `getBossMinBet`.
  - Keep `getMaxBet`'s 5×-boss-minimum floor — the Sovereign still uses it.
  - Header: the generic MIN BET branch in `BossRoomHeader`.
  - The `nonComplianceFine` path in `rolls.ts` and the `{ fine }` variant of `validateBet` (no other rule uses them).
  - Tests and dev scenarios that reference Sarge's min bet.
- **Deploy:** a run that's mid-Sarge-fight at deploy time will read its old point-hit count as clock rolls used. Either accept it (beta, rare) or reset `boss_roll_count` to 0 for runs at marker index 5 in the startup migration.

### Acceptance

- Integration tests (`bossRules.test.ts`):
  - A blank on roll 6 → SEVEN_OUT with a shooter lost and bets lost.
  - A Point Hit on roll 6 → a normal win.
  - A real Seven-Out on roll 3 → a normal Seven-Out, and the clock resets.
  - Come-out rolls don't tick the clock.
  - The Grinder still pays on the timed-out roll.
- Header countdown and `TIME'S UP!` popup verified in the browser.
- All copy updated per the `CLAUDE.md` copy map: `config.ts`, `floors.ts`, `CompCard`, help, tutorial, `boss_framework.md`, `floors.md`, PRD, `CLAUDE.md`.

---

## FB-031 — Sarge Alternative: "Orders" (drill-sergeant commands)

**Type:** Game design / boss mechanic
**Area:** `packages/shared/src/config.ts` (Floor 2 boss), `apps/api/src/routes/rolls.ts`, `apps/web/src/components/BossRoomHeader.tsx`
**Status:** Deferred — reserve option if FB-030 "Double Time" doesn't play well
**Source:** Sarge redesign brainstorm, 2026-10-13

### Concept

Before each come-out, Sarge barks an **order** shown in the boss header. Follow it and you earn a **commendation**; disobey and you get a **demerit**. **Three demerits cost a shooter** ("Discharged."). It's the only boss built on *player choices* rather than dice luck, and it teaches the bets new players skip (Odds, Hardways).

### Draft orders

| Order | Complied when | Checked |
|---|---|---|
| "Back your line with Odds." | Odds ≥ 1× Pass Line at any point during the point phase | When the point resolves |
| "Put a Hardway up." | Any Hardway bet on the table during the point phase | When the point resolves |
| "Max bet, soldier." | Come-out Pass Line = table max | Come-out roll |
| "At ease. Minimum bet." | Come-out Pass Line = table minimum | Come-out roll |

- Orders are drawn with the server RNG, never the same twice in a row.
- A come-out that doesn't set a point (Natural / Craps Out) only checks come-out orders. A point-phase order carries over to the next come-out.

### Rewards & penalties (starting values)

- **Commendation:** +0.2× Hype.
- **Demerit:** 3 demerits = 1 shooter lost. The counter resets on marker clear and is shown as pips in the header.

### Implementation sketch

- Rule `ORDERS`. Current order index and demerit count stored in `bossPointHits` (packed) or a small new JSONB column.
- Order chosen after each come-out resolution, mirroring Le Prix's charm reselection.
- Compliance checked in `rolls.ts` against `incomingBets`, and on point resolution against the bets held during the point.
- Header shows the current order text plus demerit pips. The dice popup shows `COMMENDED` / `DEMERIT`.

### Open questions

- Should a commendation also pay cash at higher difficulty? Should a fourth order type exist (e.g. "Take your Odds down")?
- Is a shooter loss too harsh at Floor 2? Alternative penalty: a 5%-of-target fine (reuses Sarge's old fine plumbing).
- Possible blend with FB-030: disobeying an order puts that point on the roll clock.


---

## FB-032 — The Foreman: "The Cut" and "The Payoff"

**Type:** Boss redesign + boss bark system (pilot)
**Area:** `packages/shared/src/config.ts`, `packages/shared/src/bossRules/extortionFee.ts`, `apps/api/src/routes/rolls.ts`, `apps/web/src/components/BossRoomHeader.tsx`
**Status:** Implemented (2026-10-13) — the Cut + Payoff, cash register, PAID IN FULL, boss barks (pilot), boss defeat cinematics (pilot: DOCK CLOSED), Dev Mode controls
**Design:** `docs/design/fb-032-foreman-payoff-design.md`
**Manifest:** `docs/manifests/fb-032-foreman-payoff-manifest.md`

### Problem

The Floor 1 boss is a flat 20% payout tax with a bankroll target: a stat penalty with no personality.

### Solution

The Foreman's 20% skim, **the Cut**, accumulates on a cash-register counter. When it reaches **the Payoff** ($25 to start) he looks the other way and you move on; the Payoff is the **only** way out (no bankroll target). Losses can't push you back, so it's no harder than today. Pilots a **generic boss bark system** (lines in `config.ts`) on the Foreman before rolling barks out to the other bosses.

---

## FB-033 — Sarge Boss Moments (boss pattern #2)

**Type:** Boss presentation (barks, clock drama, victory + defeat cinematics)
**Area:** `packages/shared/src/config.ts`, `packages/shared/src/bossBarks.ts`, `apps/web/src/components/BossRoomHeader.tsx`, `apps/web/src/components/victory/`, `apps/web/src/components/defeat/`
**Status:** Implemented (2026-10-13) — barks (clock events), clock drama, HONORABLY DISCHARGED, DISHONORABLE DISCHARGE, Dev presets
**Design:** `docs/design/fb-033-sarge-boss-moments-design.md`
**Manifest:** `docs/manifests/fb-033-sarge-boss-moments-manifest.md`

### Problem

After FB-032 the Foreman has a voice and signature win/loss moments; Sarge doesn't.

### Solution

Drill-sergeant barks driven by his Double Time clock (new per-boss bark event triggers), a clock that grows/pulses and ticks during the point phase (alarm on the last roll, whistle on TIME'S UP), a **HONORABLY DISCHARGED** win stamp with a bugle call (new per-boss victory-moment system), and a **DISHONORABLE DISCHARGE** defeat cinematic with dog tags. Mechanic unchanged. Remaining bosses follow one at a time.

---

## FB-034 — Mme. Le Prix Boss Moments (boss pattern #3)

**Type:** Boss presentation (barks, charm drama, victory + defeat cinematics)
**Area:** `packages/shared/src/config.ts`, `packages/shared/src/bossBarks.ts`, `apps/web/src/components/`
**Status:** Implemented (2026-10-13) — barks (charm events), the heart's flight, charm heartbeat, THE ROSE, SHE TAKES THE CREW, Dev presets
**Design:** `docs/design/fb-034-le-prix-boss-moments-design.md`
**Manifest:** `docs/manifests/fb-034-le-prix-boss-moments-manifest.md`

### Solution

Soft, purring barks keyed to her charm; the ❤️ visibly flies from the old crew member to her name and down onto the new one (harp glissando); **the rose** as her win moment; **she takes the crew** (every portrait drifts off to her, then a lipstick kiss on the screen) as her loss moment. Mechanic unchanged. Crew/player references gender-neutral. Playtesting replaced the "OOH LA LA!" bubble with a **charm heartbeat** on the blocked crew (dreamy "daze" sound), and made both cinematics bigger ("big wins, big losses").

---

## FB-035 — The Executive Boss Moments (boss pattern #4)

**Type:** Boss presentation (barks migration, performance meter, victory + defeat cinematics)
**Area:** `apps/api/src/routes/rolls.ts`, `packages/shared/src/config.ts`, `packages/shared/src/bossBarks.ts`, `apps/web/src/components/`
**Status:** Implemented (2026-10-14) — shared barks, performance meter, THE NAMEPLATE SWAP, TERMINATED, Dev presets
**Design:** `docs/design/fb-035-executive-boss-moments-design.md`
**Manifest:** `docs/manifests/fb-035-executive-boss-moments-manifest.md`

### Solution

Bring the boss whose Pink Slip inspired the pattern up to its current scale: migrate his corporate-speak barks to the shared, event-driven bark system (promoted / final warning / bonus paid always or often; ordinary rating moves sometimes); a real **performance meter** front and center; **the nameplate swap** as his win moment; and **TERMINATED** — the Pink Slip rebuilt as a defeat cinematic with your crew packed into a banker's box — for every loss in his fight. Mechanic unchanged.

---

## FB-036 — The Hierophant Boss Moments (boss pattern #5)

**Type:** Boss presentation (barks, offering bowl, victory + defeat cinematics) + comp redesign (FB-029)
**Area:** `apps/api/src/routes/rolls.ts`, `apps/api/src/db/schema.ts`, `packages/shared/src/config.ts`, `packages/shared/src/bossBarks.ts`, `apps/web/src/components/`
**Status:** Implemented (2026-10-14) — rule retune (held until a win, × Hype, 75% seized), barks, offering bowl, THE EYE CLOSES, THE ORDER COLLECTS, The Covenant → The Order Protects (FB-029), Dev presets
**Design:** `docs/design/fb-036-hierophant-boss-moments-design.md`
**Manifest:** `docs/manifests/fb-036-hierophant-boss-moments-manifest.md`

### Solution

His escrow is invisible today. Make it physical with an **offering bowl** (held / released / seized, with candles, bell and choir), give him liturgical event barks, **The Eye Closes** as his win moment and **The Order Collects** as his loss moment. Redesign his dead comp, The Covenant, as **The Order Protects**: once per marker, your first Seven Out doesn't cost a shooter.

---

## FB-037 — The Sovereign Boss Moments (boss pattern #6)

**Type:** Boss rule redesign (sim-tuned) + presentation (barks, water line, victory + defeat cinematics)
**Area:** `apps/api/src/routes/rolls.ts`, `packages/shared/src/config.ts`, `packages/shared/src/bossRules/tidalSurge.ts`, `packages/shared/src/bossBarks.ts`, `apps/web/src/components/`
**Status:** Implemented (2026-10-14) — tide rhythm (Dead Calm / Undertow 35% / High Tide wave), barks, tide dial, water line, THE CROWN SINKS, THE WAVE, Dev presets
**Design:** `docs/design/fb-037-sovereign-boss-moments-design.md`
**Manifest:** `docs/manifests/fb-037-sovereign-boss-moments-manifest.md`

### Solution

His tide only raised minimum bets (simulated cost ~0). Make each stage its own challenge — **Dead Calm** (LOW: no odds), **The Undertow** (EBB/FLOW: a Seven-Out drags 35% of the bankroll), **High Tide** (a Seven-Out drowns two shooters; The Covenant cancels it). Add regal barks, a rising water line + tide dial, **The Crown Sinks** win and **The Wave** loss. Tuned with `scripts/sim/sovereign-tide-sim.mjs`. Late-game economy is being audited separately and may retune him.

---

## FB-038 — The Commander Boss Moments (boss pattern #7)

**Type:** Boss rule redesign (sim-tuned) + presentation (barks, orbit gauge, muffled crowd, victory + defeat cinematics)
**Area:** `apps/api/src/routes/rolls.ts`, `packages/shared/src/config.ts`, `packages/shared/src/bossBarks.ts`, `apps/web/src/components/`, `apps/web/src/hooks/useCrowdAudio.ts`
**Status:** Implemented (2026-10-14) — orbital bleed, barks, orbit gauge, muffled crowd + guttering flames, ESCAPE VELOCITY, LOSS OF SIGNAL, Dev presets
**Design:** `docs/design/fb-038-commander-boss-moments-design.md`
**Manifest:** `docs/manifests/fb-038-commander-boss-moments-manifest.md`

### Solution

His Orbital Decay was backwards (simulated: cash crews −18, hype crews +3). Replace it with an **orbital bleed** — every roll, hype above 1.0× loses 20% of its height; a Seven-Out resets to 1.0× — so he counters hype builds (≈ −16) and leaves cash builds alone, mirroring The Hierophant. Theme thread: *"In space, no one can hear you scream"* — dread tagline, muffled crowd, guttering flames, an orbit gauge, **Escape Velocity** win, **Re-entry → Loss of Signal** loss ending in silence. Tuned with `scripts/sim/commander-decay-sim.mjs`.

---

## FB-039 — The Emissary Boss Moments (boss pattern #8)

**Type:** Boss rule redesign (sim-tuned) + presentation (barks, transmission line, victory + defeat cinematics)
**Area:** `apps/api/src/routes/rolls.ts`, `apps/api/src/db/schema.ts`, `packages/shared/src/config.ts`, `packages/shared/src/bossBarks.ts`, `apps/web/src/components/`
**Status:** Implemented (2026-10-14) — signal lag + blackout, barks, transmission line, MESSAGE RECEIVED, TRANSLATED, Dev presets
**Design:** `docs/design/fb-039-emissary-boss-moments-design.md`
**Manifest:** `docs/manifests/fb-039-emissary-boss-moments-manifest.md`

### Solution

His one-roll cash escrow was soft (simulated ≈ −1 to −3) and a weaker copy of The Hierophant. New rule — **signal lag + blackout**: every crew effect (cash, hype, multipliers) lands one roll late; a Seven-Out drops what's in transit and the whole crew goes dark for 6 rolls. Simulated ≈ −13 / −14 / −18 (cash / mixed / hype) — the boss who fights your crew itself. Presentation: bracketed alien barks, a transmission line, **Message Received** win, **Translated** loss. Tuned with `scripts/sim/emissary-delay-sim.mjs`.

---

## FB-040 — The Architect: Convergence (final boss redesign)

**Type:** Boss rule redesign (sim-tuned) + presentation (rooms rail, the rebuild, barks, victory + defeat cinematics)
**Status:** Implemented (2026-10-17) — stacking + random rooms, the rooms rail + room trackers, the table wears each room's floor, the rebuild, his room lines + echoes, THE PATTERN BREAKS, ARCHIVED, Dev presets
**Design:** `docs/design/fb-040-architect-convergence-design.md`
**Manifest:** `docs/manifests/fb-040-architect-convergence-manifest.md`
**Sim:** `scripts/sim/architect-convergence-sim.mjs` — stacking + random ≈ −19 / −24 / −20 (mixed / cash / hype); rotation alone was −3 to −5, softer than today's demolition (−8 to −14)

### Idea

The Architect built every room you've been in. In his fight the rooms **converge**: each new shooter faces a rule from a boss you've already beaten (The Foreman's skim, Sarge's clock, Le Prix's charm, The Executive's review, The Hierophant's offering, The Sovereign's tide, The Commander's orbit, The Emissary's signal) — a final exam of the run, with the room visibly rebuilding as each boss's. Replaces his crew demolition (which overlaps The Emissary's blackout). Needs each rule to run inside his fight, plus a sim to tune the rotation.

---

## FB-041 — Economy Rebalance: Opening Fix, Crew-Cash Taper, Crew Hype ×1.5

**Type:** Balance (sim-driven)
**Area:** `apps/api/src/routes/runs.ts`, `pubDraft.ts`, `recruit.ts`, `rolls.ts`, `packages/shared/src/config.ts`, `packages/shared/src/crew/`, `apps/web/src/components/PubScreen.tsx`, `CrewPortrait.tsx`
**Status:** Implemented (2026-10-15).
- **Release 1:** the opening (PR #37).
- **Release 2:** crew-cash taper + crew Hype ×1.5 (PR #38).
- **Sim-validated:** every target band met.

**Design:** `docs/design/fb-041-economy-rebalance-design.md`
**Manifest:** `docs/manifests/fb-041-economy-rebalance-manifest.md`
**Evidence:** `docs/design/gauntlet-difficulty-audit.md`

### Solution

The difficulty audit found three problems.
- **The opening is the real wall.** A new run clears marker 0 just 36% of the time, and only ~12% of runs reach Floor 4.
- **The late game is soft.** Crew cash scales with the target and pays even on losing rolls.
- **All-in cash is as strong as mixed crews.**

Three changes fix them:
1. **Opening:** post-tutorial runs start with **$40 and a free Starter** picked at a marker-0 pub ("First Round's on the House"). The tutorial stays at $30.
2. **Crew-cash taper:** crew cash scales ×0.8 → ×0.45 over Floors 5–9 (`getCrewCashBaseCents`).
3. **Crew Hype ×1.5:** every Hype crew member's boost goes up by half.

**Simulated:** reach Floor 4 ~12% → ~40%; finish from Floor 5 mixed 63% / cash 45% (today 73 / 72). Mixed crews become the best build; pure hype isn't a target.

---

## FB-042 — Under the Glass: Boss Mechanics on the Table

**Type:** Presentation (no rule changes)
**Area:** `apps/web/src/components/TableBoard.tsx`, `FloorEmblem.tsx`, the boss trackers (`CashRegister`, `SargeClock`, `PerformanceMeter`, `OfferingBowl`, `TideDial`, `OrbitGauge`, `TransmissionLine`), `CharmFlight.tsx`, `CrewPortrait.tsx`, `components/defeat/`, `components/victory/`
**Status:** Implemented (2026-10-17) — glass well + every tracker on the table, Sarge's clock, the register + Cut line, Le Prix's charm trap, header squeeze removed, glint + dice shadow
**Design:** `docs/design/fb-042-under-the-glass-design.md`
**Manifest:** `docs/manifests/fb-042-under-the-glass-manifest.md`

### Solution

Boss trackers are squeezed into the header and status section, while the felt below (the floor logo, the dice travel zone) does little — worst on a phone. In boss rooms the tracker replaces the floor logo and sits **under glass, set into the felt**; the dice fly over it on every throw. Sarge's clock moves too; The Foreman's register moves, leaving a small Cut readout. **Mme. Le Prix traps the charmed crew member under the glass.** The Architect waits for FB-040.

---

## FB-043 — Crew Synergies: "The Rail Is the Game"

**Type:** Feature (22 new crew + engine)
**Area:** `packages/shared/src/cascade.ts`, `types.ts` (`CrewMember`), `crew/` (rail, chain, combos, synergy, ids, tuning, registry + 22 crew), `apps/api/src/routes/rolls.ts` / `pubDraft.ts` / `crew.ts` / `crewRoster.ts` / `dev.ts`, `lib/railUnlocks.ts`, `db/seed.ts` + migration 0012, `apps/web` (the rail — `ChainSparks`, `RailMoments`, `ComboStamp`, `CrewPortrait` —, `PubScreen`, `CrewEntrance`, `UnlockModal`, Crew & Bosses help, Dev Panel)
**Status:** Implemented locally (2026-10-22) — all 9 phases; **not pushed** — awaiting review and playtesting before release
**Design:** `docs/design/fb-043-crew-synergies-design.md` · **Sim:** `docs/design/fb-043-sim-results.md` · **Manifest:** `docs/manifests/implemented/fb-043-crew-synergies-manifest.md`

### Solution

Every current crew member watches the dice, so the game stays about craps outcomes. Like Balatro's jokers, 22 new crew (IDs 31–52) read the **rail** instead: the crew to their left, who fired this roll, empty slots, the types on the rail. Neighbours (Wingman, Hype Man, Roadie, Understudy, Bodyguard, Middle Child), converters (Fence, Alchemist, Arsonist, Loan Shark), scaling (Collector, Apprentice, Streaker, Cannibal), rail shape (Loner, Union Rep, Anchor, Palindrome) and rule-breakers (Ringleader, Insomniac, Martyr, Scapegoat). Engine: a trigger / effect split for every crew member, a read-only rail view, retriggers, crew memory, a post-cascade tally and a pub hook. Tuned with the economy sim on the real engine.

---

## FB-044 — Le Prix: Show the Charm When She Picks the Same Crew Member Again

**Type:** Presentation / feedback (no rule change)
**Area:** `apps/web/src/store/useGameStore.ts` (charm handling in `applyPendingSettlement` — `charmFlight` / `charmedCrewSlot`), `CharmFlight.tsx`, `CharmTrap.tsx`, shared `bossBarks.ts` (the `charmed` bark event), `apps/api/src/routes/rolls.ts` (the re-pick after each come-out resolution)
**Status:** Backlog (raised 2026-10-22 during FB-043 UAT)

### Problem

Mme. Le Prix re-picks the charmed crew member after every come-out resolution. When the pick lands on a **different** crew member, the heart flies (`CharmFlight`), the old one leaves the glass and the new one sinks under it — clear. When it lands on the **same** crew member again, nothing happens: the client only animates when `charmedCrewSlot` changes, so the player sees the crew member simply stay put and can't tell a fresh charm happened (or whether she re-picked at all). This is common — with a small rail she often repeats, and with the **Scapegoat** (FB-043) she picks the same crew member every time by design.

### Proposed solution

A small "she chose them again" beat whenever a resolution re-applies the charm to the same slot:
- **On the table:** the glass (`CharmTrap`) pulses — a fresh heart lands on the cloche and settles with the glass clink, the trapped crew member gives a dazed shake; optional "×2 / ×3" tally on the cloche for consecutive repeats in a row (resets when she moves on).
- **Bark:** a chance-based soft line for a repeat ("…you again, chéri.", "I have not finished with this one."), through the existing event-bark rules (`EVENT_BARK_CHANCE`, never over a showing bark); with the Scapegoat seated, the Scapegoat's own "Always me." (FB-043 moment bark) could fire on every repeat rather than only the first charm.
- **Server:** the payload already carries `charmedCrewSlot` on resolutions; add a flag (e.g. `charmRepeated: true`) when the re-pick matches the previous slot, so the client doesn't have to infer it from "unchanged" (a non-resolving roll also leaves it unchanged).

### Notes

- Pairs with FB-043's Fall Guy combo / Scapegoat unlock (charm counts per crew member) — the repeat tally would make "the same crew member charmed 3 times" visible as it builds.
- Check the Architect's Le Prix room uses the same path.

---

## FB-045 — The Cannibal Eats Automatically at the Pub

**Type:** Rule change (FB-043 follow-up)
**Area:** `apps/api/src/routes/recruit.ts` (pub exit — hire / skip), `routes/crew.ts` (`POST /runs/:id/crew/:slot/feed` — retired or kept for dev), shared `crew/cannibal.ts` (`feedCannibal`, `isEdible`), `apps/web/src/components/PubScreen.tsx` (the feed button), the rail moments (`RailMoments`), `scripts/sim/crew-synergy-sim.mjs` (pub policy), seed / tooltip / help copy
**Status:** Backlog (raised 2026-10-22 during FB-043 UAT)

### Problem

Today the Cannibal only eats when you choose to: a "🍖 FEED THE CANNIBAL" button at the pub, with a confirm. That makes them a safe, optional power-up — you can seat them and never pay for it. Mike wants the Cannibal to be a hazard you have to manage: **they eat the crew member to their right at every pub, automatically, no confirmation** — forget about them and they eat someone you wanted.

### Proposed solution

- **When:** as you **leave** the pub (hire or skip), the Cannibal eats whoever is to their right at that moment — so the pub is where you protect your crew (move them, leave the seat empty, or put someone edible-but-expendable there). Leaving rather than entering means a crew member you just hired into that seat is on the menu too.
- **What:** same meal as today (`feedCannibal`): that crew member is gone for good and the Cannibal carries their ability at ×1.5. One meal per visit. An empty seat to the right, or an inedible crew member (Dice crew, copiers, passives, memory crew), means **no meal** — the safe ways to "feed" nothing.
- **Seen (decided 2026-10-22 — keep it):** the pub warns while you're there — the crew member to the Cannibal's right gets a "🍖 ON THE MENU" tag (so it's a punishment for forgetting, not a surprise). The meal plays as a rail moment as the next marker starts ("Delicious.", the bite sound, the seat empties, 🍖n badge).
- **Remove:** the feed button and its confirm (keep the endpoint for dev presets / tests, or retire it).
- **Sim first:** the Phase 3 sim fed the Cannibal only when it was worth it (`crew-synergy-sim.mjs` pub policy) — re-run with forced meals (the smart player learns to manage the seat; the others don't) and check the Cannibal's pick rate and the Glutton's rate before shipping.

### Open questions

- Should the Opening pub / Starter-only pubs count (the Cannibal is Floor 6+, so in practice only later pubs)?
- A Loan Shark you owe on the Cannibal's right: they're inedible (memory crew) today — keep it that way, or let the meal collect the debt?
- Copy: seed brief / detailed, the `CrewPortrait` tooltip, How to Play THE RAIL, the crew framework doc.
