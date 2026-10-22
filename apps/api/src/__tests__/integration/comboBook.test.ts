// =============================================================================
// FB-043 Phase 7 — the Combo Book on the server: discoveries, NEW LINK, the
// Fall Guy across rolls, the pub's names for seen pairings, the book itself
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
import { buildTestApp, createTestUser, createRun, rollWithDice, getPubDraft, resetTestDb, TEST_CLERK_ID } from '../helpers/testSetup.js';
import type { Bets } from '@battlecraps/shared';
import { db } from '../../db/client.js';
import { users, runs, type StoredCrewSlot } from '../../db/schema.js';

const PASS_ONLY = (amt: number): Bets => ({ passLine: amt, odds: 0, hardways: { hard4: 0, hard6: 0, hard8: 0, hard10: 0 } });
const slot = (crewId: number): StoredCrewSlot => ({ crewId, cooldownState: 0 });

const SHARK = 8, HOLLY = 11, LOOKOUT = 16, WINGMAN = 31, HYPE_MAN = 32, SCAPEGOAT = 52;

let app: FastifyInstance;
let userId: string;

beforeAll(async () => { app = await buildTestApp(); });
afterAll(async () => { await app.close(); });
beforeEach(async () => {
  await resetTestDb();
  // A clean book per test (users survive resetTestDb).
  userId = (await createTestUser()).id;
  await db.update(users).set({ discoveredCombos: {}, seenPairings: [] }).where(eq(users.id, userId));
});

type Obj = Record<string, unknown>;
const rollOf = (body: Obj): Obj => body['roll'] as Obj;
const me = async () => (await db.select().from(users).where(eq(users.id, userId)))[0]!;

const feedbackRail = () => [slot(HOLLY), slot(WINGMAN), slot(HYPE_MAN), slot(WINGMAN), null];
const pointRun = (crew: (StoredCrewSlot | null)[], extra: Obj = {}) => createRun(userId, {
  currentMarkerIndex: 3, bankrollCents: 10_000, status: 'POINT_ACTIVE', phase: 'POINT_ACTIVE', currentPoint: 6,
  bets: PASS_ONLY(1000), crewSlots: crew as never, unlockedSlots: 4, ...extra,
});

describe('discovering a combo', () => {
  it('the Feedback Loop: first on a real run, recorded; not first after', async () => {
    const one = await rollWithDice(app, (await pointRun(feedbackRail())).id, PASS_ONLY(1000), 3, 3);
    expect(one.status, JSON.stringify(one.body)).toBe(200);
    expect(rollOf(one.body)['combos']).toEqual([{ id: 'feedback', first: true }]);
    const book = (await me()).discoveredCombos;
    expect(book['feedback']).toMatchObject({ markerIndex: 3 });

    const two = await rollWithDice(app, (await pointRun(feedbackRail())).id, PASS_ONLY(1000), 3, 3);
    expect(rollOf(two.body)['combos']).toEqual([{ id: 'feedback', first: false }]);
  });

  it('a dev run reports it but never records it', async () => {
    const dev = await pointRun(feedbackRail(), { isDevRun: true });
    const r = await rollWithDice(app, dev.id, PASS_ONLY(1000), 3, 3);
    expect(rollOf(r.body)['combos']).toEqual([{ id: 'feedback', first: true }]);
    const u = await me();
    expect(u.discoveredCombos).toEqual({});
    expect(u.seenPairings).toEqual([]);
  });

  it('an ordinary roll reports nothing', async () => {
    const r = await rollWithDice(app, (await pointRun([slot(SHARK), null, null, null, null])).id, PASS_ONLY(1000), 3, 3);
    expect(rollOf(r.body)['combos']).toBeUndefined();
  });
});

describe('NEW LINK', () => {
  it('the first fire of a pairing is flagged once, then recorded', async () => {
    const rail = [slot(HOLLY), slot(WINGMAN), null, null, null];
    const first = await rollWithDice(app, (await pointRun(rail)).id, PASS_ONLY(1000), 3, 3);
    const ev1 = rollOf(first.body)['cascadeEvents'] as Obj[];
    expect(ev1.find((e) => e['crewId'] === WINGMAN)).toMatchObject({ newLink: true });
    expect((await me()).seenPairings).toEqual(['11-31']);

    const again = await rollWithDice(app, (await pointRun(rail)).id, PASS_ONLY(1000), 3, 3);
    const ev2 = rollOf(again.body)['cascadeEvents'] as Obj[];
    expect(ev2.some((e) => e['newLink'] === true)).toBe(false);
  });

  it('a pairing repeated in one roll is new only once (the Feedback Loop\'s two Wingmen)', async () => {
    const r = await rollWithDice(app, (await pointRun(feedbackRail())).id, PASS_ONLY(1000), 3, 3);
    const flagged = (rollOf(r.body)['cascadeEvents'] as Obj[]).filter((e) => e['newLink'] === true).map((e) => e['slotIndex']);
    expect(flagged).toEqual([1, 2]);   // Holly–Wingman, Wingman–Hype Man (the Hype Man–Wingman link is the same pairing)
  });
});

