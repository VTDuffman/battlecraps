// =============================================================================
// FB-043 PHASE 8 — UNLOCK CONDITIONS FOR THE RAIL CREW (IDs 33–52)
// apps/api/src/lib/railUnlocks.ts
//
// Pure: given one roll (the run before and after it, the cascade, the player's
// progress and Combo Book), returns the new per-run counters, cross-run
// progress and the crew it unlocks. evaluateUnlocks() persists the result.
//
// The rules (design §10): achievable before you have the crew; each unlock is
// a taste of the crew member's idea; late pieces unlock late (discoveries).
//
//   33 Roadie       Discover the Feedback Loop                      combo
//   34 Understudy   The Mimic fires 25 times                         cross-run
//   35 Bodyguard    Clear Le Prix, no crew member charmed twice      run event
//   36 Middle Child Both neighbours of a centre seat fire, 10× a run per-run
//   37 Fence        Reach 4.0× Hype                                  one-time
//   38 Alchemist    5× max bet of crew cash on one roll              one-time
//   39 Arsonist     Seven out at 3.0× Hype or more                   one-time
//   40 Loan Shark   Clear a marker after dropping below 10% of it    run event
//   41 Collector    100 crew fires in one run                        per-run
//   42 Apprentice   One crew member in one seat for a whole floor    run event
//   43 Streaker     5 rolls in a row with 3+ crew firing             per-run
//   44 Cannibal     Discover the Graduate                            combo
//   45 Loner        Clear a boss with 2 or fewer crew                run event
//   47 Anchor       Every seat fires on one roll (5+ crew), 3×       cross-run
//   48 Palindrome   Clear a marker on a rail that reads both ways    run event
//   49 Ringleader   Discover 5 combos                                combo
//   50 Insomniac    One shooter survives 12 rolls                    one-time
//   51 Martyr       Lefty saves 10 shooters                          cross-run
//   52 Scapegoat    One crew member charmed 3× in one Le Prix fight  run event
// (31 Wingman, 32 Hype Man and 46 Union Rep are Starters.)
// =============================================================================

import {
  GAUNTLET, MARKER_TARGETS, getMaxBet, isBossMarker, getCrewTemplate,
  LEFTY_ID, MIMIC_CREW_ID,
  type CascadeEvent, type TurnContext,
} from '@battlecraps/shared';

/** Per-run state for the rail crew's conditions (stored in perRunUnlockCounters.rail). */
export interface RailUnlockCounters {
  /** 41: crew fires this run. */
  fires:        number;
  /** 43: rolls in a row with 3+ different crew firing. */
  busyStreak:   number;
  /** 36: rolls where both neighbours of a centre seat fired. */
  centreFlanks: number;
  /** 40: the bankroll dropped below 10% of this marker's target (reset each marker). */
  lowThisMarker: number;
  /** 42: who sat where when this floor's first roll was made, and which seats haven't changed. */
  floorKeep?:   { floor: number; fromStart: boolean; crew: (number | null)[]; mask: number };
  /** 35 / 52: in a Le Prix fight, how often she charmed each crew member (by crew ID). */
  charm?:       { marker: number; counts: Record<string, number> };
}

export const EMPTY_RAIL_COUNTERS: RailUnlockCounters = { fires: 0, busyStreak: 0, centreFlanks: 0, lowThisMarker: 0 };

/** Cross-run thresholds shown as progress in the roster (crew ID → count). */
export const RAIL_UNLOCK_THRESHOLDS: Readonly<Record<number, number>> = {
  34: 25,   // the Mimic's fires
  47: 3,    // every seat fired
  49: 5,    // combos discovered
  51: 10,   // Lefty's saves
};

type Slots = readonly ({ crewId: number } | null)[];

export interface RailUnlockInput {
  /** The run as it was before the roll. */
  before: {
    currentMarkerIndex: number;
    bankrollCents:      number;
    crewSlots:          Slots;
    unlockedSlots:      number;
    bossPointHits:      number;
    phase:              string;
  };
  /** The run as persisted after the roll. */
  after: {
    status:             string;
    bankrollCents:      number;
    crewSlots:          Slots;
    shooterRollCount:   number;
  };
  finalCtx:       TurnContext;
  events:         readonly CascadeEvent[];
  counters:       RailUnlockCounters | undefined;
  /** This roll cleared the marker (the run moved past it — the final win included). */
  cleared:        boolean;
  /** The player's cross-run progress (crew ID → count / flag). */
  progress:       Readonly<Record<number, number>>;
  /** Combo ids the player has discovered, this roll's included. */
  discovered:     ReadonlySet<string>;
}

export interface RailUnlockResult {
  counters: RailUnlockCounters;
  progress: Record<number, number>;
  unlocks:  number[];
}

const isLePrixFight = (markerIndex: number): boolean =>
  isBossMarker(markerIndex) && GAUNTLET[markerIndex]?.boss?.rule === 'DISABLE_CREW';

const seatedIn = (slots: Slots, capacity: number): number[] => {
  const out: number[] = [];
  for (let i = 0; i < capacity; i++) if (slots[i] != null) out.push(i);
  return out;
};

/** The centre seat(s): one on an odd rail, the two inner ones on an even rail. */
function centreSeats(capacity: number): number[] {
  if (capacity < 3) return [];
  return capacity % 2 === 1 ? [(capacity - 1) / 2] : [capacity / 2 - 1, capacity / 2];
}

/** The rail's types read the same both ways (an empty seat counts as its own type). */
function palindromicRail(slots: Slots, capacity: number): boolean {
  if (capacity < 3) return false;
  const types: string[] = [];
  for (let i = 0; i < capacity; i++) {
    const s = slots[i];
    types.push(s == null ? 'EMPTY' : (getCrewTemplate(s.crewId)?.abilityCategory ?? 'UNKNOWN'));
  }
  return types.every((t, i) => t === types[types.length - 1 - i]);
}

