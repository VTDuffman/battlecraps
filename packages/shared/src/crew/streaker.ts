// =============================================================================
// CREW: THE STREAKER (FB-043 — Scaling)
// packages/shared/src/crew/streaker.ts
//
// Category:  WILDCARD · Uncommon · Floor 2+
// Ability:   +0.1× for every roll in a row on which 3+ crew members fired;
//            applies ×(1 + streak) to wins. A quieter roll resets it.
//            "Don't stop!" … "…cold."
// Cooldown:  none
//
// Memory: `streak` — the rolls in a row so far (counted after each roll).
// =============================================================================

import type { CrewMember, CrewMemory, ExecuteResult, RollDiceFn, RollTally, TallyResult, TurnContext } from '../types.js';
import { hasWin, memNum, runCrew } from './rail.js';
import { STREAKER_ID } from './ids.js';

/** Distinct crew who must fire for a roll to count. */
const BUSY_ROLL = 3;
/** × per roll of streak (FB-043 starting value — sim). */
const PER_ROLL = 0.1;

export const streaker: CrewMember = {
  id:               STREAKER_ID,
  name:             'The Streaker',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'streaker',
  rarity:           'Uncommon',
  minFloor:         2,

  trigger(ctx: TurnContext): boolean {
    return hasWin(ctx) && memNum(this.memory, 'streak') > 0;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    const streak = memNum(this.memory, 'streak');
    return {
      context:     { ...ctx, multipliers: [...ctx.multipliers, Math.round((1 + PER_ROLL * streak) * 10_000) / 10_000] },
      newCooldown: 0,
    };
  },

  tally(memory: CrewMemory, roll: RollTally): TallyResult {
    const busy   = new Set(roll.fires.map((f) => f.slotIndex)).size >= BUSY_ROLL;
    const before = memNum(memory, 'streak');
    const streak = busy ? before + 1 : 0;
    return streak === before ? {} : { memory: { ...memory, streak } };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
