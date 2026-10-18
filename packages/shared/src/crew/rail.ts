// =============================================================================
// THE RAIL (FB-043)
// packages/shared/src/crew/rail.ts
//
// Shared plumbing for the trigger / apply split:
//   runCrew()   — fire one crew member: trigger ? apply : unchanged (or execute
//                 for a member without the split).
//   SOLO_RAIL   — the rail a direct call sees (one slot, no neighbours).
//   buildRailView() — the rail a slot sees during the cascade.
// =============================================================================

import type {
  CrewMember,
  ExecuteResult,
  RailFireView,
  RailSlotView,
  RailView,
  RollDiceFn,
  TurnContext,
} from '../types.js';

/** A crew member alone on a one-slot rail — what direct `execute()` calls see. */
export const SOLO_RAIL: RailView = {
  slotIndex:  0,
  slots:      [],
  left:       null,
  right:      null,
  firedSoFar: [],
  emptySlots: 0,
  capacity:   1,
};

/**
 * Fires one crew member on this turn. Split crew: `trigger` decides, `apply`
 * acts; otherwise their `execute` runs (rail-blind). `this` stays the member.
 */
export function runCrew(
  member:   CrewMember,
  ctx:      TurnContext,
  rollDice: RollDiceFn,
  rail:     RailView = SOLO_RAIL,
): ExecuteResult {
  if (member.trigger !== undefined && member.apply !== undefined) {
    return member.trigger(ctx, rail)
      ? member.apply(ctx, rollDice, rail)
      : { context: ctx, newCooldown: 0 };
  }
  return member.execute(ctx, rollDice);
}

/** The rail view of one slot. */
function slotView(member: CrewMember | null | undefined): RailSlotView | null {
  return member == null ? null : { crewId: member.id, category: member.abilityCategory };
}

/**
 * The rail as slot `slotIndex` sees it, over the first `capacity` slots
 * (`unlockedSlots`). `firedSoFar` is the cascade's events up to this slot.
 */
export function buildRailView(
  crewSlots:  readonly (CrewMember | null)[],
  capacity:   number,
  slotIndex:  number,
  firedSoFar: readonly RailFireView[],
): RailView {
  const slots = Array.from({ length: capacity }, (_, i) => slotView(crewSlots[i]));
  return {
    slotIndex,
    slots,
    left:       slotIndex > 0 ? slots[slotIndex - 1] ?? null : null,
    right:      slotIndex + 1 < capacity ? slots[slotIndex + 1] ?? null : null,
    firedSoFar,
    emptySlots: slots.filter((s) => s === null).length,
    capacity,
  };
}
