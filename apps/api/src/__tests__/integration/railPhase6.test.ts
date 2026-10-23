// =============================================================================
// FB-043 Phase 6 — the second wave on the server: the rail's changes on the
// roll, the Cannibal's pub feed, and the boss / Ringleader interplay end to end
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
import { buildTestApp, createTestUser, createRun, rollWithDice, getPubDraft, resetTestDb, TEST_CLERK_ID } from '../helpers/testSetup.js';
import type { Bets } from '@battlecraps/shared';
import type { StoredCrewSlot } from '../../db/schema.js';

const PASS_ONLY = (amt: number): Bets => ({ passLine: amt, odds: 0, hardways: { hard4: 0, hard6: 0, hard8: 0, hard10: 0 } });
const slot = (crewId: number, memory?: StoredCrewSlot['memory']): StoredCrewSlot =>
  memory === undefined ? { crewId, cooldownState: 0 } : { crewId, cooldownState: 0, memory };

const MECHANIC = 3, SHARK = 8, HOLLY = 11, DOORMAN = 24;
const BODYGUARD = 35, LOAN_SHARK = 40, APPRENTICE = 42, CANNIBAL = 44, RINGLEADER = 49, MARTYR = 51;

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

async function feed(runId: string, slotIndex: number) {
  const res = await app.inject({
    method: 'POST', url: `/api/v1/runs/${runId}/crew/${slotIndex}/feed`,
    headers: { 'x-test-user-id': TEST_CLERK_ID },
  });
  return { status: res.statusCode, body: res.json() as Obj };
}

// ---------------------------------------------------------------------------
// The rail's changes reach the client
// ---------------------------------------------------------------------------

