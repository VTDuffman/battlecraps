// =============================================================================
// FB-043 Phase 8 — the rail crew's unlock conditions (IDs 33–52)
// Pure tests of evaluateRailUnlocks, then a few end to end through the roll.
// =============================================================================

import { vi, describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';

vi.mock('../../lib/rng.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/rng.js')>()),
  rollDice: vi.fn((): [number, number] => [2, 3]),
}));
vi.mock('../../lib/io.js', () => ({
  getIO:   vi.fn(() => ({ to: vi.fn(() => ({ emit: vi.fn() })) })),
  initIO:  vi.fn(),
  resetIO: vi.fn(),
}));

import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import type { Bets, CascadeEvent, TurnContext } from '@battlecraps/shared';
import { evaluateRailUnlocks, type RailUnlockInput, type RailUnlockCounters } from '../../lib/railUnlocks.js';
import { buildTestApp, createTestUser, createRun, rollWithDice, resetTestDb } from '../helpers/testSetup.js';
import { db } from '../../db/client.js';
import { users, type StoredCrewSlot } from '../../db/schema.js';

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

const ctx = (over: Partial<TurnContext> = {}): TurnContext => ({
  dice: [3, 3], diceTotal: 6, isHardway: true, rollResult: 'POINT_HIT', activePoint: 6,
  bets: { passLine: 1000, odds: 0, hardways: { hard4: 0, hard6: 0, hard8: 0, hard10: 0 } },
  basePassLinePayout: 1000, baseOddsPayout: 0, baseHardwaysPayout: 0, baseStakeReturned: 0,
  additives: 0, multipliers: [], hype: 1,
  flags: { sevenOutBlocked: false, passLineProtected: false, hardwayProtected: false },
  resolvedBets: { passLine: 0, odds: 0, hardways: { hard4: 0, hard6: 0, hard8: 0, hard10: 0 } },
  mechanicLockedValue: null, previousRollTotal: null, shooterRollCount: 1, pointPhaseBlankStreak: 0,
  markerTargetCents: 30_000, crewCashBaseCents: 3_000, shooters: 5, unlockedSlots: 5,
  ...over,
} as TurnContext);
const ev = (slotIndex: number, crewId: number, extra: Partial<CascadeEvent> = {}): CascadeEvent =>
  ({ slotIndex, crewId, crewName: `#${crewId}`, contextDelta: {}, ...extra });
const seats = (...ids: (number | null)[]) => [0, 1, 2, 3, 4].map((i) => (ids[i] == null ? null : { crewId: ids[i]! }));

function input(over: {
  marker?: number; before?: Partial<RailUnlockInput['before']>; after?: Partial<RailUnlockInput['after']>;
  ctx?: Partial<TurnContext>; events?: CascadeEvent[]; counters?: RailUnlockCounters; progress?: Record<number, number>;
  discovered?: string[]; cleared?: boolean;
} = {}): RailUnlockInput {
  const crew = seats(16, 17, 18);
  return {
    before: { currentMarkerIndex: over.marker ?? 3, bankrollCents: 20_000, crewSlots: crew, unlockedSlots: 3, bossPointHits: 0, phase: 'POINT_ACTIVE', ...over.before },
    after:  { status: 'POINT_ACTIVE', bankrollCents: 20_000, crewSlots: crew, shooterRollCount: 2, ...over.after },
    cleared: over.cleared ?? false,
    finalCtx: ctx(over.ctx),
    events: over.events ?? [],
    counters: over.counters,
    progress: over.progress ?? {},
    discovered: new Set(over.discovered ?? []),
  };
}
const unlocks = (i: RailUnlockInput): number[] => evaluateRailUnlocks(i).unlocks;
const SHARK = 8, HOLLY = 11, LEFTY = 1, MIMIC = 13, LOOKOUT = 16, ACE = 17, BOOKKEEPER = 28;

