// =============================================================================
// RAIL CREW TUNING (FB-043)
// packages/shared/src/crew/tuning.ts
//
// Every number the 22 rail crew (IDs 31–52) use, in one place. The crew read
// these at call time, so the synergy sim (scripts/sim/crew-synergy-sim.mjs) can
// try other values and caps on the real engine.
//
// The app NEVER mutates this object — it's the shipped tuning. Only the sim
// does, and it restores the defaults after each experiment.
// =============================================================================

export interface RailCrewTuning {
  wingman:     { cashMult: number };
  hypeMan:     { hype: number };
  middleChild: { share: number };
  fence:       { ceiling: number; cashPerHype: number };
  /** `winsOnly`: convert only on a winning roll (a multiplier on a roll that pays nothing destroys the cash). */
  alchemist:   { multPerMaxBet: number; winsOnly: boolean };
  arsonist:    { burnShare: number };
  loanShark:   { loanMult: number; interest: number };
  /** `capHundredths`: the most the Collector can store (null = no cap). */
  collector:   { perFireHundredths: number; capHundredths: number | null };
  apprentice:  { graduatesAt: number };
  /** `capStreak`: the longest streak that counts (null = no cap). */
  streaker:    { busyRoll: number; perRoll: number; capStreak: number | null };
  cannibal:    { mealScale: number };
  /** `cap`: the biggest Loner multiplier (null = no cap). */
  loner:       { perEmpty: number; cap: number | null };
  unionRep:    { hypePerMember: number };
  /**
   * `mode`: 'all' — if every other slot fired (no empties), +`bonus` × the roll's crew cash;
   * 'each' — +`perFire` × the roll's crew cash for every other crew member who fired.
   */
  anchor:      { mode: 'all' | 'each'; bonus: number; perFire: number };
  palindrome:  { mult: number };
  martyr:      { boostPct: number };
  scapegoat:   { hazardPayMult: number };
}

/** The shipped numbers (FB-043 starting values until the Phase 3 sign-off). */
export const DEFAULT_RAIL_CREW_TUNING: Readonly<RailCrewTuning> = Object.freeze({
  wingman:     { cashMult: 0.3 },
  hypeMan:     { hype: 0.2 },
  middleChild: { share: 0.5 },
  fence:       { ceiling: 2.0, cashPerHype: 2.0 },
  alchemist:   { multPerMaxBet: 0.1, winsOnly: false },
  arsonist:    { burnShare: 0.5 },
  loanShark:   { loanMult: 1.5, interest: 1.5 },
  collector:   { perFireHundredths: 1, capHundredths: null },
  apprentice:  { graduatesAt: 15 },
  streaker:    { busyRoll: 3, perRoll: 0.1, capStreak: null },
  cannibal:    { mealScale: 1.5 },
  loner:       { perEmpty: 1.5, cap: null },
  unionRep:    { hypePerMember: 0.05 },
  anchor:      { mode: 'all' as 'all' | 'each', bonus: 1, perFire: 0.25 },
  palindrome:  { mult: 2 },
  martyr:      { boostPct: 25 },
  scapegoat:   { hazardPayMult: 0.5 },
});

/** The live tuning the crew read. Sim-only overrides — the app never writes it. */
export const RAIL_CREW_TUNING: RailCrewTuning = structuredClone(DEFAULT_RAIL_CREW_TUNING) as RailCrewTuning;

/** Sim helper: put the shipped numbers back. */
export function resetRailCrewTuning(): void {
  const fresh = structuredClone(DEFAULT_RAIL_CREW_TUNING) as RailCrewTuning;
  for (const key of Object.keys(fresh) as (keyof RailCrewTuning)[]) {
    Object.assign(RAIL_CREW_TUNING[key], fresh[key]);
  }
}
