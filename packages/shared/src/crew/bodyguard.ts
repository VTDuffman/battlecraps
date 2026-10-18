// =============================================================================
// CREW: THE BODYGUARD (FB-043 — Neighbours)
// packages/shared/src/crew/bodyguard.ts
//
// Category:  TABLE · Uncommon · Floor 2+
// Ability:   Passive. Their neighbours can't be charmed (Mme. Le Prix picks
//            someone else) and keep firing through The Emissary's blackout
//            (still a roll late). "Not on my watch."
// Cooldown:  none
//
// Never fires: the engine reads where they sit (`guardedSlots` in shared
// config, used by the charm pick and the blackout).
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';
import { BODYGUARD_ID } from './ids.js';

export const bodyguard: CrewMember = {
  id:               BODYGUARD_ID,
  name:             'The Bodyguard',
  abilityCategory:  'TABLE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'bodyguard',
  rarity:           'Uncommon',
  minFloor:         2,

  trigger(_ctx: TurnContext): boolean {
    // Passive — the guard is read from the rail by the boss rules.
    return false;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    return { context: ctx, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