describe('the rail crew\'s unlock conditions', () => {
  it('33 Roadie / 44 Cannibal / 49 Ringleader — discoveries', () => {
    expect(unlocks(input({ discovered: ['feedback'] }))).toContain(33);
    expect(unlocks(input({ discovered: ['graduate'] }))).toContain(44);
    expect(unlocks(input({ discovered: ['bank', 'burn', 'feedback', 'circus'] }))).not.toContain(49);
    const five = evaluateRailUnlocks(input({ discovered: ['bank', 'burn', 'feedback', 'circus', 'glutton'] }));
    expect(five.unlocks).toContain(49);
    expect(five.progress[49]).toBe(5);   // the roster's "5 / 5"
  });

  it('34 Understudy — the Mimic fires 25 times (cross-run)', () => {
    expect(unlocks(input({ events: [ev(1, MIMIC)], progress: { 34: 23 } }))).not.toContain(34);
    const r = evaluateRailUnlocks(input({ events: [ev(1, MIMIC)], progress: { 34: 24 } }));
    expect(r.unlocks).toContain(34);
    expect(r.progress[34]).toBe(25);
  });

  it('35 Bodyguard — clear Le Prix with nobody charmed twice; 52 Scapegoat — one crew member charmed 3×', () => {
    // Le Prix (marker 8): each come-out counts the crew under the charm (slot = bossPointHits).
    const lePrix = (slot: number, counters?: RailUnlockCounters, cleared = false, crew = seats(SHARK, HOLLY, LOOKOUT)) => evaluateRailUnlocks(input({
      marker: 8, before: { phase: 'COME_OUT', bossPointHits: slot, crewSlots: crew }, after: { crewSlots: crew }, cleared, ...(counters ? { counters } : {}),
    }));
    let c = lePrix(0).counters;
    c = lePrix(1, c).counters;
    const cleanClear = lePrix(2, c, true);
    expect(cleanClear.unlocks).toContain(35);
    // The same crew member three times: the Scapegoat — and no Bodyguard.
    let d = lePrix(0).counters;
    d = lePrix(0, d).counters;
    const thrice = lePrix(0, d, true);
    expect(thrice.unlocks).toContain(52);
    expect(thrice.unlocks).not.toContain(35);
  });

  it('36 Middle Child — both neighbours of a centre seat fire, 10 times in a run', () => {
    const flanks = [ev(0, LOOKOUT), ev(2, BOOKKEEPER)];
    expect(unlocks(input({ events: flanks, counters: { fires: 0, busyStreak: 0, centreFlanks: 8, lowThisMarker: 0 } }))).not.toContain(36);
    expect(unlocks(input({ events: flanks, counters: { fires: 0, busyStreak: 0, centreFlanks: 9, lowThisMarker: 0 } }))).toContain(36);
    // Only one side fired: not counted.
    expect(evaluateRailUnlocks(input({ events: [ev(0, LOOKOUT)] })).counters.centreFlanks).toBe(0);
  });

  it('37 Fence (4.0× Hype) / 38 Alchemist (5× max bet of crew cash) / 39 Arsonist (seven out at 3.0×) / 50 Insomniac (12 rolls)', () => {
    expect(unlocks(input({ ctx: { hype: 4.0 } }))).toContain(37);
    expect(unlocks(input({ ctx: { hype: 3.99 } }))).not.toContain(37);
    // Marker 3 ($300): max bet $30 → 5× = $150 = 15,000 cents.
    expect(unlocks(input({ ctx: { additives: 15_000 } }))).toContain(38);
    expect(unlocks(input({ ctx: { additives: 14_900 } }))).not.toContain(38);
    expect(unlocks(input({ ctx: { rollResult: 'SEVEN_OUT', hype: 3.0 } }))).toContain(39);
    expect(unlocks(input({ ctx: { rollResult: 'SEVEN_OUT', hype: 3.0, flags: { sevenOutBlocked: true, passLineProtected: false, hardwayProtected: false } } }))).not.toContain(39);
    expect(unlocks(input({ after: { shooterRollCount: 12 } }))).toContain(50);
    // One-time: already earned → no repeat.
    expect(unlocks(input({ ctx: { hype: 4.5 }, progress: { 37: 1 } }))).not.toContain(37);
  });

  it('40 Loan Shark — clear a marker after dropping below 10% of its target', () => {
    const low = evaluateRailUnlocks(input({ after: { bankrollCents: 2_900 } }));   // < $30 of $300
    expect(low.counters.lowThisMarker).toBe(1);
    expect(unlocks(input({ counters: low.counters, cleared: true, after: { status: 'TRANSITION' } }))).toContain(40);
    expect(unlocks(input({ cleared: true, after: { status: 'TRANSITION' } }))).not.toContain(40);
  });

  it('41 Collector (100 fires a run) / 43 Streaker (5 busy rolls in a row)', () => {
    const three = [ev(0, LOOKOUT), ev(1, ACE), ev(2, BOOKKEEPER)];
    expect(unlocks(input({ events: three, counters: { fires: 97, busyStreak: 0, centreFlanks: 0, lowThisMarker: 0 } }))).toContain(41);
    expect(unlocks(input({ events: three, counters: { fires: 0, busyStreak: 4, centreFlanks: 0, lowThisMarker: 0 } }))).toContain(43);
    expect(evaluateRailUnlocks(input({ events: three.slice(0, 2), counters: { fires: 0, busyStreak: 4, centreFlanks: 0, lowThisMarker: 0 } })).counters.busyStreak).toBe(0);
  });

  it('42 Apprentice — one crew member in one seat for a whole floor', () => {
    const crew = seats(LOOKOUT, ACE, null);
    const swapped = seats(HOLLY, ACE, null);   // the Lookout was replaced; the Ace stayed
    let c = evaluateRailUnlocks(input({ marker: 3, before: { crewSlots: crew }, after: { crewSlots: crew } })).counters;
    c = evaluateRailUnlocks(input({ marker: 4, before: { crewSlots: swapped }, after: { crewSlots: swapped }, counters: c })).counters;
    const end = evaluateRailUnlocks(input({ marker: 5, before: { crewSlots: swapped }, after: { crewSlots: swapped, status: 'TRANSITION' }, counters: c, cleared: true }));
    expect(end.unlocks).toContain(42);
    // Everyone changed seats: no.
    let d = evaluateRailUnlocks(input({ marker: 3, before: { crewSlots: crew }, after: { crewSlots: crew } })).counters;
    d = evaluateRailUnlocks(input({ marker: 4, before: { crewSlots: seats(ACE, LOOKOUT, null) }, counters: d })).counters;
    expect(evaluateRailUnlocks(input({ marker: 5, before: { crewSlots: seats(ACE, LOOKOUT, null) }, counters: d, cleared: true })).unlocks).not.toContain(42);
  });

  it('45 Loner — clear a boss with 2 or fewer crew; 48 Palindrome — clear on a rail that reads both ways', () => {
    expect(unlocks(input({ marker: 5, cleared: true, after: { crewSlots: seats(SHARK, null, null) } }))).toContain(45);
    expect(unlocks(input({ marker: 5, cleared: true, after: { crewSlots: seats(SHARK, HOLLY, LOOKOUT) } }))).not.toContain(45);
    expect(unlocks(input({ marker: 4, cleared: true, after: { crewSlots: seats(SHARK, null, null) } }))).not.toContain(45);   // not a boss
    // Dice · Payout · Dice (Lookout · Shark · Ace) reads both ways.
    expect(unlocks(input({ cleared: true, after: { crewSlots: seats(LOOKOUT, SHARK, ACE) } }))).toContain(48);
    expect(unlocks(input({ cleared: true, after: { crewSlots: seats(LOOKOUT, SHARK, HOLLY) } }))).not.toContain(48);
  });

  it('47 Anchor — every seat fires on one roll, 5+ crew (3× cross-run)', () => {
    const five = seats(LOOKOUT, ACE, BOOKKEEPER, SHARK, HOLLY);
    const all = [0, 1, 2, 3, 4].map((s) => ev(s, 16 + s));
    const r = evaluateRailUnlocks(input({ before: { crewSlots: five, unlockedSlots: 5 }, events: all, progress: { 47: 2 } }));
    expect(r.unlocks).toContain(47);
    expect(unlocks(input({ before: { crewSlots: five, unlockedSlots: 5 }, events: all.slice(0, 4), progress: { 47: 2 } }))).not.toContain(47);
  });

  it('51 Martyr — Lefty saves 10 shooters (cross-run)', () => {
    const save = { ctx: { rollResult: 'SEVEN_OUT' as const, flags: { sevenOutBlocked: true, passLineProtected: false, hardwayProtected: false } }, events: [ev(0, LEFTY)] };
    expect(unlocks(input({ ...save, progress: { 51: 9 } }))).toContain(51);
    expect(unlocks(input({ ...save, progress: { 51: 8 } }))).not.toContain(51);
  });
});