describe('the Fall Guy across rolls', () => {
  it('three hazard pays in one Le Prix fight discovers it; the count is kept on the run', async () => {
    const run = await createRun(userId, {
      currentMarkerIndex: 8, bankrollCents: 100_000, bets: PASS_ONLY(6500), bossPointHits: 1,
      crewSlots: [slot(SHARK), slot(SCAPEGOAT), null, null, null],
    });
    const combosAt: unknown[] = [];
    for (let i = 0; i < 3; i++) {
      const r = await rollWithDice(app, run.id, PASS_ONLY(6500), 4, 3);   // a Natural every time: the shooter stays
      expect(r.status, JSON.stringify(r.body)).toBe(200);
      combosAt.push(rollOf(r.body)['combos']);
    }
    expect(combosAt).toEqual([undefined, undefined, [{ id: 'fallguy', first: true }]]);
    const saved = (await db.select().from(runs).where(eq(runs.id, run.id)))[0]!;
    expect(saved.comboProgress).toEqual({ fallGuy: { marker: 8, hazard: 3 } });
  });
});

describe('the pub names only seen pairings', () => {
  const pub = () => createRun(userId, {
    status: 'TRANSITION', currentMarkerIndex: 1, bankrollCents: 10_000,
    crewSlots: [slot(LOOKOUT), null, null, null, null],
  });
  type Card = { id: number; isSynergy: boolean; worksWith: number[]; knownWith: { id: number; seat: string | null }[] };

  it('unseen: works-with, but no names', async () => {
    const { body } = await getPubDraft(app, (await pub()).id);
    const wingman = (body as unknown as { draft: Card[] }).draft.find((c) => c.id === WINGMAN)!;
    expect(wingman.worksWith).toEqual([LOOKOUT]);
    expect(wingman.knownWith).toEqual([]);
  });

  it('seen: the partner, and where to seat the card', async () => {
    await db.update(users).set({ seenPairings: ['16-31'] }).where(eq(users.id, userId));
    const { body } = await getPubDraft(app, (await pub()).id);
    const wingman = (body as unknown as { draft: Card[] }).draft.find((c) => c.id === WINGMAN)!;
    expect(wingman.knownWith).toEqual([{ id: LOOKOUT, seat: 'right-of' }]);
  });
});

describe('the book', () => {
  it('undiscovered entries send only the riddle (a secret hides its name too)', async () => {
    await db.update(users).set({
      discoveredCombos: { bank: { at: '2026-10-21T00:00:00.000Z', runId: 'r', markerIndex: 13, bestCents: 4200 } },
    }).where(eq(users.id, userId));
    const res = await app.inject({ method: 'GET', url: '/api/v1/crew-roster', headers: { 'x-test-user-id': TEST_CLERK_ID } });
    const combos = (res.json() as { combos: Obj[] }).combos;
    expect(combos).toHaveLength(14);
    expect(combos.find((c) => c['id'] === 'bank')).toMatchObject({ discovered: true, name: 'The Bank', bestCents: 4200, markerIndex: 13 });
    expect(combos.find((c) => c['id'] === 'feedback')).toMatchObject({ discovered: false, name: 'The Feedback Loop', what: null, pieces: null });
    expect(combos.find((c) => c['id'] === 'twowhales')).toMatchObject({ discovered: false, secret: true, name: null, what: null });
  });
});

describe('dev account: the combo book', () => {
  const call = (payload: Obj) => app.inject({
    method: 'POST', url: '/api/v1/dev/account/combos',
    headers: { 'content-type': 'application/json', 'x-test-user-id': TEST_CLERK_ID },
    payload: JSON.stringify(payload),
  });
  const prevDev = { enabled: process.env['DEV_MODE_ENABLED'], ids: process.env['DEV_CLERK_IDS'] };
  const devOn = () => { process.env['DEV_MODE_ENABLED'] = 'true'; process.env['DEV_CLERK_IDS'] = TEST_CLERK_ID; };
  const devRestore = () => {
    if (prevDev.enabled === undefined) delete process.env['DEV_MODE_ENABLED']; else process.env['DEV_MODE_ENABLED'] = prevDev.enabled;
    if (prevDev.ids === undefined) delete process.env['DEV_CLERK_IDS']; else process.env['DEV_CLERK_IDS'] = prevDev.ids;
  };

  it('discoverAll / seeAllPairings / reset', async () => {
    devOn();
    try {
      const all = await call({ discoverAll: true, seeAllPairings: true });
      expect(all.statusCode, all.body).toBe(200);
      const u = await me();
      expect(Object.keys(u.discoveredCombos)).toHaveLength(14);
      expect(u.seenPairings).toContain('11-31');
      expect((await call({ reset: true })).statusCode).toBe(200);
      const cleared = await me();
      expect(cleared.discoveredCombos).toEqual({});
      expect(cleared.seenPairings).toEqual([]);
    } finally {
      devRestore();
    }
  });
});