describe('railChanges on the roll', () => {
  it('the Martyr: left, and both neighbours boosted', async () => {
    const run = await createRun(userId, {
      currentMarkerIndex: 3, bankrollCents: 10_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
      bets: PASS_ONLY(1000), crewSlots: [slot(SHARK), slot(MARTYR), slot(HOLLY), null, null],
    });
    const { body } = await rollWithDice(app, run.id, PASS_ONLY(1000), 3, 4);
    expect(rollOf(body)['railChanges']).toEqual([
      { slot: 1, kind: 'left', crewId: MARTYR },
      { slot: 0, kind: 'boosted', crewId: SHARK, boostPct: 25 },
      { slot: 2, kind: 'boosted', crewId: HOLLY, boostPct: 25 },
    ]);
    // The run carries the crew as saved — what the client's rail catches up to.
    expect(slotsOf(body)[1]).toBeNull();
  });

  it('the Apprentice: became the crew to their left', async () => {
    const run = await createRun(userId, {
      currentMarkerIndex: 3, bankrollCents: 10_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
      bets: PASS_ONLY(1000), crewSlots: [slot(SHARK), slot(APPRENTICE, { of: SHARK, count: 14 }), null, null, null],
    });
    const { body } = await rollWithDice(app, run.id, PASS_ONLY(1000), 3, 3);
    expect(rollOf(body)['railChanges']).toEqual([{ slot: 1, kind: 'became', crewId: APPRENTICE, toCrewId: SHARK }]);
  });

  it('the Loan Shark at the clear: collected (and left when you can\'t pay)', async () => {
    const clearing = (debt: number) => createRun(userId, {
      currentMarkerIndex: 1, bankrollCents: 9_600, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
      bets: PASS_ONLY(500), crewSlots: [slot(LOAN_SHARK, { debt }), null, null, null, null],
    });
    const paid = await rollWithDice(app, (await clearing(2000)).id, PASS_ONLY(500), 3, 3);
    expect(rollOf(paid.body)['railChanges']).toEqual([{ slot: 0, kind: 'collected', crewId: LOAN_SHARK, amountCents: 3000 }]);
    const broke = await rollWithDice(app, (await clearing(10_000_000)).id, PASS_ONLY(500), 3, 3);
    expect(rollOf(broke.body)['railChanges']).toMatchObject([{ slot: 0, kind: 'left', crewId: LOAN_SHARK }]);
  });

  it('an ordinary roll changes nothing on the rail', async () => {
    const run = await createRun(userId, {
      currentMarkerIndex: 3, bankrollCents: 10_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
      bets: PASS_ONLY(1000), crewSlots: [slot(SHARK), null, null, null, null],
    });
    const { body } = await rollWithDice(app, run.id, PASS_ONLY(1000), 3, 3);
    expect(rollOf(body)['railChanges']).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// The Cannibal's pub feed
// ---------------------------------------------------------------------------

// UAT D-1 / D-2 (2026-10-22): the Loan Shark's debt survived an ADVANCE clear
// and a hire over them — compounding at every marker.
describe('the Loan Shark collects on every way out', () => {
  it('D-1: a marker cleared by ADVANCE / auto-collect (the pre-roll clear) collects and clears the debt', async () => {
    // Marker 21 ($5M): the bankroll already meets the target before the roll.
    const run = await createRun(userId, {
      currentMarkerIndex: 21, bankrollCents: 510_000_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
      bets: PASS_ONLY(0), crewSlots: [slot(LOAN_SHARK, { debt: 75_000_000 }), slot(CANNIBAL, { eaten: [25, 32] }), null, null, null],
    });
    const { status, body } = await rollWithDice(app, run.id, PASS_ONLY(0), 3, 3);
    expect(status, JSON.stringify(body)).toBe(200);
    expect(rollOf(body)['autoClear']).toBe(true);
    expect(runOf(body)['status']).toBe('TRANSITION');
    // Debt $750k → collects $1.125M (×1.5); the debt is gone.
    expect(runOf(body)['bankrollCents']).toBe(510_000_000 - 112_500_000);
    expect(slotsOf(body)[0]).toEqual({ crewId: LOAN_SHARK, cooldownState: 0, memory: {} });
    expect(rollOf(body)['railChanges']).toEqual([{ slot: 0, kind: 'collected', crewId: LOAN_SHARK, amountCents: 112_500_000 }]);
  });

  it('D-1: no Loan Shark → the pre-roll clear is unchanged', async () => {
    const run = await createRun(userId, {
      currentMarkerIndex: 21, bankrollCents: 510_000_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
      bets: PASS_ONLY(0), crewSlots: [slot(SHARK), null, null, null, null],
    });
    const { body } = await rollWithDice(app, run.id, PASS_ONLY(0), 3, 3);
    expect(runOf(body)['bankrollCents']).toBe(510_000_000);
    expect(rollOf(body)['railChanges']).toBeUndefined();
  });

  it('D-2: hiring over a Loan Shark you owe collects first', async () => {
    const run = await createRun(userId, {
      status: 'TRANSITION', currentMarkerIndex: 4, bankrollCents: 100_000,
      crewSlots: [slot(LOAN_SHARK, { debt: 2_000 }), null, null, null, null] as never,
    });
    const draft = await getPubDraft(app, run.id);
    const pick = (draft.body as unknown as { draft: { id: number; hireCostCents: number }[] }).draft[0]!;
    const res = await app.inject({
      method: 'POST', url: `/api/v1/runs/${run.id}/recruit`,
      headers: { 'content-type': 'application/json', 'x-test-user-id': TEST_CLERK_ID },
      payload: JSON.stringify({ crewId: pick.id, slotIndex: 0 }),
    });
    expect(res.statusCode, res.body).toBe(200);
    // Debt $20 → $30 collected, then the hire.
    expect((res.json() as Obj)['bankroll']).toBe(100_000 - 3_000 - pick.hireCostCents);
  });
});

describe('feeding the Cannibal', () => {
  const atPub = (crew: (StoredCrewSlot | null)[]) => createRun(userId, {
    status: 'TRANSITION', currentMarkerIndex: 4, bankrollCents: 100_000, crewSlots: crew as never,
  });

  it('eats the crew member to their right, for good', async () => {
    const run = await atPub([slot(CANNIBAL), slot(SHARK), null, null, null]);
    await getPubDraft(app, run.id);
    const r = await feed(run.id, 0);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body).toMatchObject({ eatenCrewId: SHARK, eatenSlot: 1 });
    const slots = r.body['crewSlots'] as (StoredCrewSlot | null)[];
    expect(slots[0]).toMatchObject({ crewId: CANNIBAL, memory: { eaten: [SHARK] } });
    expect(slots[1]).toBeNull();
  });

  it('once a visit — and a round re-draws the cards, not the meal', async () => {
    const run = await atPub([slot(CANNIBAL), slot(SHARK), slot(HOLLY), null, null]);
    await getPubDraft(app, run.id);
    expect((await feed(run.id, 0)).status).toBe(200);
    // Holly is now to the right (the Shark's seat is empty, so nobody is) — move on:
    // a second meal is refused whatever's there.
    expect((await feed(run.id, 0)).status).toBe(422);
    const draft = await getPubDraft(app, run.id);
    expect((draft.body as Obj)['cannibalFed']).toBe(true);
    const round = await app.inject({ method: 'POST', url: `/api/v1/runs/${run.id}/pub-draft/round`, headers: { 'x-test-user-id': TEST_CLERK_ID } });
    expect(round.statusCode, round.body).toBe(200);
    expect((round.json() as Obj)['cannibalFed']).toBe(true);
  });

  it('only at the pub, only after it opens, only edible crew', async () => {
    const table = await createRun(userId, {
      currentMarkerIndex: 4, bankrollCents: 100_000, crewSlots: [slot(CANNIBAL), slot(SHARK), null, null, null],
    });
    expect((await feed(table.id, 0)).status).toBe(409);

    const closed = await atPub([slot(CANNIBAL), slot(SHARK), null, null, null]);
    expect((await feed(closed.id, 0)).status).toBe(409);

    const dice = await atPub([slot(CANNIBAL), slot(MECHANIC), null, null, null]);
    await getPubDraft(app, dice.id);
    expect((await feed(dice.id, 0)).status).toBe(422);

    const nobody = await atPub([slot(CANNIBAL), null, null, null, null]);
    await getPubDraft(app, nobody.id);
    expect((await feed(nobody.id, 0)).status).toBe(422);
  });

  it('the meal fires from the Cannibal\'s seat at the table', async () => {
    const run = await createRun(userId, {
      currentMarkerIndex: 3, bankrollCents: 10_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
      bets: PASS_ONLY(1000), crewSlots: [slot(CANNIBAL, { eaten: [SHARK] }), null, null, null, null],
    });
    const { body } = await rollWithDice(app, run.id, PASS_ONLY(1000), 3, 3);   // POINT_HIT — the Shark's trigger
    const events = rollOf(body)['cascadeEvents'] as Obj[];
    expect(events.map((e) => e['crewId'])).toEqual([CANNIBAL]);
  });
});

// ---------------------------------------------------------------------------
// Boss interplay and the Ringleader, end to end
// ---------------------------------------------------------------------------

describe('boss interplay — the second wave', () => {
  it('Le Prix never charms the Bodyguard\'s neighbours (the Bodyguard is fair game)', async () => {
    // Shark · Bodyguard · Holly: both neighbours guarded → the only candidate is slot 1.
    for (let i = 0; i < 4; i++) {
      await resetTestDb();
      userId = (await createTestUser()).id;
      const run = await createRun(userId, {
        currentMarkerIndex: 8, bankrollCents: 100_000, bets: PASS_ONLY(6500), bossPointHits: 0,
        crewSlots: [slot(SHARK), slot(BODYGUARD), slot(HOLLY), null, null],
      });
      const { status, body } = await rollWithDice(app, run.id, PASS_ONLY(6500), 4, 3);   // NATURAL → re-picked
      expect(status, JSON.stringify(body)).toBe(200);
      expect(runOf(body)['bossPointHits']).toBe(1);
    }
  });

  it('the Ringleader: on a Point Hit a crew member whose trigger missed fires anyway', async () => {
    // The Doorman pays on come-outs only, so on a Point Hit their own trigger misses.
    // (A Dice crew member — the Lookout — is never forced.)
    const make = (crew: (StoredCrewSlot | null)[]) => createRun(userId, {
      currentMarkerIndex: 3, bankrollCents: 10_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
      bets: PASS_ONLY(1000), crewSlots: crew as never,
    });
    const alone = await rollWithDice(app, (await make([slot(DOORMAN), null, null, null, null])).id, PASS_ONLY(1000), 4, 2);
    expect((rollOf(alone.body)['cascadeEvents'] as Obj[]).map((e) => e['crewId'])).not.toContain(DOORMAN);
    const ring = await rollWithDice(app, (await make([slot(RINGLEADER), slot(DOORMAN), null, null, null])).id, PASS_ONLY(1000), 4, 2);
    const forced = (rollOf(ring.body)['cascadeEvents'] as Obj[]).find((e) => e['crewId'] === DOORMAN);
    expect(forced).toMatchObject({ forced: true });
  });
});