// ---------------------------------------------------------------------------
// End to end — the roll grants them (and dev runs never do)
// ---------------------------------------------------------------------------

describe('rail crew unlocks through the roll', () => {
  let app: FastifyInstance;
  let userId: string;
  const PASS = (amt: number): Bets => ({ passLine: amt, odds: 0, hardways: { hard4: 0, hard6: 0, hard8: 0, hard10: 0 } });
  const slot = (crewId: number): StoredCrewSlot => ({ crewId, cooldownState: 0 });
  const settle = () => new Promise((r) => setTimeout(r, 300));
  const me = async () => (await db.select().from(users).where(eq(users.id, userId)))[0]!;

  beforeAll(async () => { app = await buildTestApp(); });
  afterAll(async () => { await app.close(); });
  beforeEach(async () => {
    await resetTestDb();
    userId = (await createTestUser()).id;
    await db.update(users).set({ unlockedCrewIds: [], unlockProgress: {}, discoveredCombos: {}, seenPairings: [] }).where(eq(users.id, userId));
  });

  it('discovering the Feedback Loop on a real run unlocks the Roadie', async () => {
    const run = await createRun(userId, {
      currentMarkerIndex: 3, bankrollCents: 10_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
      bets: PASS(1000), unlockedSlots: 4, crewSlots: [slot(HOLLY), slot(31), slot(32), slot(31), null] as never,
    });
    await rollWithDice(app, run.id, PASS(1000), 3, 3);
    await settle();
    expect((await me()).unlockedCrewIds).toContain(33);
  });

  it('an unlock waits for its floor: the Fence (Floor 2+) stays queued at a Floor 1 pub', async () => {
    await db.update(users).set({ unlockedCrewIds: [37] }).where(eq(users.id, userId));
    // The pub after marker 1 (Starter-only) and after marker 2 (still before Floor 2): queued.
    const run = await createRun(userId, {
      status: 'TRANSITION', currentMarkerIndex: 2, bankrollCents: 10_000, guaranteedPubDraftIds: [37],
    } as never);
    const { getPubDraft } = await import('../helpers/testSetup.js');
    const { body } = await getPubDraft(app, run.id);
    expect((body as { draft: { id: number }[] }).draft.map((c) => c.id)).not.toContain(37);
    const { runs } = await import('../../db/schema.js');
    const saved = (await db.select().from(runs).where(eq(runs.id, run.id)))[0]!;
    expect(saved.guaranteedPubDraftIds).toEqual([37]);
  });

  it('4.0× Hype unlocks the Fence — but not on a dev run', async () => {
    const make = (isDevRun: boolean) => createRun(userId, {
      currentMarkerIndex: 3, bankrollCents: 10_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
      bets: PASS(1000), hype: 4.2, crewSlots: [slot(SHARK), null, null, null, null] as never, isDevRun,
    });
    await rollWithDice(app, (await make(true)).id, PASS(1000), 2, 3);
    await settle();
    expect((await me()).unlockedCrewIds).not.toContain(37);
    await rollWithDice(app, (await make(false)).id, PASS(1000), 2, 3);
    await settle();
    expect((await me()).unlockedCrewIds).toContain(37);
  });
});
