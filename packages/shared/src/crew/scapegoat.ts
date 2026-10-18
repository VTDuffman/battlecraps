// =============================================================================
// CREW: THE SCAPEGOAT (FB-043 — Rule-breakers)
// packages/shared/src/crew/scapegoat.ts
//
// Category:  TABLE · Uncommon · Floor 2+
// Ability:   Anything that picks a crew member picks them — Mme. Le Prix's
//            charm lands on them every time. While charmed or blacked out
//            they're paid hazard pay: 0.5× max bet a roll. "Baa." … "Always me."
// Cooldown:  none
//
// The pick is in shared `charmCandidates`; the pay is their `benched` hook
// (the cascade runs it for a benched seat).
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { crewCash, runCrew } from './rail.js';
import { SCAPEGOAT_ID } from './ids.js';

/** Hazard pay per benched roll, × max bet (FB-043 starting value — sim). */
const HAZARD_PAY_MULT = 0.5;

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
    const pay = crewCash(HAZARD_PAY_MULT, ctx);
    return pay > 0
      ? { context: { ...ctx, additives: ctx.additives + pay }, newCooldown: 0, signal: 'HAZARD_PAY' }
      : { context: ctx, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
