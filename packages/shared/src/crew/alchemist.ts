// =============================================================================
// CREW: THE ALCHEMIST (FB-043 — Converters)
// packages/shared/src/crew/alchemist.ts
//
// Category:  WILDCARD · Epic · Floor 4+
// Ability:   Turns cash into ×Mult — on a winning roll only. Takes the crew
//            cash added before them this roll and adds a multiplier of
//            ×(1 + 0.5 per max bet taken). "Gold into more gold."
// Cooldown:  none
//
// Additives are multiplied anyway, so this pays off when the BASE win is big —
// a multiplier scales the whole payout, cash only adds to it. Wins only (Phase 3
// sim): on a roll that pays nothing a multiplier multiplies nothing, so the old
// every-roll rule destroyed the cash (one Alchemist took a rail from 98% to 44%).
// =============================================================================

import type { CrewMember, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { cashSoFar, hasWin, runCrew } from './rail.js';
import { ALCHEMIST_ID } from './ids.js';
import { RAIL_CREW_TUNING } from './tuning.js';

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
    return hasWin(ctx) && ctx.crewCashBaseCents > 0 && ctx.additives > 0 && cashSoFar(rail) > 0;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    if (ctx.crewCashBaseCents <= 0) return { context: ctx, newCooldown: 0 };
    const taken = Math.min(cashSoFar(rail), ctx.additives);
    if (taken <= 0) return { context: ctx, newCooldown: 0 };
    const mult = Math.round((1 + RAIL_CREW_TUNING.alchemist.multPerMaxBet * taken / ctx.crewCashBaseCents) * 10_000) / 10_000;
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
