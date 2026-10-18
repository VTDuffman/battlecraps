// =============================================================================
// CREW: THE ECHO
// packages/shared/src/crew/echo.ts
//
// Category:    HYPE
// Ability:     +0.6 Hype when the dice repeat the same total as the last roll.
// Cooldown:    none
//
// Trigger: ctx.previousRollTotal !== null && ctx.diceTotal === ctx.previousRollTotal
// Does not fire on the shooter's first roll (previousRollTotal === null).
// Frequency: ~17% of rolls after the first of a shooter.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';

const HYPE_BOOST = 0.6;  // FB-041: crew Hype ×1.5 (was 0.4)

export const echo: CrewMember = {
  id:               20,
  name:             'The Echo',
  abilityCategory:  'HYPE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'echo',
  rarity:           'Starter',

  trigger(ctx: TurnContext): boolean {
    return ctx.previousRollTotal !== null && ctx.diceTotal === ctx.previousRollTotal;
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
