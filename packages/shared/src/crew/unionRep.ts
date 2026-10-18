// =============================================================================
// CREW: THE UNION REP (FB-043 — Rail shape)
// packages/shared/src/crew/unionRep.ts
//
// Category:  HYPE · Starter · Floor 1+
// Ability:   Every roll, +0.05 Hype for each crew member on the rail who shares
//            a type (DICE / TABLE / PAYOUT / HYPE / WILDCARD) with someone else
//            there — one pair = 2 members = +0.10. "Solidarity!"
// Cooldown:  none
//
// The design's +0.15 per member was cut to +0.05: unlike most Hype crew this
// fires on EVERY roll, so it compounds over a shooter. Final value from the sim.
// =============================================================================

import type { AbilityCategory, CrewMember, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';
import { UNION_REP_ID } from './ids.js';

/** Hype per member who shares a type (FB-043 starting value — sim). */
const HYPE_PER_MEMBER = 0.05;

/** Crew on the rail who share their type with at least one other. */
export function unionMembers(rail: RailView): number {
  const counts = new Map<AbilityCategory, number>();
  for (const s of rail.slots) if (s !== null) counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
  let members = 0;
  for (const n of counts.values()) if (n >= 2) members += n;
  return members;
}

export const unionRep: CrewMember = {
  id:               UNION_REP_ID,
  name:             'The Union Rep',
  abilityCategory:  'HYPE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'union_rep',
  rarity:           'Starter',

  trigger(_ctx: TurnContext, rail: RailView): boolean {
    return unionMembers(rail) > 0;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    const hype = Math.round((ctx.hype + HYPE_PER_MEMBER * unionMembers(rail)) * 10_000) / 10_000;
    return { context: { ...ctx, hype }, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
