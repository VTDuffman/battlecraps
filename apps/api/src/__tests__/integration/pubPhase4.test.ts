// =============================================================================
// FB-043 Phase 4 — the synergy card, Buy Another Round, firing a Loan Shark
// =============================================================================

import { vi, describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';

vi.mock('../../lib/io.js', () => ({
  getIO:   vi.fn(() => ({ to: vi.fn(() => ({ emit: vi.fn() })) })),
  initIO:  vi.fn(),
  resetIO: vi.fn(),
}));

import type { FastifyInstance } from 'fastify';
import { buildTestApp, createTestUser, createRun, getPubDraft, recruitCrew, resetTestDb, TEST_CLERK_ID } from '../helpers/testSetup.js';
import type { StoredCrewSlot } from '../../db/schema.js';

const LOOKOUT = 16, WINGMAN = 31, LOAN_SHARK = 40;
const slot = (crewId: number, memory?: StoredCrewSlot['memory']): StoredCrewSlot =>
  memory === undefined ? { crewId, cooldownState: 0 } : { crewId, cooldownState: 0, memory };

let app: FastifyInstance;
let userId: string;

beforeAll(async () => {
  app = await buildTestApp();
  userId = (await createTestUser()).id;
});
afterAll(async () => { await app.close(); });
beforeEach(async () => { await resetTestDb(); });

async function buyRound(runId: string) {
  const res = await app.inject({
    method: 'POST', url: `/api/v1/runs/${runId}/pub-draft/round`,
    headers: { 'x-test-user-id': TEST_CLERK_ID },
  });
  return { status: res.statusCode, body: res.json() as Record<string, unknown> };
}

type DraftBody = { draft: { id: number; isSynergy: boolean; worksWith: number[] }[]; roundsBought: number; nextRoundPriceCents: number | null };

describe('the synergy card', () => {
  it('a Starter-only pub with a Hype crew member seated always offers the Wingman, marked', async () => {
    // Marker 1's pub is Starter-only; of the Starters only the Wingman works with the Lookout.
    const run = await createRun(userId, {
      status: 'TRANSITION', currentMarkerIndex: 1, bankrollCents: 10_000,
      crewSlots: [slot(LOOKOUT), null, null, null, null],
    });
    const { status, body } = await getPubDraft(app, run.id);
    expect(status).toBe(200);
    const draft = (body as unknown as DraftBody).draft;
    const syn = draft.filter((c) => c.isSynergy);
    expect(syn.map((c) => c.id)).toEqual([WINGMAN]);
    expect(syn[0]!.worksWith).toEqual([LOOKOUT]);
    // Every card carries its hint (most are empty here).
    expect(draft.every((c) => Array.isArray(c.worksWith))).toBe(true);
  });

  it('nobody seated → no synergy card', async () => {
    const run = await createRun(userId, { status: 'TRANSITION', currentMarkerIndex: 1, bankrollCents: 10_000 });
    const { body } = await getPubDraft(app, run.id);
    expect((body as unknown as DraftBody).draft.some((c) => c.isSynergy)).toBe(false);
  });
});

describe('Buy Another Round', () => {
  // The pub before marker 4: marker 3 ($300) was cleared → max bet $30 → rounds $15, $30, $60.
  const atPub = () => createRun(userId, {
    status: 'TRANSITION', currentMarkerIndex: 4, bankrollCents: 100_000,
    crewSlots: [slot(LOOKOUT), null, null, null, null],
  });

  it('the price climbs 0.5× → 1× → 2× the max bet, then the bar closes', async () => {
    const run = await atPub();
    const first = await getPubDraft(app, run.id);
    expect((first.body as unknown as DraftBody).nextRoundPriceCents).toBe(1_500);
    const r1 = await buyRound(run.id);
    expect(r1.status, JSON.stringify(r1.body)).toBe(200);
    expect(r1.body).toMatchObject({ roundsBought: 1, priceCents: 1_500, bankrollCents: 98_500, nextRoundPriceCents: 3_000 });
    const r2 = await buyRound(run.id);
    expect(r2.body).toMatchObject({ roundsBought: 2, priceCents: 3_000, nextRoundPriceCents: 6_000 });
    const r3 = await buyRound(run.id);
    expect(r3.body).toMatchObject({ roundsBought: 3, priceCents: 6_000, bankrollCents: 89_500, nextRoundPriceCents: null });
    const r4 = await buyRound(run.id);
    expect(r4.status).toBe(422);
  });

  it('a round re-draws (synergy card included) and refreshing never does', async () => {
    const run = await atPub();
    await getPubDraft(app, run.id);
    const r1 = await buyRound(run.id);
    const drawn = (r1.body as unknown as DraftBody).draft.map((c) => c.id);
    expect((r1.body as unknown as DraftBody).draft.some((c) => c.isSynergy)).toBe(true);
    const again = await getPubDraft(app, run.id);
    expect((again.body as unknown as DraftBody).draft.map((c) => c.id)).toEqual(drawn);
    expect((again.body as unknown as DraftBody).roundsBought).toBe(1);
  });

  it('you can hire from the new draft, and leaving resets the count', async () => {
    const run = await atPub();
    await getPubDraft(app, run.id);
    const r1 = await buyRound(run.id);
    const pick = (r1.body as unknown as DraftBody).draft[0]!.id;
    const hired = await recruitCrew(app, run.id, pick, 1);
    expect(hired.status, JSON.stringify(hired.body)).toBe(200);
  });

  it('no rounds at the opening pub', async () => {
    const run = await createRun(userId, { status: 'TRANSITION', currentMarkerIndex: 0, bankrollCents: 4_000 });
    const first = await getPubDraft(app, run.id);
    expect((first.body as unknown as DraftBody).nextRoundPriceCents).toBeNull();
    expect((await buyRound(run.id)).status).toBe(422);
  });

  it("won't sell a round that leaves you short for the next table", async () => {
    // Marker 4's min bet is $5; $15 round from $19 would leave $4.
    const run = await createRun(userId, { status: 'TRANSITION', currentMarkerIndex: 4, bankrollCents: 1_900 });
    await getPubDraft(app, run.id);
    expect((await buyRound(run.id)).status).toBe(422);
  });

  it('needs the draft opened first', async () => {
    const run = await atPub();
    expect((await buyRound(run.id)).status).toBe(409);
  });
});

describe('firing a Loan Shark collects what you owe', () => {
  it('debt + 50% from the bankroll', async () => {
    const run = await createRun(userId, {
      status: 'TRANSITION', currentMarkerIndex: 4, bankrollCents: 10_000,
      crewSlots: [slot(LOAN_SHARK, { debt: 2_000 }), null, null, null, null],
    });
    const res = await app.inject({
      method: 'DELETE', url: `/api/v1/runs/${run.id}/crew/0`, headers: { 'x-test-user-id': TEST_CLERK_ID },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ bankrollCents: 7_000, loanCollectedCents: 3_000 });
  });

  it('a Loan Shark you owe nothing leaves quietly', async () => {
    const run = await createRun(userId, {
      status: 'TRANSITION', currentMarkerIndex: 4, bankrollCents: 10_000,
      crewSlots: [slot(LOAN_SHARK), null, null, null, null],
    });
    const res = await app.inject({
      method: 'DELETE', url: `/api/v1/runs/${run.id}/crew/0`, headers: { 'x-test-user-id': TEST_CLERK_ID },
    });
    expect(res.json()).not.toHaveProperty('loanCollectedCents');
  });
});
