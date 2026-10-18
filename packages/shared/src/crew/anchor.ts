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
import { RAIL_CREW_TUNING } from './tuning.js';

/** How many other seats fired this roll. */
function othersFired(rail: RailView): number {
  return new Set(rail.firedSoFar.filter((f) => f.slotIndex !== rail.slotIndex).map((f) => f.slotIndex)).size;
}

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
    if (rail.slotIndex !== rail.capacity - 1 || cashSoFar(rail) <= 0) return false;
    return RAIL_CREW_TUNING.anchor.mode === 'each' ? othersFired(rail) > 0 : everyonePulled(rail);
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    const { mode, bonus: allBonus, perFire } = RAIL_CREW_TUNING.anchor;
    const share = mode === 'each' ? perFire * othersFired(rail) : allBonus;
    const bonus = Math.round(cashSoFar(rail) * share / 100) * 100;
    return { context: { ...ctx, additives: ctx.additives + bonus }, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
