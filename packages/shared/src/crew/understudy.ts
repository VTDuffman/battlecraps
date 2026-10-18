// =============================================================================
// CREW: THE UNDERSTUDY (FB-043 — Neighbours)
// packages/shared/src/crew/understudy.ts
//
// Category:  WILDCARD · Epic · Floor 4+
// Ability:   Copies the crew member to their RIGHT: when that crew member's
//            trigger holds now (seen from the Understudy's seat), the
//            Understudy applies their effect first. "I know {right}'s lines."
// Cooldown:  none
//
// The Mimic looks back; the Understudy looks ahead. Together they can land one
// crew member's effect several times (the Mirror Hall) — capped by the rail.
// =============================================================================

import type { CrewMember, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';
import { UNDERSTUDY_ID } from './ids.js';

export const understudy: CrewMember = {
  id:               UNDERSTUDY_ID,
  name:             'The Understudy',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'understudy',
  rarity:           'Epic',
  minFloor:         4,

  trigger(_ctx: TurnContext, rail: RailView): boolean {
    return rail.right !== null;
  },

  apply(ctx: TurnContext, rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    return rail.copy(rail.slotIndex + 1, ctx, rollDice) ?? { context: ctx, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
