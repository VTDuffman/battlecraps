// =============================================================================
// CREW: THE INSOMNIAC (FB-043 — Rule-breakers)
// packages/shared/src/crew/insomniac.ts
//
// Category:  WILDCARD · Uncommon · Floor 2+
// Ability:   Passive. Every blank roll counts twice for anything that counts
//            rolls: the Bookkeeper, the Pressure Cooker, the Streaker… and
//            Sarge's clock. (A trap in his room. Intended.) "Still awake."
// Cooldown:  none
//
// Never fires: counters read `blankTicks()` (rail.ts) in the cascade, and the
// server's `blankTicksForSlots()` for the shooter / blank / clock counts.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';
import { INSOMNIAC_ID } from './ids.js';

export const insomniac: CrewMember = {
  id:               INSOMNIAC_ID,
  name:             'The Insomniac',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'insomniac',
  rarity:           'Uncommon',
  minFloor:         2,

  trigger(_ctx: TurnContext): boolean {
    // Passive — the counters read whether they're on the rail.
    return false;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    return { context: ctx, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
