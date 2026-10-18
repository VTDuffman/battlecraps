// =============================================================================
// CREW: THE LONER (FB-043 — Rail shape)
// packages/shared/src/crew/loner.ts
//
// Category:  WILDCARD · Epic · Floor 4+
// Ability:   ×1.5 per empty slot on the active rail, on every winning payout.
//            Empty slots from Board Seat / Cargo Hold count too. "Better alone."
// Cooldown:  none
//
// The ceiling (one crew member + four empties = ×5.06) is a sim question
// (FB-043 §13) — a cap may land here.
// =============================================================================

import type { CrewMember, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { hasWin, runCrew } from './rail.js';
import { LONER_ID } from './ids.js';

/** × per empty slot (FB-043 starting value — sim). */
const PER_EMPTY = 1.5;

export const loner: CrewMember = {
  id:               LONER_ID,
  name:             'The Loner',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'loner',
  rarity:           'Epic',
  minFloor:         4,

  trigger(ctx: TurnContext, rail: RailView): boolean {
    return hasWin(ctx) && rail.emptySlots > 0;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    const mult = Math.round(PER_EMPTY ** rail.emptySlots * 10_000) / 10_000;
    return { context: { ...ctx, multipliers: [...ctx.multipliers, mult] }, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
