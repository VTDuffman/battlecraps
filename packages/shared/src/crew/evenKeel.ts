// =============================================================================
// CREW: THE EVEN KEEL
// packages/shared/src/crew/evenKeel.ts
//
// Category:    TABLE
// Ability:     Dynamic additive (0.50× max-bet) whenever both dice show even faces.
// Cooldown:    none
//
// Trigger: ctx.dice[0] % 2 === 0 && ctx.dice[1] % 2 === 0
// Frequency: 9/36 = 25% of all rolls.
// Complements The Odd Couple: Hype on odd rolls, cash on even ones.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';

const ADDITIVE_MULT = 0.50;  // 0.50× the current marker's max bet

export const evenKeel: CrewMember = {
  id:               23,
  name:             'The Even Keel',
  abilityCategory:  'TABLE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'even_keel',
  rarity:           'Starter',

  trigger(ctx: TurnContext): boolean {
    return ctx.dice[0] % 2 === 0 && ctx.dice[1] % 2 === 0;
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
