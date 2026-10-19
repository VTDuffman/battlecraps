// =============================================================================
// CREW: THE RINGLEADER (FB-043 — Rule-breakers)
// packages/shared/src/crew/ringleader.ts
//
// Category:  WILDCARD · Legendary · Floor 6+
// Ability:   On a Point Hit, every crew member fires, whatever their trigger —
//            and on a 7-out every save on the rail fires, even a spent one
//            (Lefty re-rolls again, the Floor Walker refunds, …). "EVERYBODY UP!"
//            (The 7-out half is the 2026-10-19 survival rework; the forcing of
//            spent saves lives in resolveCascade.)
// Cooldown:  none
//
// The forcing lives in resolveCascade (any seat, left or right of them): a
// forcible crew member whose own trigger doesn't hold runs their `apply` anyway
// (event `forced`). Never forced: DICE crew, saves, copiers / retriggers,
// passives and rail-shape rules (`UNFORCED_IDS`). The Ringleader's own fire is
// the call — a signal, no turn change.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';
import { RINGLEADER_ID } from './ids.js';
import { RAIL_CREW_TUNING } from './tuning.js';

export const ringleader: CrewMember = {
  id:               RINGLEADER_ID,
  name:             'The Ringleader',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'ringleader',
  rarity:           'Legendary',
  minFloor:         6,

  trigger(ctx: TurnContext): boolean {
    return ctx.rollResult === 'POINT_HIT' || (RAIL_CREW_TUNING.ringleader.alsoNaturals && ctx.rollResult === 'NATURAL');
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    return { context: ctx, newCooldown: 0, signal: 'EVERYBODY_UP' };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
