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
// Memory: `eaten` — crew IDs, in the order eaten. Each meal runs from the
// Cannibal's seat at ×1.5 of its numbers (Hype, crew cash, multipliers). Only
// plain cash / Hype / multiplier crew are edible (`INEDIBLE_IDS`, no DICE crew).
// =============================================================================

import type { CrewMember, CrewMemory, ExecuteResult, RailView, RollDiceFn, TurnContext } from '../types.js';
import { memList, runCrew, scaleGains, type StoredSlotLike } from './rail.js';
import { getCrewTemplate } from './registry.js';
import { CANNIBAL_ID, INEDIBLE_IDS } from './ids.js';

/** How much stronger a meal fires (FB-043 starting value — sim). */
const MEAL_SCALE = 1.5;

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
    for (const id of memList(this.memory, 'eaten')) {
      const meal = getCrewTemplate(id);
      if (meal === undefined || meal.trigger === undefined || meal.apply === undefined) continue;
      if (!meal.trigger(c, rail)) continue;
      const r = meal.apply(c, rollDice, rail);
      if (r.context !== c) c = scaleGains(c, r.context, MEAL_SCALE, true);
    }
    return { context: c, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};

/** Whether the Cannibal can eat this crew member. */
export function isEdible(crewId: number): boolean {
  const m = getCrewTemplate(crewId);
  return m !== undefined && m.abilityCategory !== 'DICE' && !INEDIBLE_IDS.has(crewId);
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
