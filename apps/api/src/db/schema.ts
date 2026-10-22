// =============================================================================
// BATTLECRAPS — DRIZZLE ORM SCHEMA
// apps/api/src/db/schema.ts
//
// Single source of truth for all database tables. Both `users` and `runs` live
// here so that foreign-key relationships are defined in one place.
//
// MONEY RULE: Every monetary column is stored as INTEGER CENTS. Never use a
// float or decimal column for bankroll or bet amounts. $1.00 = 100 cents.
//
// RUN STATE RULE: Game-engine objects (Bets, CrewMember) that contain functions
// cannot be serialised as-is. We persist a stripped "stored" shape to JSONB and
// reconstruct live objects on load via the crew registry.
// =============================================================================

import {
  pgTable,
  uuid,
  text,
  integer,
  bigint,
  smallint,
  boolean,
  real,
  jsonb,
  timestamp,
  pgEnum,
  index,
  uniqueIndex,
  serial,
} from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';
import type { Bets, RunStatus, GamePhase, CrewMemory } from '@battlecraps/shared';

// ---------------------------------------------------------------------------
// ENUMS (Postgres-native for constraint + readability)
// ---------------------------------------------------------------------------

export const abilityCategoryEnum = pgEnum('ability_category', [
  'DICE', 'TABLE', 'PAYOUT', 'HYPE', 'WILDCARD',
]);

export const cooldownTypeEnum = pgEnum('cooldown_type', [
  'none', 'per_roll', 'per_shooter',
]);

export const runStatusEnum = pgEnum('run_status', [
  'IDLE_TABLE',
  'POINT_ACTIVE',
  'RESOLUTION',
  'TRANSITION',
  'GAME_OVER',
]);

export const gamePhaseEnum = pgEnum('game_phase', [
  'COME_OUT',
  'POINT_ACTIVE',
]);

// ---------------------------------------------------------------------------
// STORED CREW MEMBER — the serialisable subset we write to JSONB
//
// CrewMember.execute() is a function and cannot be serialised. We persist only
// the crew ID and current cooldown. On read, the API reconstructs the full
// CrewMember by looking up the crew ID in the crewRegistry.
// ---------------------------------------------------------------------------

export interface StoredCrewSlot {
  /** Matches CrewMember.id — used to look up the full implementation on load. */
  crewId: number;
  /** Current cooldown counter. 0 = ready; >0 = rolls/shooter remaining. */
  cooldownState: number;
  /**
   * FB-043: the crew member's own state that outlives a roll (the Collector's
   * stored ×, the Loan Shark's debt …). Absent = empty. Kept through reorders;
   * gone when the crew member leaves the slot.
   */
  memory?: CrewMemory;
}

/**
 * The value stored in runs.crew_slots JSONB column.
 * A null element means that slot is empty (no crew assigned).
 * Always exactly 5 elements matching the 5 physical slots.
 */
/** Saved Pub draft: crew offered at this Pub visit, in display order. */
/** FB-043 Phase 7: one Combo Book entry the player has found. */
export interface DiscoveredCombo {
  /** ISO time of the discovery. */
  at:          string;
  runId:       string;
  markerIndex: number;
  /** The biggest single-roll win this combo has produced, in cents. */
  bestCents:   number;
}

/** FB-043 Phase 7: per-run progress toward multi-roll combo signatures. */
export interface ComboProgress {
  /** The Fall Guy: hazard pays in the Le Prix fight at `marker`. */
  fallGuy?: { marker: number; hazard: number };
}

export interface StoredPubDraft {
  crewIds:       number[];
  /** Subset of crewIds that were guaranteed (newly unlocked this run). */
  guaranteedIds: number[];
  /** FB-043: the draft's synergy card (works with someone seated), if any. */
  synergyId?:    number;
  /** FB-043: Buy Another Round — rounds bought this visit (absent = 0). Resets with the draft. */
  rounds?:       number;
  /** FB-043: the Cannibal ate this visit (one meal a pub). Resets with the draft. */
  fed?:          boolean;
}

export type StoredCrewSlots = [
  StoredCrewSlot | null,
  StoredCrewSlot | null,
  StoredCrewSlot | null,
  StoredCrewSlot | null,
  StoredCrewSlot | null,
];

