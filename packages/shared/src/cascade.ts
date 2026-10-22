// =============================================================================
// BATTLECRAPS — CLOCKWISE CASCADE
// packages/shared/src/cascade.ts
//
// The sequencing engine that drives crew abilities. This is the "heart" of the
// game's unique mechanic: after dice resolve, each crew member in slots 0→4
// fires their execute() method in order, each one seeing the TurnContext as
// modified by all previous crew members.
//
// The cascade also produces an ordered list of CascadeEvents — one per crew
// member that actually changed the context. These events are emitted over
// WebSocket (server → client) to drive sequential portrait flash animations.
// =============================================================================

import type {
  CopyOptions,
  CrewMember,
  ExecuteResult,
  RailFireView,
  RailView,
  RollDiceFn,
  SlotEffect,
  TurnContext,
} from './types.js';
import type { BossRuleHooks, BossRuleState } from './bossRules/index.js';
import type { BossRuleParams } from './config.js';
import { MIMIC_ID } from './crew/mimic.js';
import {
  buildRailView,
  gainsBetween,
  memNum,
  MAX_COPY_DEPTH,
  MAX_FIRES_PER_ROLL,
  runCrew,
  scaleGains,
} from './crew/rail.js';
import { RINGLEADER_ID, SAVE_IDS, UNCOPYABLE_IDS, UNFORCED_IDS } from './crew/ids.js';
import { RAIL_CREW_TUNING } from './crew/tuning.js';

// ---------------------------------------------------------------------------
// CASCADE EVENT — Emitted over WebSocket for each crew trigger
// ---------------------------------------------------------------------------

/**
 * A record of a single crew member firing during the cascade.
 *
 * The server emits one of these per crew trigger over the WebSocket connection.
 * The client uses the sequence to animate portraits flashing left-to-right, with
 * text barks appearing above each triggered crew member.
 *
 * Only emitted when a crew member's execute() actually CHANGED something.
 * Silent passes (e.g., The Whale on a losing roll) produce no event.
 */
export interface CascadeEvent {
  /** The slot index (0–4) of the crew member that fired. */
  slotIndex: number;

  /** The crew member's ID, for client-side sprite/bark lookup. */
  crewId: number;

  /** The crew member's display name, for client-side text barks. */
  crewName: string;

  /**
   * When set, the client should use this crew ID for the bark text instead of
   * `crewId`. Used by The Mimic so its bark shows the copied crew's line.
   */
  barkCrewId?: number;
  /**
   * FB-043: when this fire was a copy (The Mimic), the slot of the crew member
   * whose ability ran. Lets the client draw the copy and the server detect combos.
   */
  copyOfSlot?: number;
  /**
   * FB-043: the slot whose fire caused this one (a crew member reacting to a
   * neighbour), from ExecuteResult.causeSlot. Omitted when nothing caused it.
   */
  causeSlot?: number;
  /** FB-043: when one fire copied several slots (the Middle Child), all of them. */
  copyOfSlots?: number[];
  /** FB-043: the Ringleader forced this fire (the crew member's own trigger didn't hold). */
  forced?: boolean;
  /** FB-043: a visible moment with no turn change (ExecuteResult.signal). */
  signal?: string;
  /** FB-043: the fire was a benched crew member's hook (the Scapegoat's hazard pay). */
  benched?: boolean;
  /**
   * FB-043 Phase 7: this fire's link is a pairing the player hasn't seen
   * before (NEW LINK). Set by the server from the player's seen pairings —
   * the cascade never sets it.
   */
  newLink?: boolean;

  /**
   * The fields of TurnContext that changed as a result of this crew firing.
   * Only the changed fields are included (sparse object).
   *
   * Examples:
   *   Lefty fires:           { dice: [4,3], diceTotal: 7, rollResult: 'NO_RESOLUTION' }
   *   Nervous Intern fires:  { hype: 1.2 }
   *   The Whale fires:       { multipliers: [1.2] }
   */
  contextDelta: Partial<TurnContext>;
}

// ---------------------------------------------------------------------------
// CASCADE RESULT — The full output of resolveCascade()
// ---------------------------------------------------------------------------

/**
 * The complete output of a cascade execution.
 *
 * The API route handler uses this to:
 *   1. Calculate the final bankroll delta via settleTurn(finalContext).
 *   2. Emit events[] over WebSocket for the client to animate.
 *   3. Persist updatedCrewSlots back to the run's crew_slots column.
 */
export interface CascadeResult {
  /** The TurnContext after all crew have fired. Pass this to settleTurn(). */
  finalContext: TurnContext;

