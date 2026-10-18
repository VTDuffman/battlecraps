// =============================================================================
// CREW: THE WINGMAN (FB-043 — Neighbours)
// packages/shared/src/crew/wingman.ts
//
// Category:  PAYOUT · Starter · Floor 1+
// Ability:   When the crew member to their LEFT adds Hype this roll, add
//            floor-scaled cash (0.3× max bet). "Got you, {left}!"
// Cooldown:  none
//
// The Wingman reads the rail, not the dice: put them right of a Hype crew
// member. Hype → cash; with The Hype Man to their right, cash → Hype again
// (the Feedback Loop).
// =============================================================================

import type { CrewMember, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { crewCash, leftFires, runCrew } from './rail.js';
import { WINGMAN_ID } from './ids.js';

/** Cash per left-neighbour Hype fire, × max bet (FB-043 starting value — sim). */
const CASH_MULT = 0.3;

export const wingman: CrewMember = {
  id:               WINGMAN_ID,
  name:             'The Wingman',
  abilityCategory:  'PAYOUT',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'wingman',
  rarity:           'Starter',

  trigger(_ctx: TurnContext, rail: RailView): boolean {
    return leftFires(rail).some((f) => f.gains.hype > 0);
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    return {
      context:     { ...ctx, additives: ctx.additives + crewCash(CASH_MULT, ctx) },
      newCooldown: 0,
      causeSlot:   rail.slotIndex - 1,
    };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