// ---------------------------------------------------------------------------
// USERS TABLE
// ---------------------------------------------------------------------------

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),

    /** Unique login handle / alias. Stored from Clerk username at provision time. */
    username: text('username').notNull(),

    /**
     * Player's real first name from Clerk. Nullable — Clerk usernames may not
     * have a given name. Internal auditing only; never surfaced publicly.
     */
    firstName: text('first_name'),

    /**
     * Player's real last name from Clerk. Nullable. Internal auditing only.
     */
    lastName: text('last_name'),

    /** Used for auth. Never returned to the client. */
    email: text('email').notNull(),

    /**
     * bcrypt hash. Nullable — Clerk-auth users have no password.
     * Never returned to the client.
     */
    passwordHash: text('password_hash'),

    /**
     * Clerk's stable user ID (e.g. "user_2abc123...").
     * NOT NULL — all users are created via Clerk OAuth.
     * Legacy rows were back-filled with a 'legacy:<uuid>' placeholder
     * during the Phase 4 startup migration.
     */
    clerkId: text('clerk_id').notNull().unique(),

    /**
     * IDs of crew members this account has permanently unlocked.
     * Starter roster (IDs 16–30) is implicitly available to everyone.
     * Original crew (IDs 1–15) are earned via unlock conditions.
     */
    unlockedCrewIds: integer('unlocked_crew_ids').array().notNull().default(sql`'{}'::integer[]`),

    /**
     * Crew IDs that have been unlocked but not yet acknowledged by the client
     * (i.e., the cinematic unlock experience has not played). Populated by
     * evaluateUnlocks() on the roll handler; cleared when the client confirms
     * it has displayed the unlock sequence.
     */
    unacknowledgedUnlockIds: integer('unacknowledged_unlock_ids').array().notNull().default(sql`'{}'::integer[]`),

    /**
     * Cross-run progress counters keyed by crew ID.
     * Stores raw event counts for cumulative and one-time unlock conditions.
     * Example: { 5: 3, 8: 7 } → Floor Walker 3 seven-outs logged, Shark 7 point hits.
     *
     * Migration: migrate-crew-expansion.ts
     */
    unlockProgress: jsonb('unlock_progress')
      .$type<Record<number, number>>()
      .notNull()
      .default({}),

    /**
     * Reserved for future meta-progression (permanent cross-run upgrades).
     * NOT used for per-run comp enforcement — see runs.compPerkIds instead.
     */
    compPerkIds: integer('comp_perk_ids').array().notNull().default(sql`'{}'::integer[]`),

    /**
     * Cumulative winnings across ALL runs, in cents.
     * Used as the "comp points" currency for permanent upgrades.
     * bigint because this can grow large over many runs.
     */
    lifetimeEarningsCents: bigint('lifetime_earnings_cents', { mode: 'number' })
      .notNull()
      .default(0),

    /**
     * The highest bankroll this player has ever achieved, in cents, across
     * all runs. Updated after every roll when the new bankroll exceeds this
     * value. bigint to match lifetimeEarningsCents. Default 0 = never played.
     *
     * Migration: migrate-add-max-bankroll.ts
     */
    maxBankrollCents: bigint('max_bankroll_cents', { mode: 'number' })
      .notNull()
      .default(0),

    /**
     * True once the player has completed or skipped the interactive tutorial.
     * False for all newly created accounts — causes the tutorial gate to auto-launch
     * on first run. Backfilled to true for all accounts created before this column
     * was added (via the startup migration in server.ts).
     *
     * Migration: server.ts startup block (tutorial_completed)
     */
    tutorialCompleted: boolean('tutorial_completed').notNull().default(false),

    /**
     * True once the player has explicitly chosen their public alias via the
     * in-game alias picker. False for all accounts until they pick.
     * When true, provision skips overwriting username so the chosen alias is preserved.
     *
     * Migration: server.ts startup block (alias_chosen)
     */
    aliasChosen: boolean('alias_chosen').notNull().default(false),

    /**
     * The highest gauntlet marker index (0-based) the player has ever reached
     * across all runs. Used by the How To Play screen to permanently reveal boss
     * cards for floors the player has visited. Default 0 = never cleared a marker.
     *
     * Migration: migrate-add-highest-marker-reached.ts
     */
    highestMarkerReached: integer('highest_marker_reached').notNull().default(0),

    /**
     * FB-043 Phase 7: the Combo Book — combos this player has discovered, by
     * combo id (shared COMBOS): when, on which run and marker, and the biggest
     * roll it has produced. Permanent, across runs; never written by dev runs.
     *
     * Migration: 0012_fb043_combo_book.sql (+ server.ts startup block)
     */
    discoveredCombos: jsonb('discovered_combos')
      .$type<Record<string, DiscoveredCombo>>()
      .notNull()
      .default({}),

    /**
     * FB-043 Phase 7: the pairings this player has seen fire on their own rail
     * (shared pairKey — "11-31"). The pub names a card's partners only for
     * these; the first fire of a new one shows NEW LINK. Never written by dev runs.
     */
    seenPairings: text('seen_pairings').array().notNull().default(sql`'{}'::text[]`),

    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    emailIdx: uniqueIndex('users_email_idx').on(t.email),
    usernameIdx: uniqueIndex('users_username_idx').on(t.username),
  }),
);