  /**
   * Ordered list of crew trigger events for client animation.
   * Guaranteed to be in slot-index order (0→4).
   * Only contains entries for crew who changed the context.
   */
  events: CascadeEvent[];

  /**
   * A new crew slots array with updated cooldownState values.
   * The API route handler must persist this back to the run state after the roll.
   * The original crewSlots array is NOT mutated.
   */
  updatedCrewSlots: (CrewMember | null)[];

  /**
   * FB-043: rail changes the roll asked for (a crew member leaving, becoming
   * another, a permanent boost), in order. Apply after the roll with
   * `applySlotEffects` (they never change this roll). Empty for the classic crew.
   */
  slotEffects: SlotEffect[];
}

/** FB-043: options for a cascade. */
export interface CascadeOptions {
  /**
   * Slots that sit this roll out but keep their seat (the Emissary's blackout).
   * They don't fire and their cooldowns / memory don't move; their `benched`
   * hook runs instead. (Le Prix's charmed slot is benched through her hook.)
   */
  benchedSlots?: ReadonlySet<number>;
}

// ---------------------------------------------------------------------------
// INTERNAL HELPER — Context Diff
// ---------------------------------------------------------------------------

/**
 * Produces a sparse object containing only the TurnContext fields that changed
 * between two snapshots. Used to build the contextDelta in CascadeEvent.
 *
 * We intentionally check only the fields that crew members are allowed to
 * modify. If a field isn't in this list, it either shouldn't change or doesn't
 * need to be tracked for animation purposes.
 */
function computeContextDelta(before: TurnContext, after: TurnContext): Partial<TurnContext> {
  const delta: Partial<TurnContext> = {};

  // Dice: check individual values since arrays aren't === by reference
  if (before.dice[0] !== after.dice[0] || before.dice[1] !== after.dice[1]) {
    delta.dice      = after.dice;
    delta.diceTotal = after.diceTotal;
    delta.isHardway = after.isHardway;
  }

  if (before.rollResult !== after.rollResult) {
    delta.rollResult = after.rollResult;
  }

  if (before.basePassLinePayout !== after.basePassLinePayout) {
    delta.basePassLinePayout = after.basePassLinePayout;
  }

  if (before.baseOddsPayout !== after.baseOddsPayout) {
    delta.baseOddsPayout = after.baseOddsPayout;
  }

  if (before.baseHardwaysPayout !== after.baseHardwaysPayout) {
    delta.baseHardwaysPayout = after.baseHardwaysPayout;
  }

  if (before.additives !== after.additives) {
    delta.additives = after.additives;
  }

  // Multipliers: compare length first (fast path), then element-by-element.
  // We avoid after.multipliers[i] direct indexing to satisfy noUncheckedIndexedAccess.
  if (
    before.multipliers.length !== after.multipliers.length ||
    before.multipliers.some((m, i) => m !== after.multipliers.at(i))
  ) {
    delta.multipliers = after.multipliers;
  }

  if (before.hype !== after.hype) {
    delta.hype = after.hype;
  }

  // Flags: JSON compare is safe here — small fixed-shape object, called once per slot
  if (JSON.stringify(before.flags) !== JSON.stringify(after.flags)) {
    delta.flags = after.flags;
  }

  return delta;
}

// ---------------------------------------------------------------------------
// EXPORTED CORE — resolveCascade
// ---------------------------------------------------------------------------

/**
 * Executes the Clockwise Cascade — the core sequencing mechanic of Battlecraps.
 *
 * Iterates over crew slots 0 → 4 in order. For each active (non-null) crew member:
 *   1. Checks if the crew member is on cooldown. If so, manages their cooldown
 *      state and skips to the next slot (no ability fires, no event emitted).
 *   2. Fires them through runCrew(): trigger(ctx, rail) ? apply(ctx, rollDice, rail)
 *      (or execute() for a member without the split), with the rail as this
 *      slot sees it (FB-043 — neighbours, who fired so far, empty slots).
 *   3. Captures the new context and computes the delta for the WebSocket event.
 *   4. Records the updated cooldown state in the output array.
 *
 * The cascade is immutable with respect to its inputs — neither `crewSlots` nor
 * `initialCtx` are mutated. All modifications flow through return values.
 *
 * @param crewSlots    The player's current 5-slot crew array (nulls for empty slots).
 * @param initialCtx   The TurnContext produced by resolveRoll() for this roll.
 * @param rollDice     Server-side RNG, injected here and passed through to crew.
 *                     Only Dice crew (Lefty, etc.) will call this; others ignore it.
 * @param bossHooks    Optional boss rule hooks for the active boss fight.
 * @param bossParams   Required when bossHooks is provided — typed params for the hook.
 * @returns            CascadeResult with final context, events, and updated crew state.
 */
