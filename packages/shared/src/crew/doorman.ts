// =============================================================================
// CREW: THE DOORMAN
// packages/shared/src/crew/doorman.ts
//
// Category:    TABLE
// Ability:     Dynamic additive (0.25× max-bet) on every come-out roll.
// Cooldown:    none
//
// Trigger: NATURAL || CRAPS_OUT || POINT_SET
// The Doorman is the only crew that fires on POINT_SET come-outs.
// Makes every come-out — good or bad — earn something.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';

const ADDITIVE_MULT = 0.25;  // 0.25× the current marker's max bet

export const doorman: CrewMember = {
  id:               24,
  name:             'The Doorman',
  abilityCategory:  'TABLE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'doorman',
  rarity:           'Starter',

  trigger(ctx: TurnContext): boolean {
    return (
      ctx.rollResult === 'NATURAL' ||
      ctx.rollResult === 'CRAPS_OUT' ||
      ctx.rollResult === 'POINT_SET'
    );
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
