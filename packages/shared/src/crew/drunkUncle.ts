// =============================================================================
// CREW: THE DRUNK UNCLE
// packages/shared/src/crew/drunkUncle.ts
//
// Category:    HYPE
// Ability:     33% chance each roll to fire. When he fires, it's either
//              +0.75 Hype (good uncle) or −0.25 Hype (bad uncle). No cooldown.
//
// Activation uses d1 of a bonus dice roll:
//   d1 = 1 or 2  → fires (≈33%)
//   d1 = 3–6     → nothing happens
//
// Direction uses d2 of the same roll:
//   d2 odd  (1, 3, 5) → +0.75 Hype
//   d2 even (2, 4, 6) → −0.25 Hype
//
// SERVER IMPLEMENTATION NOTE:
//   The Drunk Uncle causes the server to call its RNG one extra time per
//   roll (beyond the main game dice). This extra call must be logged in
//   the RNG audit trail alongside the main dice for full reproducibility.
//
// On a SEVEN_OUT, any hype boost is wiped by the server's post-roll hype
// reset (GameState.hype → 1.0) — but that's very on-brand.
//
// INTENTIONAL: Uncle does NOT enforce a Hype floor of 1.0. A −0.25 fire
// from low Hype can push below 1.0×, meaning the next win pays out LESS
// than base value. This is a deliberate design choice — the double-edged
// sword is the point. Do NOT add Math.max(1.0, newHype) here.
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { runCrew } from './rail.js';

export const drunkUncle: CrewMember = {
  id:               12,
  name:             'The Drunk Uncle',
  abilityCategory:  'HYPE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'drunk_uncle',
  rarity:           'Rare',

  trigger(_ctx: TurnContext): boolean {
    // He considers every roll; his 33% is rolled when he acts (apply), so a
    // copy or a forced fire rolls his luck again rather than skipping it.
    return true;
  },

  apply(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    // Roll the bonus dice (server-side RNG, separate from main game dice).
    const [d1, d2] = rollDice();

    // 33% activation: d1 of 1 or 2 fires, 3–6 does nothing.
    if (d1 > 2) {
      return { context: ctx, newCooldown: 0 };
    }

    // Direction: d2 odd → +0.75 Hype, d2 even → −0.25 Hype.
    const delta = (d2 % 2 === 1) ? 0.75 : -0.25;  // FB-041: upside ×1.5 (was +0.5); downside unchanged

    // Round to 4 decimal places (consistent with other HYPE crew).
    const newHype = Math.round((ctx.hype + delta) * 10_000) / 10_000;

    return {
      context: { ...ctx, hype: newHype },
      newCooldown: 0,
    };
  },
  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },

};
