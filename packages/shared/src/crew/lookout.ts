// =============================================================================
// CREW: THE LOOKOUT
// packages/shared/src/crew/lookout.ts
//
// Category:    DICE
// Ability:     +0.30 Hype whenever a 6 appears on either die.
// Cooldown:    none
//
// Trigger: ctx.dice[0] === 6 || ctx.dice[1] === 6
// Frequency: 11/36 ≈ 31% of all rolls.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';

const HYPE_BOOST = 0.30;  // FB-041: crew Hype ×1.5 (was 0.20)

export const lookout: CrewMember = {
  id:               16,
  name:             'The Lookout',
  abilityCategory:  'DICE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'lookout',
  rarity:           'Starter',

  trigger(ctx: TurnContext): boolean {
    return ctx.dice[0] === 6 || ctx.dice[1] === 6;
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
