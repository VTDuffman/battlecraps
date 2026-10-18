// =============================================================================
// FB-043 Phase 2 — the rail crew on the server (roll handler wiring)
//
// The 22 crew aren't seeded or drafted yet, but a run can hold them (dev runs,
// tests): their memory persists, their slot effects apply, the Loan Shark
// collects at the clear, and the boss interplay (blackout, charm, clock) holds.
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
import { buildTestApp, createTestUser, createRun, rollWithDice, resetTestDb } from '../helpers/testSetup.js';
import type { Bets } from '@battlecraps/shared';
import type { StoredCrewSlot } from '../../db/schema.js';

const PASS_ONLY = (amt: number): Bets => ({ passLine: amt, odds: 0, hardways: { hard4: 0, hard6: 0, hard8: 0, hard10: 0 } });
const slot = (crewId: number, memory?: StoredCrewSlot['memory']): StoredCrewSlot =>
  memory === undefined ? { crewId, cooldownState: 0 } : { crewId, cooldownState: 0, memory };

const SHARK = 8, HOLLY = 11, ACE = 17;
const BODYGUARD = 35, LOAN_SHARK = 40, APPRENTICE = 42, INSOMNIAC = 50, MARTYR = 51, SCAPEGOAT = 52;

let app: FastifyInstance;
let userId: string;

beforeAll(async () => {
  app = await buildTestApp();
  userId = (await createTestUser()).id;
});
afterAll(async () => { await app.close(); });
beforeEach(async () => { await resetTestDb(); });

type Obj = Record<string, unknown>;
const runOf  = (body: Obj): Obj => body['run'] as Obj;
const rollOf = (body: Obj): Obj => body['roll'] as Obj;
const slotsOf = (body: Obj): (StoredCrewSlot | null)[] => runOf(body)['crewSlots'] as (StoredCrewSlot | null)[];

describe('crew memory', () => {
  it("the Loan Shark's debt is saved with the slot", async () => {
    // Marker 3 ($300): crew cash base = $30 → the loan is 1.5 × $30 = $45.
    const run = await createRun(userId, {
      currentMarkerIndex: 3, bankrollCents: 10_000, bets: PASS_ONLY(1000),
      crewSlots: [slot(LOAN_SHARK), null, null, null, null],
    });
    const { status, body } = await rollWithDice(app, run.id, PASS_ONLY(1000), 4, 2);   // POINT_SET
    expect(status, JSON.stringify(body)).toBe(200);
    expect(slotsOf(body)[0]).toEqual({ crewId: LOAN_SHARK, cooldownState: 0, memory: { debt: 4500 } });
  });

  it('memory comes back on the next roll (hydrated) and keeps building', async () => {
    const run = await createRun(userId, {
      currentMarkerIndex: 3, bankrollCents: 10_000, bets: PASS_ONLY(1000),
      crewSlots: [slot(LOAN_SHARK, { debt: 4500 }), null, null, null, null],
    });
    const { body } = await rollWithDice(app, run.id, PASS_ONLY(1000), 4, 2);
    expect(slotsOf(body)[0]!.memory).toEqual({ debt: 9000 });
  });
});

describe('the Loan Shark collects at the clear', () => {
  // Marker 1 ($100 target), point 6 hit with $9,600 → clears the marker.
  const clearing = (crew: StoredCrewSlot) => createRun(userId, {
    currentMarkerIndex: 1, bankrollCents: 9_600, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
    bets: PASS_ONLY(500), crewSlots: [crew, null, null, null, null],
  });

  it('takes debt + 50% from the bankroll', async () => {
    const plain = await rollWithDice(app, (await clearing(slot(LOAN_SHARK))).id, PASS_ONLY(500), 3, 3);
    const owing = await rollWithDice(app, (await clearing(slot(LOAN_SHARK, { debt: 2000 }))).id, PASS_ONLY(500), 3, 3);
    expect(runOf(plain.body)['status']).toBe('TRANSITION');
    expect(runOf(owing.body)['bankrollCents']).toBe((runOf(plain.body)['bankrollCents'] as number) - 3000);
    expect(slotsOf(owing.body)[0]).toEqual({ crewId: LOAN_SHARK, cooldownState: 0, memory: {} });
  });

  it("can't be paid → takes it all and leaves", async () => {
    const { body } = await rollWithDice(app, (await clearing(slot(LOAN_SHARK, { debt: 10_000_000 }))).id, PASS_ONLY(500), 3, 3);
    expect(runOf(body)['bankrollCents']).toBe(0);
    expect(slotsOf(body)[0]).toBeNull();
  });
});

