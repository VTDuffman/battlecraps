// =============================================================================
// CREW: THE MOMENTUM
// packages/shared/src/crew/momentum.ts
//
// Category:    HYPE
// Ability:     +0.3 Hype whenever this roll's total is higher than the last.
// Cooldown:    none
//
// Trigger: ctx.previousRollTotal !== null && ctx.diceTotal > ctx.previousRollTotal
// Does not fire on the shooter's first roll (previousRollTotal === null).
// Frequency: ~45% of rolls after the first of a shooter.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';

const HYPE_BOOST = 0.3;  // FB-041: crew Hype ×1.5 (was 0.2)

export const momentum: CrewMember = {
  id:               19,
  name:             'The Momentum',
  abilityCategory:  'HYPE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'momentum',
  rarity:           'Starter',

  trigger(ctx: TurnContext): boolean {
    return ctx.previousRollTotal !== null && ctx.diceTotal > ctx.previousRollTotal;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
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
