// =============================================================================
// CREW: THE ALCHEMIST (FB-043 — Converters)
// packages/shared/src/crew/alchemist.ts
//
// Category:  WILDCARD · Epic · Floor 4+
// Ability:   Turns cash into ×Mult. Takes the crew cash added before them this
//            roll and adds a multiplier of ×(1 + 0.1 per max bet taken).
//            "Gold into more gold."
// Cooldown:  none
//
// Additives are multiplied anyway, so this pays off when the BASE win is big —
// a multiplier scales the whole payout, cash only adds to it.
// =============================================================================

import type { CrewMember, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { cashSoFar, runCrew } from './rail.js';
import { ALCHEMIST_ID } from './ids.js';

/** Multiplier per max bet of cash converted (FB-043 starting value — sim). */
const MULT_PER_MAX_BET = 0.1;

export const alchemist: CrewMember = {
  id:               ALCHEMIST_ID,
  name:             'The Alchemist',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'alchemist',
  rarity:           'Epic',
  minFloor:         4,

  trigger(ctx: TurnContext, rail: RailView): boolean {
    return ctx.crewCashBaseCents > 0 && ctx.additives > 0 && cashSoFar(rail) > 0;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    if (ctx.crewCashBaseCents <= 0) return { context: ctx, newCooldown: 0 };
    const taken = Math.min(cashSoFar(rail), ctx.additives);
    if (taken <= 0) return { context: ctx, newCooldown: 0 };
    const mult = Math.round((1 + MULT_PER_MAX_BET * taken / ctx.crewCashBaseCents) * 10_000) / 10_000;
    return {
      context: {
        ...ctx,
        additives:   ctx.additives - taken,
        multipliers: [...ctx.multipliers, mult],
      },
      newCooldown: 0,
    };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
