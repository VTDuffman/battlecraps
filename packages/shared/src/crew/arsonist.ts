// =============================================================================
// CREW: THE ARSONIST (FB-043 — Converters)
// packages/shared/src/crew/arsonist.ts
//
// Category:  HYPE · Rare · Floor 2+
// Ability:   On a 7-out, burns the Hype: the Hype the reset is about to take
//            (above 1.0×) becomes a one-shot ×(1 + lost ÷ 2) on your next win.
//            "Let it burn." … "Told you."
// Cooldown:  none
//
// Memory: `burn` — the stored multiplier in hundredths (300 = ×3.00); 0/absent
// = nothing stored. A bigger burn replaces a smaller one; a win spends it.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { hasWin, memNum, runCrew } from './rail.js';
import { ARSONIST_ID } from './ids.js';

/** Share of the lost Hype that becomes the multiplier (FB-043 starting value — sim). */
const BURN_SHARE = 0.5;

export const arsonist: CrewMember = {
  id:               ARSONIST_ID,
  name:             'The Arsonist',
  abilityCategory:  'HYPE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'arsonist',
  rarity:           'Rare',
  minFloor:         2,

  trigger(ctx: TurnContext): boolean {
    if (ctx.rollResult === 'SEVEN_OUT') return ctx.hype > 1.0;
    return memNum(this.memory, 'burn') > 0 && hasWin(ctx);
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    const stored = memNum(this.memory, 'burn');
    if (ctx.rollResult === 'SEVEN_OUT') {
      const burn = Math.round((1 + Math.max(0, ctx.hype - 1) * BURN_SHARE) * 100);
      return {
        context:     ctx,
        newCooldown: 0,
        memory:      { ...this.memory, burn: Math.max(stored, burn) },
        signal:      'BURN',
      };
    }
    if (stored <= 0) return { context: ctx, newCooldown: 0 };
    const { burn: _spent, ...rest } = this.memory ?? {};
    return {
      context:     { ...ctx, multipliers: [...ctx.multipliers, stored / 100] },
      newCooldown: 0,
      memory:      rest,
    };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