describe('slot effects', () => {
  it('the Martyr turns a 7-out into a blank, leaves, and boosts the neighbours', async () => {
    const run = await createRun(userId, {
      currentMarkerIndex: 3, bankrollCents: 10_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
      bets: PASS_ONLY(1000), crewSlots: [slot(SHARK), slot(MARTYR), slot(HOLLY), null, null],
    });
    const { status, body } = await rollWithDice(app, run.id, PASS_ONLY(1000), 3, 4);
    expect(status, JSON.stringify(body)).toBe(200);
    const r = runOf(body);
    expect(r['status']).toBe('POINT_ACTIVE');
    expect(r['shooters']).toBe(5);
    expect((r['bets'] as Bets).passLine).toBe(1000);   // the Pass Line stays up
    expect(rollOf(body)['martyrSaved']).toBe(true);
    expect(slotsOf(body)).toEqual([
      { crewId: SHARK, cooldownState: 0, memory: { boost: 25 } },
      null,
      { crewId: HOLLY, cooldownState: 0, memory: { boost: 25 } },
      null, null,
    ]);
  });

  it('the Apprentice graduates into the crew member to their left', async () => {
    const run = await createRun(userId, {
      currentMarkerIndex: 3, bankrollCents: 10_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
      bets: PASS_ONLY(1000), crewSlots: [slot(SHARK), slot(APPRENTICE, { of: SHARK, count: 14 }), null, null, null],
    });
    const { body } = await rollWithDice(app, run.id, PASS_ONLY(1000), 3, 3);   // POINT_HIT — the Shark fires
    expect(slotsOf(body)[1]).toEqual({ crewId: SHARK, cooldownState: 0 });
  });
});

describe('boss interplay', () => {
  it("the Emissary's blackout: the Bodyguard's neighbour keeps firing", async () => {
    const run = await createRun(userId, {
      currentMarkerIndex: 23, bankrollCents: 200_000_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE',
      currentPoint: 6, bets: PASS_ONLY(25_000_000), crewSlots: [slot(ACE), slot(BODYGUARD), null, null, null],
      signalDarkRolls: 3,
    });
    const { status, body } = await rollWithDice(app, run.id, PASS_ONLY(25_000_000), 1, 2);
    expect(status, JSON.stringify(body)).toBe(200);
    const events = rollOf(body)['cascadeEvents'] as Obj[];
    expect(events.map((e) => e['crewId'])).toEqual([ACE]);
  });

  it('Le Prix always charms the Scapegoat — and the Scapegoat is paid while charmed', async () => {
    const run = await createRun(userId, {
      currentMarkerIndex: 8, bankrollCents: 100_000, bets: PASS_ONLY(6500), bossPointHits: 1,
      crewSlots: [slot(SHARK), slot(SCAPEGOAT), null, null, null],
    });
    const { status, body } = await rollWithDice(app, run.id, PASS_ONLY(6500), 4, 3);   // NATURAL → the charm is re-picked
    expect(status, JSON.stringify(body)).toBe(200);
    expect(runOf(body)['bossPointHits']).toBe(1);
    const events = rollOf(body)['cascadeEvents'] as Obj[];
    expect(events.find((e) => e['crewId'] === SCAPEGOAT)).toMatchObject({ signal: 'HAZARD_PAY', benched: true });
  });

  it("the Insomniac counts a blank twice on Sarge's clock — a trap", async () => {
    // Sarge (marker 5): 4 rolls used; a blank would be the 5th. With the Insomniac it's the 5th and 6th → TIME'S UP.
    const base = {
      currentMarkerIndex: 5, bankrollCents: 50_000, status: 'POINT_ACTIVE' as const, phase: 'POINT_ACTIVE' as const,
      currentPoint: 6, bets: PASS_ONLY(1000), bossPointHits: 4,
    };
    const alone = await rollWithDice(app, (await createRun(userId, { ...base, crewSlots: [null, null, null, null, null] })).id, PASS_ONLY(1000), 2, 3);
    expect(rollOf(alone.body)['clockExpired']).toBeUndefined();
    expect(runOf(alone.body)['bossPointHits']).toBe(5);
    const awake = await rollWithDice(app, (await createRun(userId, { ...base, crewSlots: [slot(INSOMNIAC), null, null, null, null] })).id, PASS_ONLY(1000), 2, 3);
    expect(rollOf(awake.body)['clockExpired']).toBe(true);
  });

  it('the Insomniac doubles the shooter and blank counters on an ordinary table', async () => {
    const run = await createRun(userId, {
      currentMarkerIndex: 3, bankrollCents: 10_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
      bets: PASS_ONLY(1000), shooterRollCount: 2, pointPhaseBlankStreak: 1,
      crewSlots: [slot(INSOMNIAC), null, null, null, null],
    });
    const { body } = await rollWithDice(app, run.id, PASS_ONLY(1000), 2, 3);
    expect(runOf(body)['shooterRollCount']).toBe(4);
    expect(runOf(body)['pointPhaseBlankStreak']).toBe(3);
  });
});
