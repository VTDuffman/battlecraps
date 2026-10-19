// =============================================================================
// CREW: THE SCAPEGOAT (FB-043 — Rule-breakers)
// packages/shared/src/crew/scapegoat.ts
//
// Category:  TABLE · Uncommon · Floor 2+
// Ability:   Anything that picks a crew member picks them — Mme. Le Prix's
//            charm lands on them every time. While charmed or blacked out
//            they're paid hazard pay: 0.1× max bet a roll. "Baa." … "Always me."
//            (0.5× in the design: Le Prix was cleared 100% — Phase 3 sim.)
// Cooldown:  none
//
// The pick is in shared `charmCandidates`; the pay is their `benched` hook
// (the cascade runs it for a benched seat).
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { crewCash, runCrew } from './rail.js';
import { SCAPEGOAT_ID } from './ids.js';
import { RAIL_CREW_TUNING } from './tuning.js';

export const scapegoat: CrewMember = {
  id:               SCAPEGOAT_ID,
  name:             'The Scapegoat',
  abilityCategory:  'TABLE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'scapegoat',
  rarity:           'Uncommon',
  minFloor:         2,

  trigger(_ctx: TurnContext): boolean {
    // Their job is being blamed — they're paid when benched (below).
    return false;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    return { context: ctx, newCooldown: 0 };
  },

  benched(ctx: TurnContext): ExecuteResult {
    const pay = crewCash(RAIL_CREW_TUNING.scapegoat.hazardPayMult, ctx);
    return pay > 0
      ? { context: { ...ctx, additives: ctx.additives + pay }, newCooldown: 0, signal: 'HAZARD_PAY' }
      : { context: ctx, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