export function resolveCascade(
  crewSlots: (CrewMember | null)[],
  initialCtx: TurnContext,
  rollDice: RollDiceFn,
  bossHooks?: BossRuleHooks,
  bossParams?: BossRuleParams,
  bossState?: BossRuleState,
  options?: CascadeOptions,
): CascadeResult {
  const events: CascadeEvent[] = [];
  // FB-043: the roll's fires with what each added — what crew read of the rail.
  const fires: RailFireView[] = [];
  const slotEffects: SlotEffect[] = [];

  // Build a mutable copy of the slots array for updated cooldown states.
  const updatedCrewSlots: (CrewMember | null)[] = [...crewSlots];

  // Mimic tracking: remember the last crew member who actually fired (and their
  // slot). The Mimic (id=13) runs this crew's ability instead of its own no-op.
  // (Assigned inside record(); the cast stops TS narrowing it to null.)
  let lastFiredMember = null as CrewMember | null;
  let lastFiredSlot = -1;

  // FB-043: the rail each slot sees covers the active slots (unlockedSlots).
  const railCapacity = initialCtx.unlockedSlots;

  // ctx "flows" through the cascade — each crew member receives the version
  // modified by all previous crew members, in slot order.
  let ctx = initialCtx;

  // Boss hook: DISABLE_CREW (Mme. Le Prix) omits the charmed slot.
  // Default: fire slots 0→(unlockedSlots-1) — respects the slot unlock progression.
  const slotOrder =
    bossHooks?.modifyCascadeOrder?.(crewSlots.length, bossParams!, bossState) ??
    Array.from({ length: initialCtx.unlockedSlots }, (_, i) => i);

  // ── FB-043: benched seats — on the rail, but sitting this roll out ─────────
  // A seat the boss order skips (Le Prix's charm) or the caller benches (the
  // Emissary's blackout). They keep their seat: still neighbours, still block.
  const inOrder = new Set(slotOrder);
  const benchedList: number[] = [];
  for (let i = 0; i < railCapacity; i++) {
    if (crewSlots[i] == null) continue;
    if (!inOrder.has(i) || options?.benchedSlots?.has(i) === true) benchedList.push(i);
  }
  const benched = new Set(benchedList);
  // Visit in seat order. With nothing benched this is exactly slotOrder.
  const visit = benchedList.length === 0
    ? slotOrder
    : [...new Set([...slotOrder, ...benchedList])].sort((a, b) => a - b);

  // ── FB-043: the rules of the rail ─────────────────────────────────────────
  // Each slot's ability runs at most MAX_FIRES_PER_ROLL times a roll (its own
  // fire, copies of it, retriggers); copies nest at most MAX_COPY_DEPTH deep.
  const fireCount = new Map<number, number>();
  const bump = (slot: number): void => { fireCount.set(slot, (fireCount.get(slot) ?? 0) + 1); };
  let depth = 0;
  // Top-level copies made during the current slot's own fire (for its event).
  let copySink: number[] = [];

  // The Ringleader: on a Point Hit, every forcible crew member fires.
  const ringleaderOn = Array.from({ length: railCapacity }, (_, i) => i).some((i) => {
    const m = crewSlots[i];
    return m != null && m.id === RINGLEADER_ID && !benched.has(i) && m.cooldownState === 0;
  });

  /** Runs slot `src`'s ability from seat `seat`; null when nothing happened. */
  const runFrom = (seat: number, src: number, c: TurnContext, rd: RollDiceFn, opts: CopyOptions): ExecuteResult | null => {
    if (depth >= MAX_COPY_DEPTH) return null;
    if (src < 0 || src >= railCapacity) return null;
    const m = crewSlots[src];
    if (m == null || benched.has(src) || m.cooldownState > 0) return null;
    if (UNCOPYABLE_IDS.has(m.id)) return null;
    if ((fireCount.get(src) ?? 0) >= MAX_FIRES_PER_ROLL) return null;
    const seatRail = railFor(seat);
    if (opts.force !== true && m.trigger !== undefined && !m.trigger(c, seatRail)) return null;
    const topLevel = depth === 0;
    depth++;
    let r: ExecuteResult;
    try {
      r = m.trigger !== undefined && m.apply !== undefined
        ? m.apply(c, rd, seatRail)
        : m.execute(c, rd);
    } finally {
      depth--;
    }
    // A copy that did nothing is no fire — check before scaling (scaling always
    // builds a new context, so an empty half-copy would otherwise count).
    if (r.context === c && r.signal === undefined) return null;
    if (opts.scale !== undefined && opts.scale !== 1) {
      r = { ...r, context: scaleGains(c, r.context, opts.scale, opts.scale < 1) };
    }
    bump(src);
    if (topLevel) copySink.push(src);
    return r;
  };

  /** The rail as seat `seat` sees it right now. */
  function railFor(seat: number): RailView {
    const copy: RailView['copy'] = (src, c, rd, opts = {}) => {
      // A retrigger replays the crew member from their own seat; a copy runs
      // their ability from this one.
      const r = runFrom(opts.ownSeat === true ? src : seat, src, c, rd, opts);
      // A copy never spends the copier, and never writes anyone's memory / rail.
      return r === null
        ? null
        : { context: r.context, newCooldown: 0, ...(r.signal !== undefined ? { signal: r.signal } : {}) };
    };
    return buildRailView(crewSlots, railCapacity, seat, [...fires], benchedList, copy);
  }

  /** Records a fire: the event, the rail's view of it, the Mimic's memory of it. */
  const record = (
    i: number, member: CrewMember, prevCtx: TurnContext, result: ExecuteResult,
    tags: { copied?: readonly number[]; barkCrewId?: number; forced?: boolean; benched?: boolean },
  ): void => {
    const delta = computeContextDelta(prevCtx, result.context);
    const changed = Object.keys(delta).length > 0;
    if (!changed && result.signal === undefined) return;
    if ((changed || result.signal !== undefined) && member.id !== MIMIC_ID && tags.benched !== true) {
      // Only crew that visibly changed the context (or sent a signal — the Fixer,
      // the Arsonist's burn; FB-043) are eligible to be copied.
      // Mimic never updates lastFiredMember (prevents chaining between Mimics).
      lastFiredMember = member;
      lastFiredSlot   = i;
    }
    const copied    = tags.copied ?? [];
    const firstCopy = copied[0];
    fires.push({
      slotIndex:    i,
      crewId:       member.id,
      contextDelta: delta,
      gains:        gainsBetween(prevCtx, result.context),
      ...(result.causeSlot !== undefined ? { causeSlot: result.causeSlot } : {}),
      ...(firstCopy !== undefined ? { copyOfSlot: firstCopy } : {}),
      ...(tags.forced === true ? { forced: true } : {}),
      ...(result.signal !== undefined ? { signal: result.signal } : {}),
    });
    events.push({
      slotIndex:    i,
      crewId:       member.id,
      crewName:     member.name,
      contextDelta: delta,
      // Mimic borrows the copied crew's bark so the player hears the right line.
      ...(tags.barkCrewId !== undefined ? { barkCrewId: tags.barkCrewId } : {}),
      ...(firstCopy !== undefined ? { copyOfSlot: firstCopy } : {}),
      ...(copied.length > 1 ? { copyOfSlots: [...copied] } : {}),
      ...(result.causeSlot !== undefined ? { causeSlot: result.causeSlot } : {}),
      ...(tags.forced === true ? { forced: true } : {}),
      ...(result.signal !== undefined ? { signal: result.signal } : {}),
      ...(tags.benched === true ? { benched: true } : {}),
    });
  };

  for (const i of visit) {
    const member = crewSlots[i];

    // ── Empty slot (null) or missing index (noUncheckedIndexedAccess) ─────
    if (member == null) continue;

    // ── FB-043: benched — the seat's hook instead of the ability ─────────
    // Cooldowns and memory don't move.
    if (benched.has(i)) {
      if (member.benched !== undefined) {
        const prevCtx = ctx;
        const result  = member.benched(ctx, railFor(i));
        ctx = result.context;
        record(i, member, prevCtx, result, { benched: true });
      }
      continue;
    }

    // ── FB-043: the Ringleader on a 7-out — every save fires, even a spent one.
    // It runs as if fresh and stays spent.
    if (
      member.cooldownState > 0 && ringleaderOn && RAIL_CREW_TUNING.ringleader.forceSaves &&
      ctx.rollResult === 'SEVEN_OUT' && SAVE_IDS.has(member.id) &&
      member.trigger !== undefined && member.apply !== undefined
    ) {
      const prevCtx = ctx;
      const asFresh = { ...member, cooldownState: 0 } as CrewMember;
      const rail    = railFor(i);
      const result  = asFresh.trigger!(ctx, rail) ? asFresh.apply!(ctx, rollDice, rail) : { context: ctx, newCooldown: 0 };
      ctx = result.context;
      if (result.slotEffects !== undefined) slotEffects.push(...result.slotEffects);
      if (result.context !== prevCtx || result.signal !== undefined) bump(i);
      record(i, member, prevCtx, result, { forced: true });
      continue;   // cooldown unchanged (still spent)
    }

    // ── Crew on cooldown: manage their state, then skip ───────────────────
    if (member.cooldownState > 0) {
      if (member.cooldownType === 'per_roll') {
        updatedCrewSlots[i] = { ...member, cooldownState: member.cooldownState - 1 } as CrewMember;
      } else if (member.cooldownType === 'per_shooter') {
        // Do NOT decrement — server resets on new shooter.
        updatedCrewSlots[i] = { ...member } as CrewMember;
      }
      continue;
    }

    // ── Snapshot context BEFORE any modification for this slot ──────────
    const prevCtx = ctx;
    copySink = [];
    let result: ExecuteResult;
    let barkCrewId: number | undefined;
    let forced = false;
    const copiedMember = member.id === MIMIC_ID ? lastFiredMember : null;
    const copiedSlot   = lastFiredSlot;

    if (copiedMember !== null) {
      // ── Mimic: run the last-fired crew's ability from the Mimic's seat ──
      // Mimic's own cooldown takes the copy's (KI-085: a copied save is spent).
      const r = runFrom(i, copiedSlot, ctx, rollDice, {});
      result = r === null
        ? { context: ctx, newCooldown: 0 }
        : { context: r.context, newCooldown: r.newCooldown, ...(r.signal !== undefined ? { signal: r.signal } : {}) };
      if (r !== null) barkCrewId = copiedMember.id;
    } else {
      const rail = railFor(i);
      // ── The Ringleader forces a forcible crew member who wouldn't fire ──
      const ring = RAIL_CREW_TUNING.ringleader;
      forced =
        ringleaderOn &&
        (ctx.rollResult === 'POINT_HIT' || (ring.alsoNaturals && ctx.rollResult === 'NATURAL')) &&
        member.trigger !== undefined && member.apply !== undefined &&
        member.abilityCategory !== 'DICE' &&
        !UNFORCED_IDS.has(member.id) &&
        !member.trigger(ctx, rail);
      // An own fire is depth 0: copies it makes are top-level (copySink).
      result = forced && member.apply !== undefined
        ? member.apply(ctx, rollDice, rail)
        : runCrew(member, ctx, rollDice, rail);
      if (forced && ring.forcedScale !== 1 && result.context !== prevCtx) {
        result = { ...result, context: scaleGains(prevCtx, result.context, ring.forcedScale, false) };
      }
      // ── A permanent boost (the Martyr's neighbours) ──────────────────────
      const boost = memNum(member.memory, 'boost');
      if (boost !== 0 && result.context !== prevCtx) {
        result = { ...result, context: scaleGains(prevCtx, result.context, 1 + boost / 100, false) };
      }
    }
    ctx = result.context;

    // Record cooldown — always based on the ACTUAL slot member (not the copied
    // one); FB-043: memory and rail changes only from the crew member's own fire.
    const ownFire = copiedMember === null;
    updatedCrewSlots[i] = {
      ...member,
      cooldownState: result.newCooldown,
      ...(ownFire && result.memory !== undefined ? { memory: result.memory } : {}),
    } as CrewMember;
    if (ownFire && result.slotEffects !== undefined) slotEffects.push(...result.slotEffects);

    // The Mimic's copy was counted against the copied slot by runFrom.
    if (ownFire && (result.context !== prevCtx || result.signal !== undefined)) bump(i);
    record(i, member, prevCtx, result, {
      copied: copiedMember !== null ? (barkCrewId !== undefined ? [copiedSlot] : []) : copySink,
      ...(barkCrewId !== undefined ? { barkCrewId } : {}),
      ...(forced ? { forced: true } : {}),
    });
  }

  // ── FB-043: the tally — crew who count the roll (Collector, Streaker, …) ──
  for (let i = 0; i < railCapacity; i++) {
    const m = updatedCrewSlots[i];
    if (m == null || benched.has(i) || m.tally === undefined) continue;
    const t = m.tally(m.memory ?? {}, { fires: [...fires], rail: railFor(i), context: ctx });
    if (t.memory !== undefined) updatedCrewSlots[i] = { ...m, memory: t.memory } as CrewMember;
    if (t.slotEffects !== undefined) slotEffects.push(...t.slotEffects);
  }

  return { finalContext: ctx, events, updatedCrewSlots, slotEffects };
}