// ---------------------------------------------------------------------------
// RUNS TABLE
// ---------------------------------------------------------------------------

export const runs = pgTable(
  'runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    // ── State machine ──────────────────────────────────────────────────────

    status: runStatusEnum('status').notNull().default('IDLE_TABLE'),

    phase: gamePhaseEnum('phase').notNull().default('COME_OUT'),

    // ── Financials — ALL CENTS, ALL INTEGER ────────────────────────────────

    /**
     * Player's current bankroll for this run, in cents.
     * Starts at 25000 (= $250.00 per PRD Section 2).
     * Never goes below 0 — GAME_OVER is triggered first.
     */
    bankrollCents: bigint('bankroll_cents', { mode: 'number' }).notNull().default(25000),

    /**
     * Additive crew bonuses held in escrow until payout.
     * Accumulated during the cascade phase (e.g. via additive crew abilities)
     * and applied to the gross profit calculation at settlement time.
     * Reset to 0 after every roll settlement (win or loss).
     */
    pendingAdditiveCents: bigint('pending_additive_cents', { mode: 'number' }).notNull().default(0),

    /**
     * FB-032: money progress toward a boss Payoff, in cents. For The Foreman it
     * is the running total of his Cut (the 20% skim); the marker clears when it
     * reaches the rule's payoffCents. 0 outside payoff fights; reset to 0 on
     * every marker entry. BIGINT like the other money columns.
     */
    bossProgressCents: bigint('boss_progress_cents', { mode: 'number' }).notNull().default(0),

    /**
     * FB-036: The Covenant ("The Order Protects") — the marker index where its
     * once-per-marker Seven-Out save was used. The save is available whenever
     * this ≠ currentMarkerIndex (NULL = never used).
     */
    covenantSpentMarker: integer('covenant_spent_marker'),

    /**
     * FB-039: The Emissary's signal lag — the crew effects from the last roll,
     * in transit, landing on the next roll: { additives (cents), hype, multipliers }.
     * NULL when nothing is in transit (and outside his fight).
     */
    signalTransit: jsonb('signal_transit').$type<{ additives: number; hype: number; multipliers: number[] } | null>(),
    /** FB-039: rolls left in The Emissary's crew blackout after a Seven-Out (0 = in contact). */
    signalDarkRolls: integer('signal_dark_rolls').notNull().default(0),
    /**
     * FB-040: The Architect's room order — the boss marker indices of the eight
     * bosses before him, shuffled at fight entry. NULL outside his fight.
     */
    convergenceRooms: jsonb('convergence_rooms').$type<number[] | null>(),
    /**
     * FB-040: the rooms' own counters in his fight — { clock, charm, rating, tide }.
     * NULL outside his fight.
     */
    convergenceState: jsonb('convergence_state').$type<{ clock: number; charm: number; rating: number; tide: number } | null>(),

    /**
     * FB-043 Phase 7: combo signatures that count across rolls — the Fall Guy's
     * hazard pays in the current Le Prix fight ({ fallGuy: { marker, hazard } }).
     * NULL until one starts counting.
     */
    comboProgress: jsonb('combo_progress').$type<ComboProgress | null>(),

    // ── Shooter lives ──────────────────────────────────────────────────────

    /** Remaining shooter lives. Game over at 0. Starts at 5. */
    shooters: smallint('shooters').notNull().default(5),

    // ── Gauntlet progression ───────────────────────────────────────────────

    /** Index into the server-side MARKER_TARGETS array (0-based). */
    currentMarkerIndex: smallint('current_marker_index').notNull().default(0),

    /** Current gauntlet floor (1–3 for MVP). Boss fight every 3rd marker. */
    floor: smallint('floor').notNull().default(1),

    // ── Dice/craps state ───────────────────────────────────────────────────

    /**
     * The established point number (4, 5, 6, 8, 9, or 10).
     * NULL when in COME_OUT phase (no point set yet).
     */
    currentPoint: smallint('current_point'),

    /**
     * Global Hype multiplier. Stored as REAL (4-byte float).
     *
     * Precision note: the engine guards against IEEE-754 drift with
     * Math.round(hype * 10_000) / 10_000 before every payout. Storing
     * as REAL (not DOUBLE PRECISION) is intentional — it limits the
     * precision to ~7 significant digits, which is sufficient for a
     * multiplier that will never exceed ~10.0 in practice, and makes
     * the "already rounded to 4dp" value round-trip cleanly.
     */
    hype: real('hype').notNull().default(1.0),

    /**
     * Number of consecutive point hits by the current shooter.
     * Increments on every POINT_HIT; resets to 0 on SEVEN_OUT or TRANSITION.
     * Drives the base-game escalating hype tick (see getBaseHypeTick in shared).
     */
    consecutivePointHits: smallint('consecutive_point_hits').notNull().default(0),

    /**
     * Per-boss-fight counter (`bossPointHits` in code). Meaning depends on the rule:
     *   DOUBLE_TIME (Sarge):     point-phase rolls used against the clock.
     *   DISABLE_CREW (Le Prix):  charmed slot index.
     *   CROSS_CALIBRATION:       Executive rating 0–4 (enters at 2).
     *   TIDAL_SURGE (Sovereign): tide stage (FB-037: Dead Calm / Undertow / High Tide).
     *   CONVERGENCE (Architect): seven-out count.
     * Set on every marker entry via getBossEntryCounter(); 0 outside boss fights.
     */
    bossPointHits: smallint('boss_roll_count').notNull().default(0),

    // ── Active bets — JSONB, values in cents ──────────────────────────────

    /**
     * Current bet amounts for the active roll.
     * Typed as Bets from the shared package. All values are integer cents.
     * Validated server-side on every bet placement.
     *
     * Default: all zeroes. Player must bet before rolling.
     */
    bets: jsonb('bets')
      .$type<Bets>()
      .notNull()
      .default({
        passLine: 0,
        odds:     0,
        hardways: { hard4: 0, hard6: 0, hard8: 0, hard10: 0 },
      }),

    // ── Crew configuration — JSONB ─────────────────────────────────────────

    /**
     * The player's 5 crew slots in cascade order (left → right = index 0 → 4).
     * Each element is either a StoredCrewSlot or null (empty slot).
     *
     * This column is updated after every roll to persist cooldown state changes.
     * The full CrewMember objects (with execute() functions) are reconstructed
     * in memory from this data using the crewRegistry on each request.
     */
    crewSlots: jsonb('crew_slots')
      .$type<StoredCrewSlots>()
      .notNull()
      .default([null, null, null, null, null]),

    // ── Crew-expansion counters (FB-012) ──────────────────────────────────

    /**
     * The dice total from the immediately preceding roll this shooter.
     * NULL on a shooter's first roll and after any shooter change (SEVEN_OUT).
     * Read by Momentum (19), Echo (20), and Contrarian (30) during the cascade.
     *
     * Migration: migrate-crew-expansion.ts
     */
    previousRollTotal: smallint('previous_roll_total'),

    /**
     * 1-based roll count for the current shooter. Incremented BEFORE the
     * cascade runs so crew always see the current roll's position.
     * Resets to 0 after SEVEN_OUT (next shooter starts at 1).
     * Read by Bookkeeper (28).
     *
     * Migration: migrate-crew-expansion.ts
     */
    shooterRollCount: smallint('shooter_roll_count').notNull().default(0),

    /**
     * Consecutive NO_RESOLUTION rolls accumulated so far in the current
     * point phase — does NOT include the current roll. Resets on POINT_HIT,
     * SEVEN_OUT, or any come-out outcome.
     * Read by Pressure Cooker (29).
     *
     * Migration: migrate-crew-expansion.ts
     */
    pointPhaseBlankStreak: smallint('point_phase_blank_streak').notNull().default(0),

    /**
     * Per-run unlock progress counters, reset each time a new run segment starts.
     * Tracks raw event counts for per-run unlock conditions (IDs 1, 2, 3, 4, 6, 7, 15).
     * Shape: { naturalsThisRun, hardwayWinBitsThisRun, hardwayWinsThisRun,
     *           consecutivePairedStreak, sevenOutsThisRun, repeatingDiceRef,
     *           repeatingDiceStreak, soloMarkersConsecutive }
     *
     * hardwayWinBitsThisRun: bitmask of distinct hardway numbers won this run.
     *   bit 0 (1) = Hard 4, bit 1 (2) = Hard 6, bit 2 (4) = Hard 8, bit 3 (8) = Hard 10.
     *   Unlock fires when popcount >= 3 (ID 4, Mathlete).
     *
     * hardwayWinsThisRun: total hardway wins this run (any number, any repeat).
     *   Unlock fires when count >= 3 (ID 7, Big Spender).
     *
     * repeatingDiceRef encodes the unordered combo being tracked as
     * min(d1,d2)*10 + max(d1,d2) (valid range 11–66); 0 = no streak in progress.
     *
     * soloMarkersConsecutive: consecutive markers cleared with exactly 1 crew in slot.
     *   Resets to 0 at the start of each floor (marker index % 3 === 0).
     *   Unlock fires when count >= 3 at a floor-end marker (index % 3 === 2) (ID 15, Lucky Charm).
     *   Optional on old rows — treated as 0 via ?? 0.
     *
     * Migration: migrate-crew-expansion.ts
     */
    perRunUnlockCounters: jsonb('per_run_unlock_counters')
      .$type<{
        naturalsThisRun:          number;
        hardwayWinBitsThisRun:    number;
        hardwayWinsThisRun:       number;
        consecutivePairedStreak:  number;
        sevenOutsThisRun:         number;
        repeatingDiceRef:         number;
        repeatingDiceStreak:      number;
        soloMarkersConsecutive?:  number;
        /** FB-043 Phase 8: the rail crew's unlock counters (lib/railUnlocks.ts). */
        rail?:                    import('../lib/railUnlocks.js').RailUnlockCounters;
      }>()
      .notNull()
      .default({ naturalsThisRun: 0, hardwayWinBitsThisRun: 0, hardwayWinsThisRun: 0, consecutivePairedStreak: 0, sevenOutsThisRun: 0, repeatingDiceRef: 0, repeatingDiceStreak: 0 }),

    /**
     * Crew IDs guaranteed to appear in the next Pub draft for this run.
     * Populated when a cinematic unlock fires mid-run so the newly unlocked
     * crew member is surfaced to the player at the next recruitment screen.
     * Cleared after the Pub draft is generated.
     */
    guaranteedPubDraftIds: integer('guaranteed_pub_draft_ids').array().notNull().default(sql`'{}'::integer[]`),

    /**
     * The Pub draft offered at the current TRANSITION, saved the first time
     * GET /runs/:id/pub-draft runs so refreshing can't re-roll it. Hiring is
     * only accepted for crew in `crewIds`. NULL until generated; cleared when
     * the player leaves the Pub (recruit or skip).
     */
    pubDraft: jsonb('pub_draft').$type<StoredPubDraft | null>(),

    /**
     * Crew IDs unlocked during this specific run (as opposed to all-time
     * unlockedCrewIds on the user). Used to drive the cinematic unlock
     * sequence and to populate guaranteedPubDraftIds without re-querying
     * the user row. Reset to empty at the start of each new run.
     */
    crewUnlockedThisRun: integer('crew_unlocked_this_run').array().notNull().default(sql`'{}'::integer[]`),

    // ── Mechanic freeze — persisted across rolls ───────────────────────────

    /**
     * Active freeze set by The Mechanic ability. null when no freeze is in effect.
     * Set by POST /runs/:id/mechanic-freeze; decremented by the roll handler;
     * cleared on SEVEN_OUT or when rollsRemaining reaches 0.
     */
    mechanicFreeze: jsonb('mechanic_freeze')
      .$type<{ lockedValue: number; rollsRemaining: number } | null>(),

    /**
     * Comp perk IDs earned during this specific run by defeating bosses.
     * Written by recruit.ts when a boss victory yields a non-NONE comp reward.
     * Read by rolls.ts to enforce per-run comp mechanics (SEA_LEGS = The Keepsake, POSEIDONS_FAVOR, etc.).
     * Scoped to the run — starts empty, never carries over across runs.
     *
     * Migration: migrate-add-run-comp-perk-ids.ts
     */
    compPerkIds: integer('comp_perk_ids').array().notNull().default(sql`'{}'::integer[]`),

    /**
     * Number of active crew slots for this run: 3 (start), 4 (after BOARD_SEAT),
     * or 5 (after CARGO_HOLD). New runs start with 3 active slots.
     * resolveCascade() only fires crew in slots 0..unlockedSlots-1.
     *
     * Migration: migrate-add-unlocked-slots.ts (backfills existing rows to 5)
     */
    unlockedSlots: integer('unlocked_slots').notNull().default(3),

    // ── Meta ───────────────────────────────────────────────────────────────

    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),

    /**
     * Bumped on every roll settlement. Enables optimistic concurrency:
     * if two requests race, the second will hit a stale-state mismatch.
     */
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),

    /** True once the final GAME_OVER rewards have been written to users.lifetime_earnings_cents. */
    rewardsFinalised: boolean('rewards_finalised').notNull().default(false),

    /**
     * The largest single-roll amplified profit earned during this run, in cents.
     * Computed as: settleTurn(ctx) - ctx.baseStakeReturned
     * Updated on every winning roll via fire-and-forget (same pattern as maxBankrollCents).
     * Stored here so it can be read once at GAME_OVER for leaderboard submission without
     * requiring a separate max-aggregation query over roll history.
     *
     * Migration: server.ts startup block (highest_roll_amplified_cents)
     */
    highestRollAmplifiedCents: bigint('highest_roll_amplified_cents', { mode: 'number' }).notNull().default(0),

    /**
     * The highest bankroll reached at any point during this run, in cents.
     * Updated via fire-and-forget after every roll when the new bankroll exceeds
     * the stored peak. Read at GAME_OVER for leaderboard submission.
     * Allows "Gone but Not Forgotten" to sort by best-ever rather than final (usually $0).
     *
     * Migration: server.ts startup block (peak_bankroll_cents)
     */
    peakBankrollCents: bigint('peak_bankroll_cents', { mode: 'number' }).notNull().default(0),

    /**
     * FB-028: true for runs created via Developer Mode. Dev runs are excluded
     * from the leaderboard, unlock evaluation, and user stats
     * (maxBankrollCents, highestMarkerReached).
     */
    isDevRun: boolean('is_dev_run').notNull().default(false),
  },
  (t) => ({
    userIdIdx: index('runs_user_id_idx').on(t.userId),
    activeRunIdx: index('runs_active_idx')
      .on(t.userId, t.status)
      .where(sql`status != 'GAME_OVER'`),
  }),
);

