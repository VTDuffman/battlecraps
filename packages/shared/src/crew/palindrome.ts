// =============================================================================
// CREW: THE PALINDROME (FB-043 — Rail shape)
// packages/shared/src/crew/palindrome.ts
//
// Category:  WILDCARD · Epic · Floor 4+
// Ability:   If the rail's types read the same both ways — an empty slot counts
//            as its own type — ×2 on wins. (HYPE · PAYOUT · Palindrome · PAYOUT ·
//            HYPE, or empty · DICE · Palindrome · DICE · empty.) "Same both ways."
// Cooldown:  none
// =============================================================================

import type { CrewMember, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { hasWin, runCrew } from './rail.js';
import { PALINDROME_ID } from './ids.js';
import { RAIL_CREW_TUNING } from './tuning.js';

/** The rail's types read the same forwards and backwards (3+ slots). */
export function isPalindromeRail(rail: RailView): boolean {
  if (rail.capacity < 3) return false;
  const types = rail.slots.map((s) => s?.category ?? 'EMPTY');
  return types.every((t, i) => t === types[types.length - 1 - i]);
}

export const palindrome: CrewMember = {
  id:               PALINDROME_ID,
  name:             'The Palindrome',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'palindrome',
  rarity:           'Epic',
  minFloor:         4,

  trigger(ctx: TurnContext, rail: RailView): boolean {
    return hasWin(ctx) && isPalindromeRail(rail);
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    return { context: { ...ctx, multipliers: [...ctx.multipliers, RAIL_CREW_TUNING.palindrome.mult] }, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
