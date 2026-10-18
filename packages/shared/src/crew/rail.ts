// =============================================================================
// THE RAIL (FB-043)
// packages/shared/src/crew/rail.ts
//
// Shared plumbing for the trigger / apply split and the rail crew:
//   runCrew()        — fire one crew member: trigger ? apply : unchanged (or
//                      execute for a member without the split).
//   SOLO_RAIL        — the rail a direct call sees (one slot, no neighbours).
//   buildRailView()  — the rail a slot sees during the cascade.
//   crewCash / hasWin / gainsBetween / scaleGains — helpers the rail crew share.
//   applySlotEffects — the after-roll rail changes (leave / become / boost).
// =============================================================================

import type {
  CopyOptions,
  CrewMember,
  CrewMemory,
  ExecuteResult,
  FireGains,
  RailFireView,
  RailSlotView,
  RailView,
  RollDiceFn,
  SlotEffect,
  TurnContext,
} from '../types.js';
import { INSOMNIAC_ID } from './ids.js';

/** A crew member's ability runs at most this many times in one roll. */
export const MAX_FIRES_PER_ROLL = 3;
/** Copies of copies nest at most this deep. */
export const MAX_COPY_DEPTH = 3;

const NO_COPY: RailView['copy'] = () => null;

/** A crew member alone on a one-slot rail — what direct `execute()` calls see. */
export const SOLO_RAIL: RailView = {
  slotIndex:  0,
  slots:      [],
  left:       null,
  right:      null,
  firedSoFar: [],
  emptySlots: 0,
  capacity:   1,
  benched:    [],
  copy:       NO_COPY,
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
 * (`unlockedSlots`). `firedSoFar` is the roll's fires up to this slot.
 */
export function buildRailView(
  crewSlots:  readonly (CrewMember | null)[],
  capacity:   number,
  slotIndex:  number,
  firedSoFar: readonly RailFireView[],
  benched:    readonly number[] = [],
  copy:       RailView['copy'] = NO_COPY,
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
    benched,
    copy,
  };
}

// ---------------------------------------------------------------------------
// Helpers for the rail crew
// ---------------------------------------------------------------------------

/** Floor-scaled crew cash: `mult` × max bet (FB-024/041), rounded to the dollar. */
export function crewCash(mult: number, ctx: TurnContext): number {
  return Math.round(mult * ctx.crewCashBaseCents / 100) * 100;
}

/** A roll with a winning payout (the Whale's test) — when multipliers apply. */
export function hasWin(ctx: TurnContext): boolean {
  return ctx.basePassLinePayout > 0 || ctx.baseOddsPayout > 0 || ctx.baseHardwaysPayout > 0;
}

const round4 = (n: number): number => Math.round(n * 10_000) / 10_000;

/** What a fire added between two turns. */
export function gainsBetween(before: TurnContext, after: TurnContext): FireGains {
  return {
    hype:        round4(after.hype - before.hype),
    cash:        after.additives - before.additives,
    multipliers: after.multipliers.length - before.multipliers.length,
  };
}

/**
 * Scales what `after` added on top of `before`: Hype, crew cash (to the dollar)
 * and each multiplier pushed (its part above 1×). With `gainsOnly`, everything
 * else stays as `before` (a part-copy can't half-re-roll a die).
 */
export function scaleGains(
  before:    TurnContext,
  after:     TurnContext,
  scale:     number,
  gainsOnly: boolean,
): TurnContext {
  const hype      = round4(before.hype + (after.hype - before.hype) * scale);
  const additives = before.additives + Math.round((after.additives - before.additives) * scale / 100) * 100;
  const pushed    = after.multipliers.slice(before.multipliers.length);
  const multipliers = [...before.multipliers, ...pushed.map((m) => round4(1 + (m - 1) * scale))];
  return gainsOnly
    ? { ...before, hype, additives, multipliers }
    : { ...after, hype, additives, multipliers };
}

/** A memory number (absent = 0). */
export function memNum(memory: CrewMemory | undefined, key: string): number {
  const v = memory?.[key];
  return typeof v === 'number' ? v : 0;
}

/** A memory list (absent = empty). */
export function memList(memory: CrewMemory | undefined, key: string): readonly number[] {
  const v = memory?.[key];
  return Array.isArray(v) ? v : [];
}

// ---------------------------------------------------------------------------
// After the roll: the rail changes crew asked for
// ---------------------------------------------------------------------------

/** The stored shape of a slot (as `runs.crew_slots` keeps it). */
export interface StoredSlotLike {
  crewId:        number;
  cooldownState: number;
  memory?:       CrewMemory;
}

/**
 * Applies a roll's slot effects to stored slots, in order: `becomes: null` —
 * the crew member leaves; `becomes: id` — the slot becomes that crew member
 * (fresh: no cooldown, no memory); `boostPct` — added to `memory.boost`.
 * A boost on a slot that's empty (or emptied earlier in the list) is dropped.
 */
export function applySlotEffects<T extends StoredSlotLike>(
  slots:   readonly (T | null)[],
  effects: readonly SlotEffect[],
): (StoredSlotLike | null)[] {
  const out: (StoredSlotLike | null)[] = slots.map((s) => (s === null ? null : { ...s }));
  for (const e of effects) {
    if (e.slot < 0 || e.slot >= out.length) continue;
    if (e.becomes !== undefined) {
      out[e.slot] = e.becomes === null ? null : { crewId: e.becomes, cooldownState: 0 };
    }
    const cur = out[e.slot];
    if (e.boostPct !== undefined && cur != null) {
      out[e.slot] = { ...cur, memory: { ...(cur.memory ?? {}), boost: memNum(cur.memory, 'boost') + e.boostPct } };
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Copy options (re-exported for crew files)
// ---------------------------------------------------------------------------
export type { CopyOptions };

// ---------------------------------------------------------------------------
// Reading the rail (FB-043)
// ---------------------------------------------------------------------------

/** The fires so far this roll by the crew member to this slot's left. */
export function leftFires(rail: RailView): readonly RailFireView[] {
  return rail.firedSoFar.filter((f) => f.slotIndex === rail.slotIndex - 1);
}

/** Sum of the crew cash added so far this roll (positive gains only). */
export function cashSoFar(rail: RailView): number {
  return rail.firedSoFar.reduce((sum, f) => sum + Math.max(0, f.gains.cash), 0);
}

/** A crew member with this ID sits on the active rail and isn't benched. */
export function onRail(rail: RailView, crewId: number): boolean {
  return rail.slots.some((s, i) => s !== null && s.crewId === crewId && !rail.benched.includes(i));
}

/**
 * FB-043: how many counts this roll is worth to crew that count rolls — 2 for a
 * blank with The Insomniac on the rail ("every blank counts twice"), else 1.
 */
export function blankTicks(ctx: TurnContext, rail: RailView): number {
  return ctx.rollResult === 'NO_RESOLUTION' && onRail(rail, INSOMNIAC_ID) ? 2 : 1;
}
