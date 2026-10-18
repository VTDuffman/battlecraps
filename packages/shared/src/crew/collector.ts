// =============================================================================
// CREW: THE COLLECTOR (FB-043 — Scaling)
// packages/shared/src/crew/collector.ts
//
// Category:  WILDCARD · Epic · Floor 4+
// Ability:   Every time ANOTHER crew member fires, permanently +0.01×. Applies
//            ×(1 + stored) to every winning payout. Never resets while they're
//            on the rail. "Mine now."
// Cooldown:  none
//
// Memory: `hundredths` — the stored bonus (37 = ×1.37). Counted after the roll
// (`tally`), so a roll's fires count from the next roll.
// =============================================================================

import type { CrewMember, CrewMemory, ExecuteResult, RollDiceFn, RollTally, TallyResult, TurnContext } from '../types.js';
import { hasWin, memNum, runCrew } from './rail.js';
import { COLLECTOR_ID } from './ids.js';
import { RAIL_CREW_TUNING } from './tuning.js';

export const collector: CrewMember = {
  id:               COLLECTOR_ID,
  name:             'The Collector',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'collector',
  rarity:           'Epic',
  minFloor:         4,

  trigger(ctx: TurnContext): boolean {
    return hasWin(ctx) && memNum(this.memory, 'hundredths') > 0;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    const stored = memNum(this.memory, 'hundredths');
    return {
      context:     { ...ctx, multipliers: [...ctx.multipliers, 1 + stored / 100] },
      newCooldown: 0,
    };
  },

  tally(memory: CrewMemory, roll: RollTally): TallyResult {
    const others = roll.fires.filter((f) => f.slotIndex !== roll.rail.slotIndex).length;
    if (others === 0) return {};
    const { perFireHundredths, capHundredths } = RAIL_CREW_TUNING.collector;
    const next = memNum(memory, 'hundredths') + others * perFireHundredths;
    return { memory: { ...memory, hundredths: capHundredths === null ? next : Math.min(capHundredths, next) } };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
