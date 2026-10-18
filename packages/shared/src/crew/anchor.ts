// =============================================================================
// CREW: THE ANCHOR (FB-043 — Rail shape)
// packages/shared/src/crew/anchor.ts
//
// Category:  TABLE · Rare · Floor 2+
// Ability:   Rightmost slot only: if every other slot fired this roll (no empty
//            slots), double this roll's crew cash. "Everybody pulled."
// Cooldown:  none
// =============================================================================

import type { CrewMember, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { cashSoFar, runCrew } from './rail.js';
import { ANCHOR_ID } from './ids.js';

/** Every seat before this one fired, and none is empty. */
function everyonePulled(rail: RailView): boolean {
  if (rail.slotIndex !== rail.capacity - 1 || rail.emptySlots > 0) return false;
  const fired = new Set(rail.firedSoFar.map((f) => f.slotIndex));
  for (let i = 0; i < rail.slotIndex; i++) if (!fired.has(i)) return false;
  return true;
}

export const anchor: CrewMember = {
  id:               ANCHOR_ID,
  name:             'The Anchor',
  abilityCategory:  'TABLE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'anchor',
  rarity:           'Rare',
  minFloor:         2,

  trigger(_ctx: TurnContext, rail: RailView): boolean {
    return everyonePulled(rail) && cashSoFar(rail) > 0;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    return { context: { ...ctx, additives: ctx.additives + cashSoFar(rail) }, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
