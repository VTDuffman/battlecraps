// =============================================================================
// CREW: THE HYPE MAN (FB-043 — Neighbours)
// packages/shared/src/crew/hypeMan.ts
//
// Category:  HYPE · Starter · Floor 1+
// Ability:   When the crew member to their LEFT adds cash this roll, +0.2 Hype.
//            "{left}'s paying! MAKE NOISE!"
// Cooldown:  none
//
// The mirror of The Wingman: cash → Hype. Alternate the two to chain a roll.
// =============================================================================

import type { CrewMember, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { leftFires, runCrew } from './rail.js';
import { HYPE_MAN_ID } from './ids.js';

/** Hype per left-neighbour cash fire (FB-043 starting value — sim). */
const HYPE_BOOST = 0.2;

export const hypeMan: CrewMember = {
  id:               HYPE_MAN_ID,
  name:             'The Hype Man',
  abilityCategory:  'HYPE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'hype_man',
  rarity:           'Starter',

  trigger(_ctx: TurnContext, rail: RailView): boolean {
    return leftFires(rail).some((f) => f.gains.cash > 0);
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    return {
      context:     { ...ctx, hype: Math.round((ctx.hype + HYPE_BOOST) * 10_000) / 10_000 },
      newCooldown: 0,
      causeSlot:   rail.slotIndex - 1,
    };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