// ---------------------------------------------------------------------------
// RELATIONS (Drizzle query API)
// ---------------------------------------------------------------------------

export const usersRelations = relations(users, ({ many }) => ({
  runs:               many(runs),
  leaderboardEntries: many(leaderboardEntries),
}));

export const runsRelations = relations(runs, ({ one }) => ({
  user: one(users, {
    fields:     [runs.userId],
    references: [users.id],
  }),
  leaderboardEntry: one(leaderboardEntries, {
    fields:     [runs.id],
    references: [leaderboardEntries.runId],
  }),
}));

// ---------------------------------------------------------------------------
// CREW DEFINITIONS TABLE
// Static reference data for every crew member in the game.
// Seeded once by apps/api/src/db/seed.ts and rarely mutated thereafter.
// ---------------------------------------------------------------------------

export const crewDefinitions = pgTable('crew_definitions', {
  /** Stable numeric ID. Must match CrewMember.id in packages/shared. */
  id: integer('id').primaryKey(),

  /** Display name. e.g. '"Lefty" McGuffin'. */
  name: text('name').notNull(),

  /** Thematic category — maps to the AbilityCategory union in shared/types.ts. */
  abilityCategory: abilityCategoryEnum('ability_category').notNull(),

  /**
   * Governs how cooldown is managed. Stored for display / tooltips on the
   * Pub screen so clients know what kind of cooldown to show without
   * importing the engine.
   */
  cooldownType: cooldownTypeEnum('cooldown_type').notNull(),

  /** Key for the 16-bit sprite sheet frame. e.g. 'lefty', 'nervous_intern'. */
  visualId: text('visual_id').notNull(),

  /**
   * One-line flavour description of the crew member's ability.
   * Shown on the Pub screen recruitment card.
   * @deprecated Use briefDescription instead. Kept for backwards compatibility.
   */
  description: text('description'),

  /**
   * Rarity tier. Controls unlock gating. 'Starter' = always available (IDs 16–30).
   * IDs 1–15 each have a specific rarity earned via unlock conditions.
   *
   * Migration: migrate-crew-expansion.ts
   */
  rarity: text('rarity').notNull().default('Common'),

  /**
   * One-sentence description shown on crew cards and hover tooltips. ≤ 80 chars.
   *
   * Migration: migrate-crew-expansion.ts
   */
  briefDescription: text('brief_description'),

  /**
   * 2–3 sentences shown in the expanded help view. ≤ 300 chars.
   *
   * Migration: migrate-crew-expansion.ts
   */
  detailedDescription: text('detailed_description'),

  /**
   * Human-readable description of the unlock condition.
   * Empty string for Starter rarity (no unlock required).
   *
   * Migration: migrate-crew-expansion.ts
   */
  unlockDescription: text('unlock_description').notNull().default(''),

  /**
   * First-person character quote displayed in the cinematic unlock modal.
   * Written in the crew member's voice, describing what drew them to the player.
   * Null (and omitted from the modal) until authored and re-seeded.
   *
   * Migration: migrate-add-unlock-quote.ts
   */
  unlockQuote: text('unlock_quote'),

  /**
   * True for Starter crew (IDs 16–30) — always available without unlock.
   * IDs 1–15 require explicit unlock; this is false for all of them.
   * Semantic change from original "MVP roster" meaning — client filters on this.
   *
   * Migration: migrate-crew-expansion.ts sets existing rows (1–15) to false.
   */
  isStarterRoster: boolean('is_starter_roster').notNull().default(false),
});

