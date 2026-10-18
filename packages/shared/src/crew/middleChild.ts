// =============================================================================
// CREW: THE MIDDLE CHILD (FB-043 — Neighbours)
// packages/shared/src/crew/middleChild.ts
//
// Category:  WILDCARD · Rare · Floor 2+
// Ability:   Only with a neighbour on BOTH sides: applies each neighbour's
//            effect at 50% whenever that neighbour's trigger holds this roll
//            (seen from the Middle Child's seat). "What about ME?"
// Cooldown:  none
//
// A half-copy carries only the numbers — Hype, crew cash, multipliers above 1×
// — never dice, results or flags (half a re-roll isn't a thing).
// =============================================================================

import type { CrewMember, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';
import { MIDDLE_CHILD_ID } from './ids.js';
import { RAIL_CREW_TUNING } from './tuning.js';

export const middleChild: CrewMember = {
  id:               MIDDLE_CHILD_ID,
  name:             'The Middle Child',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'middle_child',
  rarity:           'Rare',
  minFloor:         2,

  trigger(_ctx: TurnContext, rail: RailView): boolean {
    return rail.left !== null && rail.right !== null;
  },

  apply(ctx: TurnContext, rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    const fromLeft  = rail.copy(rail.slotIndex - 1, ctx, rollDice, { scale: RAIL_CREW_TUNING.middleChild.share })?.context ?? ctx;
    const fromRight = rail.copy(rail.slotIndex + 1, fromLeft, rollDice, { scale: RAIL_CREW_TUNING.middleChild.share })?.context ?? fromLeft;
    return { context: fromRight, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
