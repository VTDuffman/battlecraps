// =============================================================================
// CREW: THE APPRENTICE (FB-043 — Scaling)
// packages/shared/src/crew/apprentice.ts
//
// Category:  WILDCARD · Rare · Floor 2+
// Ability:   Counts the fires of the crew member to their LEFT. At 15 they
//            graduate: permanently become a copy of that crew member (same
//            slot). "Taking notes." … "I'm you now."
// Cooldown:  none
//
// Memory: `of` (the crew ID being studied) and `count`. A different crew member
// on the left starts the count again. Graduation is a slot effect applied after
// the roll (`becomes`).
// =============================================================================

import type { CrewMember, CrewMemory, ExecuteResult, RollDiceFn, RollTally, TallyResult, TurnContext } from '../types.js';
import { memNum, runCrew } from './rail.js';
import { APPRENTICE_ID } from './ids.js';

/** Fires of the left neighbour to graduate (FB-043 starting value — sim). */
export const APPRENTICE_GRADUATES_AT = 15;

export const apprentice: CrewMember = {
  id:               APPRENTICE_ID,
  name:             'The Apprentice',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'apprentice',
  rarity:           'Rare',
  minFloor:         2,

  trigger(_ctx: TurnContext): boolean {
    // Studying, not doing — the whole ability is in tally().
    return false;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    return { context: ctx, newCooldown: 0 };
  },

  tally(memory: CrewMemory, roll: RollTally): TallyResult {
    const left = roll.rail.left;
    if (left === null) return {};
    const seat  = roll.rail.slotIndex;
    const same  = memNum(memory, 'of') === left.crewId;
    const seen  = roll.fires.filter((f) => f.slotIndex === seat - 1).length;
    const count = (same ? memNum(memory, 'count') : 0) + seen;
    if (count >= APPRENTICE_GRADUATES_AT && left.crewId !== APPRENTICE_ID) {
      return { memory: {}, slotEffects: [{ slot: seat, becomes: left.crewId }] };
    }
    if (same && seen === 0) return {};
    return { memory: { ...memory, of: left.crewId, count } };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
