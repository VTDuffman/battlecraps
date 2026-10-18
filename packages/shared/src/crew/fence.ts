// =============================================================================
// CREW: THE FENCE (FB-043 — Converters)
// packages/shared/src/crew/fence.ts
//
// Category:  PAYOUT · Rare · Floor 2+
// Ability:   Cashes out Hype. Every roll Hype is above 2.0×, the excess becomes
//            crew cash — 0.2× max bet per 0.1× — and Hype drops to 2.0×.
//            "I know a guy."
// Cooldown:  none
//
// Banked cash can't bleed (The Commander) or reset (a 7-out). The trade: this
// roll pays at 2.0× Hype instead of the higher figure.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { crewCash, runCrew } from './rail.js';
import { FENCE_ID } from './ids.js';

/** Hype the Fence leaves you with. */
const HYPE_CEILING = 2.0;
/** Cash per 1.0× of Hype cashed out, × max bet (0.2 per 0.1× — FB-043 starting value, sim). */
const CASH_PER_HYPE = 2.0;

export const fence: CrewMember = {
  id:               FENCE_ID,
  name:             'The Fence',
  abilityCategory:  'PAYOUT',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'fence',
  rarity:           'Rare',
  minFloor:         2,

  trigger(ctx: TurnContext): boolean {
    return ctx.hype > HYPE_CEILING + 1e-9;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    const excess = ctx.hype - HYPE_CEILING;
    return {
      context: {
        ...ctx,
        hype:      HYPE_CEILING,
        additives: ctx.additives + crewCash(CASH_PER_HYPE * excess, ctx),
      },
      newCooldown: 0,
    };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
