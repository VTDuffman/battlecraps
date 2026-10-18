// =============================================================================
// CREW: THE CLOSE CALL
// packages/shared/src/crew/closeCall.ts
//
// Category:    DICE
// Ability:     Dynamic additive (0.35× max-bet) whenever dice show consecutive values.
// Cooldown:    none
//
// Trigger: Math.abs(ctx.dice[0] - ctx.dice[1]) === 1
// Covers: [1,2], [2,3], [3,4], [4,5], [5,6] in either order.
// Frequency: 10/36 ≈ 28% of all rolls.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';

const ADDITIVE_MULT = 0.35;  // 0.35× the current marker's max bet

export const closeCall: CrewMember = {
  id:               18,
  name:             'The Close Call',
  abilityCategory:  'DICE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'close_call',
  rarity:           'Starter',

  trigger(ctx: TurnContext): boolean {
    return Math.abs(ctx.dice[0] - ctx.dice[1]) === 1;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    const maxBet = ctx.crewCashBaseCents;  // FB-041: table max × the floor's crew-cash scale
    const additive = Math.round(ADDITIVE_MULT * maxBet / 100) * 100;

    return {
      context: { ...ctx, additives: ctx.additives + additive },
      newCooldown: 0,
    };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },

};
