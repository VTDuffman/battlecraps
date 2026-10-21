// =============================================================================
// CREW: THE ROADIE (FB-043 — Neighbours)
// packages/shared/src/crew/roadie.ts
//
// Category:  WILDCARD · Rare · Floor 2+
// Ability:   Fires the crew member to their LEFT again — a retrigger of what
//            they just did. "One more time!"
// Cooldown:  none
//
// Rules: only when the left neighbour fired this roll; never a DICE crew member
// (a second re-roll would undo a save) and never another retrigger crew member.
// The rail caps still apply (3 runs of one ability a roll, copies 3 deep).
// =============================================================================

import type { CrewMember, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { leftFires, runCrew } from './rail.js';
import { RETRIGGER_IDS, ROADIE_ID } from './ids.js';

export const roadie: CrewMember = {
  id:               ROADIE_ID,
  name:             'The Roadie',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'roadie',
  rarity:           'Rare',
  minFloor:         2,

  trigger(_ctx: TurnContext, rail: RailView): boolean {
    const left = rail.left;
    return left !== null &&
      left.category !== 'DICE' &&
      !RETRIGGER_IDS.has(left.crewId) &&
      leftFires(rail).length > 0;
  },

  apply(ctx: TurnContext, rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    // From the neighbour's own seat: they do again exactly what they did (a
    // Middle Child re-reads their own neighbours, not the Roadie's).
    const again = rail.copy(rail.slotIndex - 1, ctx, rollDice, { force: true, ownSeat: true });
    return again === null
      ? { context: ctx, newCooldown: 0 }
      : { ...again, causeSlot: rail.slotIndex - 1 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
