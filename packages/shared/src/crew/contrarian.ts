// =============================================================================
// CREW: THE CONTRARIAN
// packages/shared/src/crew/contrarian.ts
//
// Category:    WILDCARD
// Ability:     Dynamic additive (0.25× max-bet) whenever this roll total < last.
// Cooldown:    none
//
// Trigger: ctx.previousRollTotal !== null && ctx.diceTotal < ctx.previousRollTotal
// Does not fire on the shooter's first roll (previousRollTotal === null).
// Frequency: ~40% of rolls after the first of a shooter.
//
// Together with The Momentum (fires on ascent) and The Echo (fires on repeat),
// the trio covers nearly every roll of a shooter with distinct rewards.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';

const ADDITIVE_MULT = 0.25;  // 0.25× the current marker's max bet

export const contrarian: CrewMember = {
  id:               30,
  name:             'The Contrarian',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'contrarian',
  rarity:           'Starter',

  trigger(ctx: TurnContext): boolean {
    return ctx.previousRollTotal !== null && ctx.diceTotal < ctx.previousRollTotal;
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
