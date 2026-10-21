// =============================================================================
// INTEGRATION — Developer Mode foundation (FB-028 Phase 1)
//
// Covers: dev access gate (isDevClerkId + /auth/provision isDev flag) and
// dev-run isolation (no leaderboard rows, no unlocks, no user-stat writes).
// Each isolation test runs a real-run control alongside the dev run so a
// silently-broken side effect can't make the dev assertion pass vacuously.
// =============================================================================

import { vi, describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';

vi.mock('../../lib/io.js', () => ({
  getIO:   vi.fn(() => ({ to: vi.fn(() => ({ emit: vi.fn() })) })),
  initIO:  vi.fn(),
  resetIO: vi.fn(),
}));

import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { leaderboardEntries, runs, users } from '../../db/schema.js';
import { isDevClerkId } from '../../lib/devAuth.js';
import { DEV_SCENARIOS, MARKER_TARGETS, getMinBet } from '@battlecraps/shared';
import {
  buildTestApp,
  createTestUser,
  createRun,
  rollWithDice,
  resetTestDb,
  TEST_CLERK_ID,
} from '../helpers/testSetup.js';

let app: FastifyInstance;
let userId: string;

const NO_HARDWAYS = { hard4: 0, hard6: 0, hard8: 0, hard10: 0 };
const PASS_500 = { passLine: 500, odds: 0, hardways: NO_HARDWAYS };

const savedEnv = {
  DEV_MODE_ENABLED: process.env['DEV_MODE_ENABLED'],
  DEV_CLERK_IDS:    process.env['DEV_CLERK_IDS'],
};

function setDevEnv(enabled: string | undefined, ids: string | undefined): void {
  if (enabled === undefined) delete process.env['DEV_MODE_ENABLED'];
  else process.env['DEV_MODE_ENABLED'] = enabled;
  if (ids === undefined) delete process.env['DEV_CLERK_IDS'];
  else process.env['DEV_CLERK_IDS'] = ids;
}

/** Fire-and-forget side effects (leaderboard, unlocks, stats) need a moment. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 250));

async function resetUserStats(): Promise<void> {
  await db
    .update(users)
    .set({ unlockedCrewIds: [], unlockProgress: {}, highestMarkerReached: 0, maxBankrollCents: 0 })
    .where(eq(users.id, userId));
}

async function getUser() {
  const row = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!row) throw new Error('test user missing');
  return row;
}

beforeAll(async () => {
  app = await buildTestApp();
  const user = await createTestUser();
  userId = user.id;
});

afterAll(async () => {
  setDevEnv(savedEnv.DEV_MODE_ENABLED, savedEnv.DEV_CLERK_IDS);
  await app.close();
});

beforeEach(async () => {
  await resetTestDb();
  await resetUserStats();
});

afterEach(() => {
  setDevEnv(savedEnv.DEV_MODE_ENABLED, savedEnv.DEV_CLERK_IDS);
});

// ---------------------------------------------------------------------------
// Access gate
// ---------------------------------------------------------------------------

describe('isDevClerkId', () => {
  it('is false when DEV_MODE_ENABLED is unset, even if the id is allowlisted', () => {
    setDevEnv(undefined, TEST_CLERK_ID);
    expect(isDevClerkId(TEST_CLERK_ID)).toBe(false);
  });

  it('is false when DEV_MODE_ENABLED is anything other than "true"', () => {
    setDevEnv('1', TEST_CLERK_ID);
    expect(isDevClerkId(TEST_CLERK_ID)).toBe(false);
  });

  it('is false for ids not on the allowlist', () => {
    setDevEnv('true', 'user_someone_else');
    expect(isDevClerkId(TEST_CLERK_ID)).toBe(false);
  });

  it('is false for an empty allowlist and for an undefined id', () => {
    setDevEnv('true', ' , ');
    expect(isDevClerkId(TEST_CLERK_ID)).toBe(false);
    expect(isDevClerkId(undefined)).toBe(false);
  });

  it('is true for an allowlisted id (whitespace-tolerant list)', () => {
    setDevEnv('true', ` user_other , ${TEST_CLERK_ID} `);
    expect(isDevClerkId(TEST_CLERK_ID)).toBe(true);
  });
});

describe('/auth/provision isDev flag', () => {
  async function provision() {
    const res = await app.inject({
      method:  'POST',
      url:     '/api/v1/auth/provision',
      headers: { 'content-type': 'application/json', 'x-test-user-id': TEST_CLERK_ID },
      payload: JSON.stringify({ email: 'ignored@example.com', displayName: 'Ignored' }),
    });
    expect(res.statusCode).toBeLessThan(300);
    return res.json() as Record<string, unknown>;
  }

  it('reports isDev: false for a non-allowlisted user', async () => {
    setDevEnv('true', 'user_someone_else');
    expect((await provision())['isDev']).toBe(false);
  });

  it('reports isDev: true for an allowlisted user', async () => {
    setDevEnv('true', TEST_CLERK_ID);
    expect((await provision())['isDev']).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Dev-run isolation
// ---------------------------------------------------------------------------

describe('dev runs skip persistent side effects', () => {
  it('GET /runs/:id reports isDevRun', async () => {
    const devRun  = await createRun(userId, { isDevRun: true });
    const realRun = await createRun(userId);
    for (const [run, expected] of [[devRun, true], [realRun, false]] as const) {
      const res = await app.inject({
        method:  'GET',
        url:     `/api/v1/runs/${run.id}`,
        headers: { 'x-test-user-id': TEST_CLERK_ID },
      });
      expect(res.statusCode).toBe(200);
      expect((res.json() as Record<string, unknown>)['isDevRun']).toBe(expected);
    }
  });

  it('GAME_OVER on a dev run writes no leaderboard entry (real run control does)', async () => {
    const lastShooterPoint8 = {
      bankrollCents: 2500,
      status:        'POINT_ACTIVE' as const,
      phase:         'POINT_ACTIVE' as const,
      currentPoint:  8,
      bets:          PASS_500,
      shooters:      1,
    };
    const devRun  = await createRun(userId, { ...lastShooterPoint8, isDevRun: true });
    const realRun = await createRun(userId, lastShooterPoint8);

    for (const run of [devRun, realRun]) {
      const { status, body } = await rollWithDice(app, run.id, PASS_500, 3, 4); // seven-out
      expect(status, JSON.stringify(body)).toBe(200);
      expect((body['run'] as Record<string, unknown>)['status']).toBe('GAME_OVER');
    }
    await settle();

    const devEntries  = await db.select().from(leaderboardEntries).where(eq(leaderboardEntries.runId, devRun.id));
    const realEntries = await db.select().from(leaderboardEntries).where(eq(leaderboardEntries.runId, realRun.id));
    expect(devEntries.length).toBe(0);
    expect(realEntries.length).toBe(1);
  });

  it('a dev-run natural does not grant Nervous Intern (ID 10); a real-run natural does', async () => {
    const devRun = await createRun(userId, { isDevRun: true });
    const dev = await rollWithDice(app, devRun.id, PASS_500, 3, 4); // NATURAL on marker 0
    expect(dev.status, JSON.stringify(dev.body)).toBe(200);
    await settle();
    let user = await getUser();
    expect(user.unlockedCrewIds).not.toContain(10);
    expect((user.unlockProgress as Record<string, unknown>)['10']).toBeUndefined();

    const realRun = await createRun(userId);
    const real = await rollWithDice(app, realRun.id, PASS_500, 3, 4);
    expect(real.status).toBe(200);
    await settle();
    user = await getUser();
    expect(user.unlockedCrewIds).toContain(10);
  });

  it('clearing a marker on a dev run leaves highestMarkerReached and maxBankrollCents untouched', async () => {
    // Marker 0 target is $50. Point 8 hit pays the pass line and crosses it.
    const nearTargetPoint8 = {
      bankrollCents: 4400,
      status:        'POINT_ACTIVE' as const,
      phase:         'POINT_ACTIVE' as const,
      currentPoint:  8,
      bets:          PASS_500,
    };

    const devRun = await createRun(userId, { ...nearTargetPoint8, isDevRun: true });
    const dev = await rollWithDice(app, devRun.id, PASS_500, 5, 3); // POINT_HIT (easy 8)
    expect(dev.status, JSON.stringify(dev.body)).toBe(200);
    const devBody = dev.body['run'] as Record<string, unknown>;
    expect(devBody['currentMarkerIndex']).toBe(1);
    expect(devBody['highestMarkerReached']).toBe(0); // reported value unchanged too
    await settle();
    let user = await getUser();
    expect(user.highestMarkerReached).toBe(0);
    expect(user.maxBankrollCents).toBe(0);

    const realRun = await createRun(userId, nearTargetPoint8);
    const real = await rollWithDice(app, realRun.id, PASS_500, 5, 3);
    expect(real.status).toBe(200);
    await settle();
    user = await getUser();
    expect(user.highestMarkerReached).toBe(1);
    expect(user.maxBankrollCents).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// POST /dev/runs — Scenario Builder (Phase 2)
// ---------------------------------------------------------------------------

describe('POST /dev/runs', () => {
  const NO_BETS = { passLine: 0, odds: 0, hardways: NO_HARDWAYS };

  async function createDevRun(scenario: Record<string, unknown>) {
    const res = await app.inject({
      method:  'POST',
      url:     '/api/v1/dev/runs',
      headers: { 'content-type': 'application/json', 'x-test-user-id': TEST_CLERK_ID },
      payload: JSON.stringify(scenario),
    });
    return { status: res.statusCode, body: res.json() as Record<string, unknown> };
  }

  async function getRun(runId: string) {
    const row = await db.query.runs.findFirst({ where: eq(runs.id, runId) });
    if (!row) throw new Error('run missing');
    return row;
  }

  it('404s for a non-allowlisted user (route not discoverable)', async () => {
    setDevEnv('true', 'user_someone_else');
    const { status } = await createDevRun({ markerIndex: 11 });
    expect(status).toBe(404);
  });

  it('404s when the kill switch is off', async () => {
    setDevEnv(undefined, TEST_CLERK_ID);
    const { status } = await createDevRun({ markerIndex: 11 });
    expect(status).toBe(404);
  });

  it('creates a dev run at the requested marker with the requested state', async () => {
    setDevEnv('true', TEST_CLERK_ID);
    const { status, body } = await createDevRun({
      markerIndex: 11, bankrollCents: 500_000, hype: 1.75, shooters: 3, bossCounter: 0, crew: [16, 17],
    });
    expect(status, JSON.stringify(body)).toBe(201);
    const run = await getRun(body['runId'] as string);
    expect(run.isDevRun).toBe(true);
    expect(run.currentMarkerIndex).toBe(11);
    expect(run.bankrollCents).toBe(500_000);
    expect(run.hype).toBeCloseTo(1.75);
    expect(run.shooters).toBe(3);
    expect(run.bossPointHits).toBe(0);
    expect((run.crewSlots as ({ crewId: number } | null)[]).map((s) => s?.crewId ?? null))
      .toEqual([16, 17, null, null, null]);
    expect((body['run'] as Record<string, unknown>)['isDevRun']).toBe(true);
  });

  it('rejects locked crew (422) unless ignoreUnlocks is set', async () => {
    setDevEnv('true', TEST_CLERK_ID);
    const locked = await createDevRun({ markerIndex: 0, crew: [1] }); // Lefty: unlock-gated
    expect(locked.status).toBe(422);
    expect(locked.body['lockedCrewIds']).toEqual([1]);

    const ignored = await createDevRun({ markerIndex: 0, crew: [1], ignoreUnlocks: true });
    expect(ignored.status, JSON.stringify(ignored.body)).toBe(201);
  });

  it('FB-043: crewMemory seeds a crew member mid-run (the Apprentice one fire from graduating)', async () => {
    setDevEnv('true', TEST_CLERK_ID);
    const { status, body } = await createDevRun({
      markerIndex: 13, crew: [8, 42], crewMemory: [null, { of: 8, count: 14 }], ignoreUnlocks: true,
    });
    expect(status, JSON.stringify(body)).toBe(201);
    const run = await getRun(body['runId'] as string);
    expect(run.crewSlots).toEqual([
      { crewId: 8, cooldownState: 0 },
      { crewId: 42, cooldownState: 0, memory: { of: 8, count: 14 } },
      null, null, null,
    ]);
  });

  it('rejects unknown crew ids (422) and malformed scenarios (400)', async () => {
    setDevEnv('true', TEST_CLERK_ID);
    expect((await createDevRun({ markerIndex: 0, crew: [999], ignoreUnlocks: true })).status).toBe(422);
    expect((await createDevRun({ markerIndex: 99 })).status).toBe(400);
  });

  it('retires the previous dev run but never touches a real run', async () => {
    setDevEnv('true', TEST_CLERK_ID);
    const realRun = await createRun(userId);
    const first   = await createDevRun({ markerIndex: 3 });
    const second  = await createDevRun({ markerIndex: 4 });
    expect(second.status).toBe(201);
    expect((await getRun(first.body['runId'] as string)).status).toBe('GAME_OVER');
    expect((await getRun(realRun.id)).status).toBe('IDLE_TABLE');
  });

  it('entry "transition" into the Executive: real clear + pub → fight starts at rating 2', async () => {
    setDevEnv('true', TEST_CLERK_ID);
    const { status, body } = await createDevRun({ markerIndex: 11, entry: 'transition', crew: [16] });
    expect(status, JSON.stringify(body)).toBe(201);
    const runId = body['runId'] as string;
    expect((await getRun(runId)).currentMarkerIndex).toBe(10);

    // ADVANCE: bankroll already meets marker 10's target → server auto-clear.
    const clear = await rollWithDice(app, runId, NO_BETS, 3, 4);
    expect(clear.status, JSON.stringify(clear.body)).toBe(200);
    let run = await getRun(runId);
    expect(run.status).toBe('TRANSITION');
    expect(run.currentMarkerIndex).toBe(11);

    // Pub: skip recruiting.
    const pub = await app.inject({
      method:  'POST',
      url:     `/api/v1/runs/${runId}/recruit`,
      headers: { 'content-type': 'application/json', 'x-test-user-id': TEST_CLERK_ID },
      payload: JSON.stringify({}),
    });
    expect(pub.statusCode, pub.body).toBe(200);
    run = await getRun(runId);
    expect(run.status).toBe('IDLE_TABLE');
    expect(run.bossPointHits).toBe(2);
  });

  it('entering Le Prix at the table charms a filled slot', async () => {
    setDevEnv('true', TEST_CLERK_ID);
    const { status, body } = await createDevRun({ markerIndex: 8, crew: [null, 17, null] });
    expect(status, JSON.stringify(body)).toBe(201);
    expect((await getRun(body['runId'] as string)).bossPointHits).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Forced dice (Phase 3) — cheat_dice honoured only for devs on dev runs
// ---------------------------------------------------------------------------

describe('forced dice (cheat_dice) after the tutorial', () => {
  // Marker 3 with half its target banked: room for several wins without
  // auto-clearing the marker, and a legal (minimum) pass line bet.
  const MARKER   = 3;
  const PASS     = { passLine: getMinBet(MARKER), odds: 0, hardways: NO_HARDWAYS };
  const runSetup = { currentMarkerIndex: MARKER, bankrollCents: Math.round((MARKER_TARGETS[MARKER] ?? 0) / 2) };

  beforeEach(async () => {
    await db.update(users).set({ tutorialCompleted: true }).where(eq(users.id, userId));
  });

  afterEach(async () => {
    await db.update(users).set({ tutorialCompleted: false }).where(eq(users.id, userId));
  });

  async function rollDiceSeen(runId: string, d1: number, d2: number): Promise<number[]> {
    const { status, body } = await rollWithDice(app, runId, PASS, d1, d2);
    expect(status, JSON.stringify(body)).toBe(200);
    return (body['roll'] as Record<string, unknown>)['dice'] as number[];
  }

  /** Forcing [6,6] five times: if every roll comes back [6,6] the force was honoured. */
  async function allForced(runId: string): Promise<boolean> {
    let forced = true;
    for (let i = 0; i < 5; i++) {
      const dice = await rollDiceSeen(runId, 6, 6);
      if (dice[0] !== 6 || dice[1] !== 6) forced = false;
    }
    return forced;
  }

  it('honoured for an allowlisted dev on a dev run', async () => {
    setDevEnv('true', TEST_CLERK_ID);
    const run = await createRun(userId, { ...runSetup, isDevRun: true });
    expect(await rollDiceSeen(run.id, 1, 1)).toEqual([1, 1]);
    expect(await rollDiceSeen(run.id, 2, 5)).toEqual([2, 5]);
    expect(await rollDiceSeen(run.id, 6, 6)).toEqual([6, 6]);
  });

  it('ignored for an allowlisted dev on a REAL run', async () => {
    setDevEnv('true', TEST_CLERK_ID);
    const run = await createRun(userId, runSetup);
    expect(await allForced(run.id)).toBe(false);
  });

  it('ignored for a non-allowlisted user, even on a dev run', async () => {
    setDevEnv('true', 'user_someone_else');
    const run = await createRun(userId, { ...runSetup, isDevRun: true });
    expect(await allForced(run.id)).toBe(false);
  });

  it('ignored when the kill switch is off', async () => {
    setDevEnv(undefined, TEST_CLERK_ID);
    const run = await createRun(userId, { ...runSetup, isDevRun: true });
    expect(await allForced(run.id)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Live edits (Phase 4) — PATCH / jump / force
// ---------------------------------------------------------------------------

describe('live dev-run edits', () => {
  const NO_BETS = { passLine: 0, odds: 0, hardways: NO_HARDWAYS };

  async function call(method: 'PATCH' | 'POST', url: string, payload: Record<string, unknown>) {
    const res = await app.inject({
      method,
      url,
      headers: { 'content-type': 'application/json', 'x-test-user-id': TEST_CLERK_ID },
      payload: JSON.stringify(payload),
    });
    return { status: res.statusCode, body: res.json() as Record<string, unknown> };
  }
  const patch = (runId: string, body: Record<string, unknown>) => call('PATCH', `/api/v1/dev/runs/${runId}`, body);
  const jump  = (runId: string, body: Record<string, unknown>) => call('POST', `/api/v1/dev/runs/${runId}/jump`, body);
  const force = (runId: string) => call('POST', `/api/v1/dev/runs/${runId}/force`, { action: 'GAME_OVER' });

  async function getRun(runId: string) {
    const row = await db.query.runs.findFirst({ where: eq(runs.id, runId) });
    if (!row) throw new Error('run missing');
    return row;
  }

  beforeEach(() => setDevEnv('true', TEST_CLERK_ID));

  it('PATCH edits money, hype and shooters on a dev run', async () => {
    const run = await createRun(userId, { isDevRun: true, currentMarkerIndex: 4 });
    const { status, body } = await patch(run.id, { bankrollCents: 123_400, hype: 2.5, shooters: 2 });
    expect(status, JSON.stringify(body)).toBe(200);
    expect(body['bankroll']).toBe(123_400);
    expect(body['hype']).toBeCloseTo(2.5);
    expect(body['shooters']).toBe(2);
  });

  it('PATCH never touches a real run (409)', async () => {
    const run = await createRun(userId, { bankrollCents: 3000 });
    const { status } = await patch(run.id, { bankrollCents: 999_999 });
    expect(status).toBe(409);
    expect((await getRun(run.id)).bankrollCents).toBe(3000);
  });

  it('PATCH 404s for another user\'s dev run and for non-devs', async () => {
    const [other] = await db
      .insert(users)
      .values({ clerkId: 'test_other_user', username: 'other_player', email: 'other@battlecraps.test', updatedAt: new Date() })
      .onConflictDoUpdate({ target: users.clerkId, set: { updatedAt: new Date() } })
      .returning();
    const othersRun = await createRun(other!.id, { isDevRun: true });
    expect((await patch(othersRun.id, { bankrollCents: 1 })).status).toBe(404);

    const mine = await createRun(userId, { isDevRun: true });
    setDevEnv('true', 'user_someone_else');
    expect((await patch(mine.id, { bankrollCents: 1 })).status).toBe(404);
  });

  it('PATCH clamps the boss counter to the boss\'s range, and 422s off a boss marker', async () => {
    const exec = await createRun(userId, { isDevRun: true, currentMarkerIndex: 11, bossPointHits: 2 });
    const { status, body } = await patch(exec.id, { bossCounter: 9 });
    expect(status).toBe(200);
    expect(body['bossPointHits']).toBe(4);

    const plain = await createRun(userId, { isDevRun: true, currentMarkerIndex: 4 });
    expect((await patch(plain.id, { bossCounter: 1 })).status).toBe(422);
  });

  it('PATCH clearBets refunds odds/hardways and keeps the pass line once a point is set', async () => {
    const run = await createRun(userId, {
      isDevRun:      true,
      bankrollCents: 10_000,
      status:        'POINT_ACTIVE',
      phase:         'POINT_ACTIVE',
      currentPoint:  6,
      bets:          { passLine: 500, odds: 1000, hardways: { hard4: 0, hard6: 200, hard8: 0, hard10: 0 } },
    });
    const { status, body } = await patch(run.id, { clearBets: true });
    expect(status).toBe(200);
    expect(body['bankroll']).toBe(11_200);
    expect(body['bets']).toEqual({ passLine: 500, odds: 0, hardways: NO_HARDWAYS });
  });

  it('jump (transition) into the Executive keeps the run id and plays the real clear + pub', async () => {
    const run = await createRun(userId, {
      isDevRun:  true,
      crewSlots: [{ crewId: 16, cooldownState: 0 }, null, null, null, null],
    });
    const { status, body } = await jump(run.id, { markerIndex: 11 });
    expect(status, JSON.stringify(body)).toBe(200);
    expect(body['currentMarkerIndex']).toBe(10);

    const clear = await rollWithDice(app, run.id, NO_BETS, 3, 4);
    expect(clear.status, JSON.stringify(clear.body)).toBe(200);
    expect((await getRun(run.id)).status).toBe('TRANSITION');

    const pub = await app.inject({
      method:  'POST',
      url:     `/api/v1/runs/${run.id}/recruit`,
      headers: { 'content-type': 'application/json', 'x-test-user-id': TEST_CLERK_ID },
      payload: JSON.stringify({}),
    });
    expect(pub.statusCode, pub.body).toBe(200);
    const after = await getRun(run.id);
    expect(after.currentMarkerIndex).toBe(11);
    expect(after.bossPointHits).toBe(2);
    expect((after.crewSlots as ({ crewId: number } | null)[])[0]?.crewId).toBe(16); // crew carried
  });

  it('jump (table) lands directly on the marker', async () => {
    const run = await createRun(userId, { isDevRun: true });
    const { status, body } = await jump(run.id, { markerIndex: 20, entry: 'table' });
    expect(status).toBe(200);
    expect(body['currentMarkerIndex']).toBe(20);
    expect(body['unlockedSlots']).toBe(4);
  });

  it('force GAME_OVER ends the run, after which edits are refused', async () => {
    const run = await createRun(userId, { isDevRun: true });
    const { status, body } = await force(run.id);
    expect(status).toBe(200);
    expect(body['status']).toBe('GAME_OVER');
    expect((await patch(run.id, { bankrollCents: 1 })).status).toBe(409);
    expect((await force((await createRun(userId)).id)).status).toBe(409); // real run
  });
});

// ---------------------------------------------------------------------------
// Account toggles (Phase 5) — real-account changes, dev only
// ---------------------------------------------------------------------------

describe('dev account routes', () => {
  async function post(url: string, payload: Record<string, unknown>) {
    const res = await app.inject({
      method:  'POST',
      url,
      headers: { 'content-type': 'application/json', 'x-test-user-id': TEST_CLERK_ID },
      payload: JSON.stringify(payload),
    });
    return { status: res.statusCode, body: res.json() as Record<string, unknown> };
  }

  beforeEach(async () => {
    setDevEnv('true', TEST_CLERK_ID);
    await db.update(users)
      .set({ unacknowledgedUnlockIds: [], tutorialCompleted: true })
      .where(eq(users.id, userId));
  });

  afterEach(async () => {
    await db.update(users)
      .set({ unacknowledgedUnlockIds: [], tutorialCompleted: false })
      .where(eq(users.id, userId));
  });

  it('both routes 404 for non-devs', async () => {
    setDevEnv('true', 'user_someone_else');
    expect((await post('/api/v1/dev/account/reset-tutorial', {})).status).toBe(404);
    expect((await post('/api/v1/dev/account/unlocks', { grant: [1] })).status).toBe(404);
    expect((await getUser()).unlockedCrewIds).not.toContain(1);
  });

  it('reset-tutorial sets tutorialCompleted to false', async () => {
    const { status, body } = await post('/api/v1/dev/account/reset-tutorial', {});
    expect(status).toBe(200);
    expect(body['tutorialCompleted']).toBe(false);
    expect((await getUser()).tutorialCompleted).toBe(false);
  });

  it('grant adds unlocks and (optionally) queues the unlock cinematic', async () => {
    const { status, body } = await post('/api/v1/dev/account/unlocks', { grant: [1, 13], queueCinematic: true });
    expect(status, JSON.stringify(body)).toBe(200);
    const user = await getUser();
    expect(user.unlockedCrewIds).toEqual(expect.arrayContaining([1, 13]));
    expect(user.unacknowledgedUnlockIds).toEqual(expect.arrayContaining([1, 13]));
  });

  it('revoke removes unlocks and clears their progress so they can be re-earned', async () => {
    await db.update(users)
      .set({ unlockedCrewIds: [1, 5], unlockProgress: { 5: 8, 8: 12 } })
      .where(eq(users.id, userId));
    const { status } = await post('/api/v1/dev/account/unlocks', { revoke: [5] });
    expect(status).toBe(200);
    const user = await getUser();
    expect(user.unlockedCrewIds).toEqual([1]);
    const progress = user.unlockProgress as Record<string, number>;
    expect(progress['5']).toBeUndefined();
    expect(progress['8']).toBe(12); // untouched
  });

  it('starter crew cannot be granted or revoked (422)', async () => {
    const { status, body } = await post('/api/v1/dev/account/unlocks', { grant: [16] });
    expect(status).toBe(422);
    expect(body['invalidCrewIds']).toEqual([16]);
  });

  it('resetUnacknowledged empties the pending cinematic queue', async () => {
    await db.update(users).set({ unacknowledgedUnlockIds: [2, 3] }).where(eq(users.id, userId));
    const { status, body } = await post('/api/v1/dev/account/unlocks', { resetUnacknowledged: true });
    expect(status).toBe(200);
    expect(body['unacknowledgedUnlockIds']).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Floor 9 money — BIGINT columns (targets up to $60M = 6e9 cents > INT4 max)
// ---------------------------------------------------------------------------

describe('Floor 9 bankrolls beyond the old INTEGER ceiling', () => {
  const INT4_MAX = 2_147_483_647;

  async function createFromPreset(name: string) {
    const preset = DEV_SCENARIOS.find((p) => p.name === name);
    if (!preset) throw new Error(`preset missing: ${name}`);
    const res = await app.inject({
      method:  'POST',
      url:     '/api/v1/dev/runs',
      headers: { 'content-type': 'application/json', 'x-test-user-id': TEST_CLERK_ID },
      payload: JSON.stringify(preset),
    });
    return { status: res.statusCode, body: res.json() as Record<string, unknown>, preset };
  }

  beforeEach(() => setDevEnv('true', TEST_CLERK_ID));

  it('creates every Architect preset (bankrolls well above $21.47M)', async () => {
    for (const name of DEV_SCENARIOS.filter((p) => p.markerIndex === 26).map((p) => p.name ?? '')) {
      const { status, body } = await createFromPreset(name);
      expect(status, `${name}: ${JSON.stringify(body)}`).toBe(201);
      expect((body['run'] as Record<string, unknown>)['bankroll'] as number).toBeGreaterThan(INT4_MAX);
    }
  });

  it('"Final marker — hit the point to win": the winning roll persists a $60M+ bankroll', async () => {
    const { status, body, preset } = await createFromPreset('Final marker — hit the point to win');
    expect(status, JSON.stringify(body)).toBe(201);
    const runId = body['runId'] as string;

    const roll = await rollWithDice(app, runId, preset.bets!, 3, 3); // point 6 hit
    expect(roll.status, JSON.stringify(roll.body)).toBe(200);
    const run = roll.body['run'] as Record<string, unknown>;
    expect(run['status']).toBe('GAME_OVER');               // cleared the last marker
    expect(run['bankrollCents'] as number).toBeGreaterThanOrEqual(MARKER_TARGETS[26] ?? Infinity);
    expect(typeof run['bankrollCents']).toBe('number');    // bigint mode 'number', not string
  });
});

describe('escrow beyond the old INTEGER ceiling', () => {
  beforeEach(() => setDevEnv('true', TEST_CLERK_ID));

  it('stores and returns a Hierophant escrow above $21.47M', async () => {
    const res = await app.inject({
      method:  'POST',
      url:     '/api/v1/dev/runs',
      headers: { 'content-type': 'application/json', 'x-test-user-id': TEST_CLERK_ID },
      payload: JSON.stringify({ markerIndex: 14, pendingAdditiveCents: 3_000_000_000 }),
    });
    expect(res.statusCode, res.body).toBe(201);
    const runId = (res.json() as Record<string, unknown>)['runId'] as string;
    const row = await db.query.runs.findFirst({ where: eq(runs.id, runId) });
    expect(row?.pendingAdditiveCents).toBe(3_000_000_000);
    expect(typeof row?.pendingAdditiveCents).toBe('number');
  });
});

// ---------------------------------------------------------------------------
// FB-032: The Foreman's Cut in Dev Mode
// ---------------------------------------------------------------------------

describe('dev controls for the Foreman Cut', () => {
  async function devPost(url: string, payload: Record<string, unknown>, method: 'POST' | 'PATCH' = 'POST') {
    const res = await app.inject({
      method, url,
      headers: { 'content-type': 'application/json', 'x-test-user-id': TEST_CLERK_ID },
      payload: JSON.stringify(payload),
    });
    return { status: res.statusCode, body: res.json() as Record<string, unknown> };
  }

  beforeEach(() => setDevEnv('true', TEST_CLERK_ID));

  it('the "one win from the Payoff" preset clears on its next win', async () => {
    const preset = DEV_SCENARIOS.find((p) => p.name === 'Foreman — one win from the Payoff');
    expect(preset).toBeDefined();
    const created = await devPost('/api/v1/dev/runs', preset as unknown as Record<string, unknown>);
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect((created.body['run'] as Record<string, unknown>)['bossProgressCents']).toBe(2_300);

    const runId = created.body['runId'] as string;
    const roll = await rollWithDice(app, runId, { passLine: 2_000, odds: 0, hardways: NO_HARDWAYS }, 3, 4);
    expect(roll.status, JSON.stringify(roll.body)).toBe(200);
    const r = roll.body['run'] as Record<string, unknown>;
    expect(r['status']).toBe('TRANSITION');
    expect(r['currentMarkerIndex']).toBe(3);
  });

  it('PATCH sets the Cut at the Foreman, and 422s anywhere else', async () => {
    const foreman = await createRun(userId, { isDevRun: true, currentMarkerIndex: 2 });
    const ok = await devPost(`/api/v1/dev/runs/${foreman.id}`, { bossProgressCents: 1_200 }, 'PATCH');
    expect(ok.status).toBe(200);
    expect(ok.body['bossProgressCents']).toBe(1_200);

    const other = await createRun(userId, { isDevRun: true, currentMarkerIndex: 4 });
    expect((await devPost(`/api/v1/dev/runs/${other.id}`, { bossProgressCents: 1_200 }, 'PATCH')).status).toBe(422);
  });

  it('a starting Cut is ignored off a payoff marker', async () => {
    const created = await devPost('/api/v1/dev/runs', { markerIndex: 4, bossProgressCents: 5_000 });
    expect(created.status).toBe(201);
    expect((created.body['run'] as Record<string, unknown>)['bossProgressCents']).toBe(0);
  });
});

describe('FB-033 Sarge presets', () => {
  beforeEach(() => setDevEnv('true', TEST_CLERK_ID));

  it('"Sarge — last roll on the clock": one blank is TIME\'S UP', async () => {
    const preset = DEV_SCENARIOS.find((p) => p.name === 'Sarge — last roll on the clock');
    expect(preset).toBeDefined();
    const res = await app.inject({
      method:  'POST',
      url:     '/api/v1/dev/runs',
      headers: { 'content-type': 'application/json', 'x-test-user-id': TEST_CLERK_ID },
      payload: JSON.stringify(preset),
    });
    expect(res.statusCode, res.body).toBe(201);
    const body = res.json() as Record<string, unknown>;
    const run  = body['run'] as Record<string, unknown>;
    expect(run['bossPointHits']).toBe(5);

    const bets = run['bets'] as { passLine: number; odds: number; hardways: typeof NO_HARDWAYS };
    const roll = await rollWithDice(app, body['runId'] as string, bets, 1, 2); // 3: a blank on point 6
    expect(roll.status, JSON.stringify(roll.body)).toBe(200);
    const r = roll.body['roll'] as Record<string, unknown>;
    expect(r['rollResult']).toBe('SEVEN_OUT');
    expect(r['clockExpired']).toBe(true);
  });
});
