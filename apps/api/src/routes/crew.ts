// =============================================================================
// BATTLECRAPS — DELETE /runs/:id/crew/:slotIndex
// apps/api/src/routes/crew.ts
//
// Fires (removes) a crew member from a specific slot in the player's rail.
//
// Rules:
//   - Allowed in any status except GAME_OVER (can fire at table, mid-point,
//     or at the pub to make room before hiring).
//   - No bankroll refund — you paid for them, they're gone.
//   - FB-043: a Loan Shark you owe collects on the way out (debt + interest,
//     as at a marker clear; can't pay → they take what's there). Firing them
//     can't dodge the debt.
//   - Slot is nulled out and the run is persisted immediately.
//
// FB-043 — POST /runs/:id/crew/:slotIndex/feed: feeds the Cannibal in that slot
// the crew member to their right (shared `feedCannibal`). At a pub only, one
// meal a visit (`StoredPubDraft.fed`, so it resets with the draft), only an
// edible crew member (no Dice crew, copiers, passives or memory crew).
// =============================================================================

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, and } from 'drizzle-orm';
import { db } from '../db/client.js';
import { runs, type StoredCrewSlots, type StoredPubDraft } from '../db/schema.js';
import { requireClerkAuth } from '../lib/clerkAuth.js';
import { collectLoanSharkDebts, feedCannibal } from '@battlecraps/shared';
import { resolveUserByClerkId } from '../lib/resolveUser.js';

interface FireParams {
  id:        string;  // run UUID
  slotIndex: string;  // 0–4, parsed from URL
}

export async function crewPlugin(app: FastifyInstance): Promise<void> {
  app.delete<{ Params: FireParams }>(
    '/runs/:id/crew/:slotIndex',
    { preHandler: [requireClerkAuth] },
    async (
      request: FastifyRequest<{ Params: FireParams }>,
      reply: FastifyReply,
    ): Promise<void> => {
      // ── 0. Auth guard ────────────────────────────────────────────────────────
      const user = await resolveUserByClerkId(request.clerkId);
      if (!user) {
        return reply.status(401).send({ error: 'User not found — please re-sign in.' });
      }
      const userId = user.id;

      const runId    = request.params.id;
      const slotIndex = parseInt(request.params.slotIndex, 10);

      // ── 1. Validate slotIndex ────────────────────────────────────────────────
      if (isNaN(slotIndex) || slotIndex < 0 || slotIndex > 4) {
        return reply.status(422).send({ error: 'slotIndex must be 0–4.' });
      }

      // ── 2. Load run ──────────────────────────────────────────────────────────
      const run = await db.query.runs.findFirst({ where: eq(runs.id, runId) });
      if (!run) return reply.status(404).send({ error: 'Run not found.' });
      if (run.userId !== userId) return reply.status(403).send({ error: 'Forbidden.' });

      // ── 3. State guard ───────────────────────────────────────────────────────
      if (run.status === 'GAME_OVER') {
        return reply.status(409).send({
          error: 'Cannot fire crew after game over.',
        });
      }

      // ── 4. Validate slot is occupied ─────────────────────────────────────────
      if (run.crewSlots[slotIndex] === null) {
        return reply.status(422).send({ error: `Slot ${slotIndex} is already empty.` });
      }

      // ── 5. Null out the slot ─────────────────────────────────────────────────
      const newCrewSlots: StoredCrewSlots = [...run.crewSlots] as StoredCrewSlots;
      newCrewSlots[slotIndex] = null;

      // If The Mechanic is being fired while a freeze is active, clear it.
      const firedCrewId = run.crewSlots[slotIndex]?.crewId;
      const clearFreeze = firedCrewId === 3 && run.mechanicFreeze != null;

      // ── 5b. FB-043: a Loan Shark collects what you owe on the way out ─────────
      const leaving = run.crewSlots[slotIndex];
      const collection = leaving ? collectLoanSharkDebts([leaving], run.bankrollCents) : null;
      const loanCollectedCents = collection?.collections[0]?.paidCents ?? 0;
      const bankrollCents = collection && collection.collections.length > 0 ? collection.bankrollCents : run.bankrollCents;

      // ── 6. Persist (optimistic lock via updatedAt) ────────────────────────────
      const updated = await db
        .update(runs)
        .set({
          crewSlots:      newCrewSlots,
          bankrollCents,
          ...(clearFreeze ? { mechanicFreeze: null } : {}),
          updatedAt:      new Date(),
        })
        .where(and(eq(runs.id, runId), eq(runs.updatedAt, run.updatedAt)))
        .returning();

      if (!updated[0]) {
        return reply.status(409).send({
          error: 'Conflict: run was modified by another request. Please retry.',
        });
      }

      return reply.send({
        crewSlots: updated[0].crewSlots,
        ...(loanCollectedCents > 0 ? { bankrollCents, loanCollectedCents } : {}),
      });
    },
  );

  // ── FB-043: feed the Cannibal ────────────────────────────────────────────────
  app.post<{ Params: FireParams }>(
    '/runs/:id/crew/:slotIndex/feed',
    { preHandler: [requireClerkAuth] },
    async (
      request: FastifyRequest<{ Params: FireParams }>,
      reply: FastifyReply,
    ): Promise<void> => {
      const user = await resolveUserByClerkId(request.clerkId);
      if (!user) return reply.status(401).send({ error: 'User not found — please re-sign in.' });

      const runId     = request.params.id;
      const slotIndex = parseInt(request.params.slotIndex, 10);
      if (isNaN(slotIndex) || slotIndex < 0 || slotIndex > 4) {
        return reply.status(422).send({ error: 'slotIndex must be 0–4.' });
      }

      const run = await db.query.runs.findFirst({ where: eq(runs.id, runId) });
      if (!run) return reply.status(404).send({ error: 'Run not found.' });
      if (run.userId !== user.id) return reply.status(403).send({ error: 'Forbidden.' });
      if (run.status !== 'TRANSITION') {
        return reply.status(409).send({ error: 'The Cannibal only eats at the pub.' });
      }
      const draft = run.pubDraft as StoredPubDraft | null;
      if (draft == null) {
        return reply.status(409).send({ error: 'Open the pub first.' });
      }
      if (draft.fed === true) {
        return reply.status(422).send({ error: 'The Cannibal has eaten this visit.' });
      }

      const fed = feedCannibal(run.crewSlots, slotIndex, run.unlockedSlots);
      if (!fed.ok) return reply.status(422).send({ error: fed.reason });

      const updated = await db
        .update(runs)
        .set({
          crewSlots: fed.slots as StoredCrewSlots,
          pubDraft:  { ...draft, fed: true },
          updatedAt: new Date(),
        })
        .where(and(eq(runs.id, runId), eq(runs.updatedAt, run.updatedAt)))
        .returning();
      if (!updated[0]) {
        return reply.status(409).send({ error: 'Conflict: run was modified by another request. Please retry.' });
      }

      return reply.send({ crewSlots: updated[0].crewSlots, eatenCrewId: fed.eatenCrewId, eatenSlot: slotIndex + 1 });
    },
  );
}
