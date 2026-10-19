// =============================================================================
// CREW: THE FIXER (FB-043 — survival Legendaries, 2026-10-19) — PARKED (cut after the sim; see PARKED_IDS)
// packages/shared/src/crew/fixer.ts
//
// Category:  WILDCARD · Legendary · Floor 6+ (the rarity gate holds Legendaries to Floor 7)
// Ability:   On a Point Hit, the boss's rule takes the next roll off. "It's
//            handled." Each fire — their own, a Mimic's copy, a Roadie's
//            retrigger — is one more roll off.
// Cooldown:  none
//
// The fire itself is a signal; the server counts the roll's Fixer fires
// (`fixRollsGranted`) and suspends the rule(s) in force on the rolls that
// follow. What "off" means per boss (rolls.ts, through ruleOn):
//   The Foreman     no skim taken, but the roll still counts toward the Payoff
//   Sarge           the clock doesn't tick (and can't run out)
//   Mme. Le Prix    no charm: the charmed crew member fires; no re-pick
//   The Executive   the rating doesn't move: no PIP, no bonus
//   The Hierophant  crew cash is paid, not held; no seizure
//   The Sovereign   no tide effect; the tide doesn't advance
//   The Commander   no bleed
//   The Emissary    no lag (effects land now); a 7-out starts no blackout
//   The Architect   every room's rule is off; a 7-out builds no room
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';
import { FIXER_ID, MIMIC_CREW_ID } from './ids.js';
import { RAIL_CREW_TUNING } from './tuning.js';

export const fixer: CrewMember = {
  id:               FIXER_ID,
  name:             'The Fixer',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'fixer',
  rarity:           'Legendary',
  minFloor:         6,

  trigger(ctx: TurnContext): boolean {
    return ctx.rollResult === 'POINT_HIT';
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    return { context: ctx, newCooldown: 0, signal: 'FIX' };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};

/** The fields of a cascade event the count needs. */
interface FixEvent {
  readonly slotIndex:    number;
  readonly crewId:       number;
  readonly barkCrewId?:  number;
  readonly copyOfSlot?:  number;
  readonly copyOfSlots?: readonly number[];
}

/**
 * Boss rolls the roll's Fixer fires take off: the Fixer's own fire, a Mimic
 * copying them, a Roadie / Understudy / Middle Child running their ability —
 * each × `rollsPerFire`. `seated` = the crew ID in each slot this roll.
 */
export function fixRollsGranted(events: readonly FixEvent[], seated: readonly (number | null)[]): number {
  let fires = 0;
  for (const e of events) {
    const sources = e.copyOfSlots ?? (e.copyOfSlot !== undefined ? [e.copyOfSlot] : []);
    if (e.crewId === FIXER_ID && sources.length === 0) fires++;
    else if (e.crewId === MIMIC_CREW_ID && e.barkCrewId === FIXER_ID) fires++;
    else fires += sources.filter((s) => seated[s] === FIXER_ID).length;
  }
  return fires * RAIL_CREW_TUNING.fixer.rollsPerFire;
}