export type CrewDefinitionRow = typeof crewDefinitions.$inferSelect;
export type NewCrewDefinition  = typeof crewDefinitions.$inferInsert;

// ---------------------------------------------------------------------------
// LEADERBOARD ENTRIES TABLE (FB-014)
// One row per run that reached GAME_OVER. Written by submitLeaderboardEntry()
// in apps/api/src/routes/leaderboard.ts. Read by GET /api/v1/leaderboard.
// ---------------------------------------------------------------------------

export const leaderboardEntries = pgTable(
  'leaderboard_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    runId: uuid('run_id')
      .notNull()
      .references(() => runs.id, { onDelete: 'cascade' }),

    /**
     * Denormalized from users.username at submission time — the player's alias,
     * never their legal name. Avoids N+1 Clerk API calls when rendering Top 25.
     */
    displayName: text('display_name').notNull(),

    /**
     * Player's real first name at run-end time, for internal auditing.
     * Denormalized from users.first_name. Never surfaced in public API responses.
     */
    firstName: text('first_name'),

    /**
     * Player's real last name at run-end time, for internal auditing.
     * Denormalized from users.last_name. Never surfaced in public API responses.
     */
    lastName: text('last_name'),

    /** Final bankroll at GAME_OVER, in cents. Primary sort key. */
    finalBankrollCents: bigint('final_bankroll_cents', { mode: 'number' }).notNull(),

    /**
     * Largest single-roll amplified profit from runs.highest_roll_amplified_cents.
     * Formula: settleTurn(ctx) - ctx.baseStakeReturned
     * Displayed as "Highest Single Roll Win" in the leaderboard entry.
     */
    highestRollAmplifiedCents: bigint('highest_roll_amplified_cents', { mode: 'number' }).notNull().default(0),

    /**
     * Peak bankroll reached at any point during the run, from runs.peak_bankroll_cents.
     * Primary sort key for "Gone but Not Forgotten" — final bankroll is almost always $0.
     * Defaults to 0 for entries created before this column was added.
     *
     * Migration: server.ts startup block (peak_bankroll_cents on leaderboard_entries)
     */
    peakBankrollCents: bigint('peak_bankroll_cents', { mode: 'number' }).notNull().default(0),

    /**
     * Index into GAUNTLET (0–8) at the time of GAME_OVER.
     * For winners: value is 9 (GAUNTLET.length — past the last valid index).
     * For non-winners: 0–8, indicating how far they progressed.
     * Used to sort the "Gone but not Forgotten" section.
     */
    highestMarkerIndex: smallint('highest_marker_index').notNull(),

    /** Shooter lives remaining at GAME_OVER. Tie-breaker within identical bankrolls. */
    shootersRemaining: smallint('shooters_remaining').notNull(),

    /**
     * Crew slot arrangement at GAME_OVER.
     * Array of 5 elements: { id: number; name: string } | null.
     * Names are denormalized at submission time to avoid a join on every read.
     */
    crewLayout: jsonb('crew_layout')
      .$type<({ id: number; name: string } | null)[]>()
      .notNull(),

    /**
     * True if the player cleared the final gauntlet marker (Executive defeated).
     * Determines which section of the Global tab this entry belongs to.
     */
    didWinRun: boolean('did_win_run').notNull(),

    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    runIdUniq: uniqueIndex('leaderboard_entries_run_id_idx').on(t.runId),
    winnersIdx: index('leaderboard_entries_winners_idx')
      .on(t.finalBankrollCents, t.shootersRemaining)
      .where(sql`did_win_run = true`),
    nonWinnersIdx: index('leaderboard_entries_nonwinners_idx')
      .on(t.highestMarkerIndex, t.finalBankrollCents)
      .where(sql`did_win_run = false`),
    userBankrollIdx: index('leaderboard_entries_user_bankroll_idx')
      .on(t.userId, t.finalBankrollCents),
  }),
);

