// =============================================================================
// CREW: "ACE" McGEE
// packages/shared/src/crew/aceMcgee.ts
//
// Category:    DICE
// Ability:     Dynamic additive (0.40× max-bet) whenever a 1 appears on either die.
// Cooldown:    none
//
// Trigger: ctx.dice[0] === 1 || ctx.dice[1] === 1
// Frequency: 11/36 ≈ 31% of all rolls.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';

const ADDITIVE_MULT = 0.40;  // 0.40× the current marker's max bet

export const aceMcgee: CrewMember = {
  id:               17,
  name:             '"Ace" McGee',
  abilityCategory:  'DICE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'ace_mcgee',
  rarity:           'Starter',

  trigger(ctx: TurnContext): boolean {
    return ctx.dice[0] === 1 || ctx.dice[1] === 1;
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
