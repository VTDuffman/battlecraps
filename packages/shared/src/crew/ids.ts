// =============================================================================
// FB-043 CREW IDS
// packages/shared/src/crew/ids.ts
//
// IDs of the rail crew (31–52), in a file of their own so the engine (cascade,
// rail rules, boss interplay) can name them without importing the crew files.
// =============================================================================

export const WINGMAN_ID       = 31;
export const HYPE_MAN_ID      = 32;
export const ROADIE_ID        = 33;
export const UNDERSTUDY_ID    = 34;
export const BODYGUARD_ID     = 35;
export const MIDDLE_CHILD_ID  = 36;
export const FENCE_ID         = 37;
export const ALCHEMIST_ID     = 38;
export const ARSONIST_ID      = 39;
export const LOAN_SHARK_ID    = 40;
export const COLLECTOR_ID     = 41;
export const APPRENTICE_ID    = 42;
export const STREAKER_ID      = 43;
export const CANNIBAL_ID      = 44;
export const LONER_ID         = 45;
export const UNION_REP_ID     = 46;
export const ANCHOR_ID        = 47;
export const PALINDROME_ID    = 48;
export const RINGLEADER_ID    = 49;
export const INSOMNIAC_ID     = 50;
export const MARTYR_ID        = 51;
export const SCAPEGOAT_ID     = 52;

// Existing crew the rail rules name.
export const LEFTY_ID        = 1;
export const MECHANIC_ID     = 3;
export const MATHLETE_ID     = 4;
export const FLOOR_WALKER_ID = 5;
export const MIMIC_CREW_ID   = 13;
export const OLD_PRO_CREW_ID = 14;
export const LUCKY_CHARM_CREW_ID = 15;

/** Crew who re-run another slot's ability — never retriggered themselves. */
export const RETRIGGER_IDS: ReadonlySet<number> = new Set([ROADIE_ID, RINGLEADER_ID]);

/**
 * Crew the Ringleader doesn't force (besides every DICE crew member): saves,
 * copiers / retriggers, passives, and rail-shape rules a force would just switch on.
 */
export const UNFORCED_IDS: ReadonlySet<number> = new Set([
  LEFTY_ID, MECHANIC_ID, MATHLETE_ID, FLOOR_WALKER_ID, MIMIC_CREW_ID, OLD_PRO_CREW_ID, LUCKY_CHARM_CREW_ID,
  ROADIE_ID, UNDERSTUDY_ID, BODYGUARD_ID, MIDDLE_CHILD_ID, RINGLEADER_ID, INSOMNIAC_ID, MARTYR_ID, SCAPEGOAT_ID,
  APPRENTICE_ID, LONER_ID, UNION_REP_ID, ANCHOR_ID, PALINDROME_ID,
  53, 54, 55,   // the Getaway Driver, the Bail Bondsman, the Fixer
]);

/**
 * Crew whose ability can't be copied: the Martyr (a copy would save the shooter
 * without anyone leaving), and those whose ability is their own memory or seat
 * (copying them would do nothing or double-count).
 */
export const UNCOPYABLE_IDS: ReadonlySet<number> = new Set([
  MARTYR_ID, APPRENTICE_ID, CANNIBAL_ID, RINGLEADER_ID, BODYGUARD_ID, INSOMNIAC_ID, SCAPEGOAT_ID,
  54,           // the Bail Bondsman (passive)
]);

/**
 * Crew the Cannibal can't eat: anything that isn't plain cash / Hype / multiplier
 * — dice crew, saves, copiers, passives, and crew whose power is their memory.
 */
export const INEDIBLE_IDS: ReadonlySet<number> = new Set([
  ...UNFORCED_IDS, ...UNCOPYABLE_IDS, CANNIBAL_ID, COLLECTOR_ID, STREAKER_ID, ARSONIST_ID, LOAN_SHARK_ID,
  53, 54, 55,
]);

// ── FB-043 survival Legendaries (2026-10-19) — PARKED ──────────────────────
// Simmed and cut for now (docs/design/fb-043-sim-results.md, Addendum III): none
// beat a Starter in its seat. Kept in the engine to workshop later; never seeded,
// so never drafted. Anything that lists the live roster must skip PARKED_IDS.
export const GETAWAY_DRIVER_ID = 53;
export const BAIL_BONDSMAN_ID  = 54;
export const FIXER_ID          = 55;

/** Parked crew — in the engine, never seeded or drafted (see above). */
export const PARKED_IDS: ReadonlySet<number> = new Set([GETAWAY_DRIVER_ID, BAIL_BONDSMAN_ID, FIXER_ID]);

/** The saves — what the reworked Ringleader forces on a 7-out, and the Cannibal may eat. */
export const SAVE_IDS: ReadonlySet<number> = new Set([LEFTY_ID, FLOOR_WALKER_ID, LUCKY_CHARM_CREW_ID, MARTYR_ID]);
