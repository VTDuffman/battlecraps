// =============================================================================
// CREW: THE MIRROR
// packages/shared/src/crew/mirror.ts
//
// Category:    HYPE
// Ability:     +0.3 Hype on any roll totalling 7, regardless of phase.
// Cooldown:    none
//
// Fires on both NATURAL (come-out 7) and SEVEN_OUT (point-phase 7).
// Seven Outs still lose, but the shooter carries Hype into the next turn.
// Frequency: 6/36 ≈ 17% of all rolls.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';

const HYPE_BOOST = 0.3;  // FB-041: crew Hype ×1.5 (was 0.2)

export const mirror: CrewMember = {
  id:               27,
  name:             'The Mirror',
  abilityCategory:  'HYPE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'mirror',
  rarity:           'Starter',

  trigger(ctx: TurnContext): boolean {
    return ctx.diceTotal === 7;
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
