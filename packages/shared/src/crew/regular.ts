// =============================================================================
// CREW: THE REGULAR
// packages/shared/src/crew/regular.ts
//
// Category:    PAYOUT
// Ability:     On a Natural (7 or 11 on the come-out), adds a floor-scaled
//              bonus (0.40× current max bet) to the payout pool.
// Cooldown:    none
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';

const ADDITIVE_MULT = 0.40;  // 0.40× the current marker's max bet

export const regular: CrewMember = {
  id:               6,
  name:             'The Regular',
  abilityCategory:  'PAYOUT',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'regular',
  rarity:           'Uncommon',

  trigger(ctx: TurnContext): boolean {
    return ctx.rollResult === 'NATURAL';
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    const maxBet   = ctx.crewCashBaseCents;  // FB-041: table max × the floor's crew-cash scale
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
