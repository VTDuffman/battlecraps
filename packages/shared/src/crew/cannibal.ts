// =============================================================================
// CREW: THE CANNIBAL (FB-043 — Scaling)
// packages/shared/src/crew/cannibal.ts
//
// Category:  WILDCARD · Legendary · Floor 6+
// Ability:   At a pub you may feed them the crew member to their RIGHT: that
//            crew member is gone, and the Cannibal permanently carries their
//            trigger and effect at ×1.5. They can eat again at later pubs and
//            keep everything they've eaten. "Mm." … "Delicious."
// Cooldown:  none
//
// Memory: `eaten` — crew IDs, in the order eaten; `saveSpent` — an eaten save
// already fired for this shooter. (2026-10-19 rework: saves are edible — Lefty,
// Floor Walker, Lucky Charm, Martyr — and fire at full strength, once per
// shooter, without the meal's rail changes.) Each meal runs from the
// Cannibal's seat at ×1.5 of its numbers (Hype, crew cash, multipliers). Only
// plain cash / Hype / multiplier crew are edible (`INEDIBLE_IDS`, no DICE crew).
// =============================================================================

import type { CrewMember, CrewMemory, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { memList, memNum, runCrew, scaleGains, type StoredSlotLike } from './rail.js';
import { getCrewTemplate } from './registry.js';
import { CANNIBAL_ID, INEDIBLE_IDS, SAVE_IDS } from './ids.js';
import { RAIL_CREW_TUNING } from './tuning.js';

export const cannibal: CrewMember = {
  id:               CANNIBAL_ID,
  name:             'The Cannibal',
  abilityCategory:  'WILDCARD',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'cannibal',
  rarity:           'Legendary',
  minFloor:         6,

  trigger(_ctx: TurnContext): boolean {
    return memList(this.memory, 'eaten').length > 0;
  },

  apply(ctx: TurnContext, rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    let c = ctx;
    // An eaten save fires once per shooter (a new shooter's first roll frees it).
    let saveSpent = ctx.shooterRollCount === 0 ? 0 : memNum(this.memory, 'saveSpent');
    for (const id of memList(this.memory, 'eaten')) {
      const meal = getCrewTemplate(id);
      if (meal === undefined || meal.trigger === undefined || meal.apply === undefined) continue;
      if (!meal.trigger(c, rail)) continue;
      if (SAVE_IDS.has(id)) {
        if (saveSpent > 0) continue;
        // A save at full strength — the re-roll, the refund, the Martyr's blank —
        // but never the meal's own rail changes (the Cannibal doesn't leave).
        const r = meal.apply(c, rollDice, rail);
        if (r.context !== c) { c = r.context; saveSpent = 1; }
        continue;
      }
      const r = meal.apply(c, rollDice, rail);
      if (r.context !== c) c = scaleGains(c, r.context, RAIL_CREW_TUNING.cannibal.mealScale, true);
    }
    return saveSpent !== memNum(this.memory, 'saveSpent')
      ? { context: c, newCooldown: 0, memory: { ...(this.memory ?? {}), saveSpent } }
      : { context: c, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};

/** Whether the Cannibal can eat this crew member. */
export function isEdible(crewId: number): boolean {
  const m = getCrewTemplate(crewId);
  if (m === undefined) return false;
  // 2026-10-19 rework: the Cannibal may eat a save (Lefty, Floor Walker, Lucky Charm, Martyr).
  if (RAIL_CREW_TUNING.cannibal.eatsSaves && SAVE_IDS.has(crewId)) return true;
  return m.abilityCategory !== 'DICE' && !INEDIBLE_IDS.has(crewId);
}

/**
 * Feeds the Cannibal in `cannibalSlot` the crew member to their right (a pub
 * action). Returns the new slots, or the reason it can't happen.
 */
export function feedCannibal<T extends StoredSlotLike>(
  slots:         readonly (T | null)[],
  cannibalSlot:  number,
  unlockedSlots: number,
): { ok: true; slots: (StoredSlotLike | null)[]; eatenCrewId: number } | { ok: false; reason: string } {
  const me = slots[cannibalSlot];
  if (me == null || me.crewId !== CANNIBAL_ID) return { ok: false, reason: 'No Cannibal in that slot.' };
  const right = cannibalSlot + 1 < unlockedSlots ? slots[cannibalSlot + 1] ?? null : null;
  if (right === null) return { ok: false, reason: 'Nobody to the Cannibal\'s right.' };
  if (!isEdible(right.crewId)) return { ok: false, reason: 'The Cannibal won\'t eat that one.' };
  const out: (StoredSlotLike | null)[] = slots.map((s) => (s === null ? null : { ...s }));
  const memory: CrewMemory = { ...(me.memory ?? {}), eaten: [...memList(me.memory, 'eaten'), right.crewId] };
  out[cannibalSlot]     = { ...me, memory };
  out[cannibalSlot + 1] = null;
  return { ok: true, slots: out, eatenCrewId: right.crewId };
}
