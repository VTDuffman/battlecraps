// =============================================================================
// CREW: "HYPE-TRAIN" HOLLY
// packages/shared/src/crew/hypeTrainHolly.ts
//
// Category:    HYPE
// Ability:     +0.25× Hype on every Point Hit.
//              When the shooter wins, the whole table gets more excited.
//              Hype accumulates across a run — every point hit builds the crowd.
// Cooldown:    none
//
// Examples:
//   Hype 1.0 → Holly fires on Point Hit → Hype 1.15
//   Hype 1.15 → Holly fires on Point Hit → Hype 1.30
//   Hype 1.30 → Holly fires on Point Hit → Hype 1.45
//
// Rounding to 4 decimal places prevents IEEE-754 float accumulation from
// corrupting the final Math.floor() in settleTurn().
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';

const HYPE_BOOST = 0.25;  // FB-041: crew Hype ×1.5, rounded up (was 0.15)

export const hypeTrainHolly: CrewMember = {
  id:               11,
  name:             '"Hype-Train" Holly',
  abilityCategory:  'HYPE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'hype_train_holly',
  rarity:           'Uncommon',

  trigger(ctx: TurnContext): boolean {
    // Only activates on a POINT_HIT — when the shooter makes their point.
    return ctx.rollResult === 'POINT_HIT';
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    // Round to 4 decimal places to prevent float accumulation errors.
    const newHype = Math.round((ctx.hype + HYPE_BOOST) * 10_000) / 10_000;

    return {
      context: { ...ctx, hype: newHype },
      newCooldown: 0,
    };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },

};