export function evaluateRailUnlocks(r: RailUnlockInput): RailUnlockResult {
  const c: RailUnlockCounters = { ...EMPTY_RAIL_COUNTERS, ...(r.counters ?? {}) };
  const progress: Record<number, number> = {};
  const unlocks: number[] = [];
  const unlock = (id: number): void => { if (!unlocks.includes(id)) unlocks.push(id); };
  const flag = (id: number): void => { if (r.progress[id] !== 1) { progress[id] = 1; unlock(id); } };
  const count = (id: number, by: number, threshold: number): void => {
    if (by <= 0) return;
    const n = (r.progress[id] ?? 0) + by;
    progress[id] = n;
    if (n >= threshold) unlock(id);
  };

  const { finalCtx, events, before, after } = r;
  const marker   = before.currentMarkerIndex;
  const cleared  = r.cleared;
  const capacity = before.unlockedSlots;
  const firingSeats = new Set(events.filter((e) => e.benched !== true).map((e) => e.slotIndex));

  // ── Combos (33, 44, 49) ────────────────────────────────────────────────────
  if (r.discovered.has('feedback')) unlock(33);
  if (r.discovered.has('graduate')) unlock(44);
  if (r.discovered.size !== (r.progress[49] ?? 0)) progress[49] = r.discovered.size;
  if (r.discovered.size >= (RAIL_UNLOCK_THRESHOLDS[49] ?? 5)) unlock(49);

  // ── Cross-run counts (34, 47, 51) ──────────────────────────────────────────
  count(34, events.filter((e) => e.crewId === MIMIC_CREW_ID).length, RAIL_UNLOCK_THRESHOLDS[34] ?? 25);
  const seated = seatedIn(before.crewSlots, capacity);
  if (seated.length >= 5 && seated.every((s) => firingSeats.has(s))) count(47, 1, RAIL_UNLOCK_THRESHOLDS[47] ?? 3);
  if (finalCtx.flags.sevenOutBlocked && events.some((e) => e.crewId === LEFTY_ID)) count(51, 1, RAIL_UNLOCK_THRESHOLDS[51] ?? 10);

  // ── One-time moments (37, 38, 39, 50) ──────────────────────────────────────
  if (finalCtx.hype >= 4.0 - 1e-9) flag(37);
  if (finalCtx.additives >= 5 * getMaxBet(marker)) flag(38);
  if (finalCtx.rollResult === 'SEVEN_OUT' && !finalCtx.flags.sevenOutBlocked && finalCtx.hype >= 3.0 - 1e-9) flag(39);
  if (after.shooterRollCount >= 12) flag(50);

  // ── Per-run counters (36, 41, 43) ──────────────────────────────────────────
  c.fires += events.length;
  if (c.fires >= 100) unlock(41);
  c.busyStreak = firingSeats.size >= 3 ? c.busyStreak + 1 : 0;
  if (c.busyStreak >= 5) unlock(43);
  if (centreSeats(capacity).some((s) => firingSeats.has(s - 1) && firingSeats.has(s + 1))) c.centreFlanks += 1;
  if (c.centreFlanks >= 10) unlock(36);

  // ── Le Prix's charm (35, 52) — one count per come-out she charms someone ──
  if (isLePrixFight(marker)) {
    if (c.charm === undefined || c.charm.marker !== marker) c.charm = { marker, counts: {} };
    if (before.phase === 'COME_OUT') {
      const charmed = before.crewSlots[before.bossPointHits];
      if (charmed != null) {
        const key = String(charmed.crewId);
        c.charm = { ...c.charm, counts: { ...c.charm.counts, [key]: (c.charm.counts[key] ?? 0) + 1 } };
      }
    }
    const most = Math.max(0, ...Object.values(c.charm.counts));
    if (most >= 3) unlock(52);
    if (cleared && most <= 1) unlock(35);
  }

  // ── The floor's seats (42) ─────────────────────────────────────────────────
  const floor = Math.floor(marker / 3);
  const ids = Array.from({ length: capacity }, (_, i) => before.crewSlots[i]?.crewId ?? null);
  if (c.floorKeep === undefined || c.floorKeep.floor !== floor) {
    const mask = ids.reduce<number>((m, id, i) => (id !== null ? m | (1 << i) : m), 0);
    c.floorKeep = { floor, fromStart: marker % 3 === 0, crew: ids, mask };
  } else {
    const keep = c.floorKeep;
    const mask = ids.reduce<number>((m, id, i) => (id !== null && keep.crew[i] === id ? m | (1 << i) : m), 0) & keep.mask;
    c.floorKeep = { ...keep, mask };
  }

  // ── Clearing a marker (40, 45, 48, 42) ─────────────────────────────────────
  const target = MARKER_TARGETS[marker] ?? Infinity;
  if (!cleared && after.bankrollCents < 0.1 * target) c.lowThisMarker = 1;
  if (cleared) {
    if (c.lowThisMarker === 1) unlock(40);
    c.lowThisMarker = 0;
    const left = seatedIn(after.crewSlots, capacity);
    if (isBossMarker(marker) && left.length <= 2) unlock(45);
    if (left.length >= 2 && palindromicRail(after.crewSlots, capacity)) unlock(48);
    if (marker % 3 === 2 && c.floorKeep.fromStart && c.floorKeep.floor === floor && c.floorKeep.mask !== 0) unlock(42);
  }

  return { counters: c, progress, unlocks };
}