export type LeaderboardEntryRow = typeof leaderboardEntries.$inferSelect;
export type NewLeaderboardEntry  = typeof leaderboardEntries.$inferInsert;

export const leaderboardEntriesRelations = relations(leaderboardEntries, ({ one }) => ({
  user: one(users, { fields: [leaderboardEntries.userId], references: [users.id] }),
  run:  one(runs,  { fields: [leaderboardEntries.runId],  references: [runs.id]  }),
}));

// ---------------------------------------------------------------------------
// INFERRED TYPES (handy for controller layer)
// ---------------------------------------------------------------------------

/** A fully hydrated row from the `users` table. */
export type UserRow = typeof users.$inferSelect;

/** A fully hydrated row from the `runs` table. */
export type RunRow = typeof runs.$inferSelect;

/** Shape for inserting a new run. */
export type NewRun = typeof runs.$inferInsert;

/** Shape for inserting a new user. */
export type NewUser = typeof users.$inferInsert;

// ---------------------------------------------------------------------------
// FEEDBACK SUBMISSIONS TABLE (FB-018)
// One row per playtester feedback submission. Written by POST /api/v1/feedback.
// ---------------------------------------------------------------------------

export const feedbackSubmissions = pgTable('feedback_submissions', {
  id: serial('id').primaryKey(),

  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),

  /** Feedback category, e.g. 'bug', 'suggestion', 'general'. */
  type: text('type').notNull(),

  /** Optional 1–5 star rating provided by the player. */
  rating: integer('rating'),

  /** Free-text feedback body. Required. */
  comment: text('comment').notNull(),

  /**
   * Deep context payload captured at submission time.
   * Includes current run state snapshot, floor, phase, bankroll, crew, etc.
   */
  context: jsonb('context'),

  submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull().defaultNow(),
});

export type FeedbackSubmissionRow = typeof feedbackSubmissions.$inferSelect;
export type NewFeedbackSubmission  = typeof feedbackSubmissions.$inferInsert;
