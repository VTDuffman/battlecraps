// =============================================================================
// CREW: THE ANCHOR (FB-043 — Rail shape)
// packages/shared/src/crew/anchor.ts
//
// Category:  TABLE · Rare · Floor 2+
// Ability:   Rightmost slot only: +50% of this roll's crew cash for each other
//            crew member who fired. "Everybody pulled."
//
// (Phase 3 sim: the designed "every other slot fired → double it" almost never
// happened with crew who fire on chance — the bonus at 1×–4× changed nothing.)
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
    return rail.slotIndex === rail.capacity - 1 && cashSoFar(rail) > 0 && othersFired(rail) > 0;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    const share = RAIL_CREW_TUNING.anchor.perFire * othersFired(rail);
    const bonus = Math.round(cashSoFar(rail) * share / 100) * 100;
    return { context: { ...ctx, additives: ctx.additives + bonus }, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
