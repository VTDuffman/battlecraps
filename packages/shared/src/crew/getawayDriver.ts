// =============================================================================
// CREW: THE GETAWAY DRIVER (FB-043 — survival Legendaries, 2026-10-19) — PARKED (cut after the sim; see PARKED_IDS)
// packages/shared/src/crew/getawayDriver.ts
//
// Category:  TABLE · Legendary · Floor 6+ (the rarity gate holds Legendaries to Floor 7)
// Ability:   On a 7-out, if 3+ other crew fired before them this roll, the
//            shooter escapes — bets lost as on any 7-out, the shooter kept (as
//            a Covenant save). "Get in!"
// Cooldown:  none
//
// The combo: crew who fire ON a 7 — the Mirror, Lucky Charm, the Arsonist,
// the Floor Walker, Lefty. Seat matters: they only count crew to their left,
// so the rightmost seat sees the most. Can't stop Sarge's TIME'S UP (the clock
// turns a blank into a 7-out after the cascade, like every save).
// =============================================================================

import type { CrewMember, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';
import { GETAWAY_DRIVER_ID } from './ids.js';
import { RAIL_CREW_TUNING } from './tuning.js';

/** Other seats that fired before this one this roll. */
function firedBefore(rail: RailView): number {
  return new Set(rail.firedSoFar.filter((f) => f.slotIndex !== rail.slotIndex).map((f) => f.slotIndex)).size;
}

export const getawayDriver: CrewMember = {
  id:               GETAWAY_DRIVER_ID,
  name:             'The Getaway Driver',
  abilityCategory:  'TABLE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'getaway_driver',
  rarity:           'Legendary',
  minFloor:         6,

  trigger(ctx: TurnContext, rail: RailView): boolean {
    if (ctx.rollResult !== 'SEVEN_OUT' || ctx.flags.escaped) return false;
    const t = RAIL_CREW_TUNING.getaway;
    return t.mode === 'hype' ? ctx.hype >= t.hypeAt : firedBefore(rail) >= t.needFires;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    return {
      context:     { ...ctx, flags: { ...ctx.flags, escaped: true } },
      newCooldown: 0,
      signal:      'GETAWAY',
    };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
