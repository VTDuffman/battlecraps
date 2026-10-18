// =============================================================================
// CREW: THE BIG SPENDER
// packages/shared/src/crew/bigSpender.ts
//
// Category:    PAYOUT
// Ability:     Dynamic additive (0.75× max-bet) on any roll where a Hardway bet wins.
// Cooldown:    none
//
// The Big Spender is a straightforward PAYOUT crew member. When any hardway
// bet wins, he slaps an extra bonus into the pot. Critically, this additive
// is boosted by Hype and other multipliers in settleTurn().
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';

const ADDITIVE_MULT = 0.75;  // 0.75× the current marker's max bet

export const bigSpender: CrewMember = {
  id:               7,
  name:             'The Big Spender',
  abilityCategory:  'PAYOUT',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'big_spender',
  rarity:           'Uncommon',

  trigger(ctx: TurnContext): boolean {
    // Only activates when a hardway bet has won this roll.
    return ctx.baseHardwaysPayout > 0;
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
