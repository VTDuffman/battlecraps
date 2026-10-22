// =============================================================================
// BATTLECRAPS — GET /runs/:id/pub-draft · POST /runs/:id/pub-draft/round
// apps/api/src/routes/pubDraft.ts
//
// Generates the Seven-Proof Pub recruitment draft for the current TRANSITION.
//
// Rules:
//   - Normal draft size is 3 on F1 (clearedIndex 0–2), 2 on F2+ (clearedIndex 3–26).
//   - If run.guaranteedPubDraftIds is non-empty, those crew are always included
//     and the draft expands to max(3, guaranteed.length) if needed.
//   - Remaining slots are filled from the player's available roster (Starter OR
//     unlocked), excluding guaranteed IDs already in the draft. FB-043: one of
//     them is the SYNERGY CARD — a crew member who works with someone seated
//     (shared pickSynergyCard) — when anyone in the pool does; the rest random.
//   - The draft is generated ONCE per Pub visit and saved on the run
//     (runs.pub_draft). Later fetches return the saved draft, so refreshing
//     the page can't re-roll it. recruit.ts only accepts crew from it and
//     clears it when the player leaves the Pub.
//   - FB-043 Buy Another Round: POST /pub-draft/round pays for a re-draw of the
//     non-guaranteed cards (getRoundPriceCents: 0.5× the cleared marker's max
//     bet, doubling each round this visit, ≤ 3 a visit, none at the opening
//     pub). The count lives in the saved draft, so it resets with it. It is the
//     ONLY way a draft re-rolls; the GET never does.
//   - guaranteedPubDraftIds is cleared once folded into the saved draft. A
//     guaranteed unlock that lands after the draft was saved (evaluateUnlocks
//     is fire-and-forget) is appended to the saved draft on the next fetch.
//   - Random pool is rarity-gated by floor: up to Uncommon on F1–F2, Rare on
//     F3–F4, Epic on F5–F6, Legendary on F7–F9. Guaranteed crew bypass this gate.
//     FB-043: a crew member's minFloor gates them too (isDraftableOnFloor).
//   - FB-041: a run's first pub offers 3 random crew from the Starter roster
//     only — no unlocked or guaranteed crew (guaranteed unlocks wait for the
//     next pub). That's the opening pub (marker 0, hired free) and the pub
//     after marker 0 (the tutorial run's first pub, normal price).
//
// Guaranteed IDs are treated as available regardless of users.unlockedCrewIds
// state to avoid a race between the fire-and-forget evaluateUnlocks() write
// and the client calling this endpoint immediately after turn:settled.
// =============================================================================

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../db/client.js';
import { runs, crewDefinitions, type RunRow, type StoredPubDraft, type UserRow } from '../db/schema.js';
import {
  GAUNTLET, getCrewHireCost, getMinBet, getRoundPriceCents, isOpeningPub, isStarterOnlyPub,
  isDraftableOnFloor, pickSynergyCard, worksWithSeated, PARKED_IDS, type CrewRarity,
  pairKey, seatHint, type SeatHint,
} from '@battlecraps/shared';
import { requireClerkAuth } from '../lib/clerkAuth.js';
import { resolveUserByClerkId } from '../lib/resolveUser.js';

// ---------------------------------------------------------------------------
// Response type
// ---------------------------------------------------------------------------

export interface PubDraftEntry {
  id:                  number;
  name:                string;
  abilityCategory:     string;
  cooldownType:        string;
  hireCostCents:       number;
  visualId:            string;
  rarity:              string;
  briefDescription:    string | null;
  detailedDescription: string | null;
  unlockDescription:   string;
  isGuaranteed:        boolean;
  /** FB-043: the draft's synergy card. */
  isSynergy:           boolean;
  /** FB-043: the seated crew this card works with (crew IDs). */
  worksWith:           number[];
  /**
   * FB-043 Phase 7: the part of worksWith the player has already seen fire on
   * their own rail — the only partners the pub names — with where to seat the card.
   */
  knownWith:           { id: number; seat: SeatHint | null }[];
}

/** The pub's Buy Another Round state, sent with every draft. */
interface RoundState {
  roundsBought:        number;
  /** Null when no round is on offer (the opening pub, or this visit's rounds are used). */
  nextRoundPriceCents: number | null;
  /** FB-043: the Cannibal has eaten this visit (one meal a pub). */
  cannibalFed:         boolean;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const RARITY_TIER: Record<string, number> = {
  Starter:   0,
  Common:    1,
  Uncommon:  2,
  Rare:      3,
  Epic:      4,
  Legendary: 5,
};

function shuffle<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = result[i]!;
    result[i] = result[j]!;
    result[j] = tmp;
  }
  return result;
}

/**
 * Returns the highest rarity tier allowed in the random pool at this pub stop.
 * Guaranteed draft crew (from unlock events) always bypass this gate.
 *
 * F1–F2 (clearedIndex 0–5):  up to Uncommon
 * F3–F4 (clearedIndex 6–11): up to Rare
 * F5–F6 (clearedIndex 12–17): up to Epic
 * F7–F9 (clearedIndex 18–26): up to Legendary
 */
function getMaxRarityTier(clearedIndex: number): number {
  if (clearedIndex <= 5)  return RARITY_TIER['Uncommon']!;
  if (clearedIndex <= 11) return RARITY_TIER['Rare']!;
  if (clearedIndex <= 17) return RARITY_TIER['Epic']!;
  return RARITY_TIER['Legendary']!;
}

type CrewDef = typeof crewDefinitions.$inferSelect;

/** Everything a draw needs at this pub stop. */
interface PubContext {
  byId:           Map<number, CrewDef>;
  guaranteedIds:  Set<number>;
  guaranteedCrew: CrewDef[];
  /**
   * Guaranteed unlocks that stay queued on the run for a later pub: all of
   * them at a Starter-only pub; FB-043 — a rail crew member before their
   * earliest floor (minFloor), so a late piece unlocked early still arrives late.
   */
  queuedIds:      number[];
  pool:           CrewDef[];
  seated:         (number | null)[];
  /** FB-043 Phase 7: the pairings the player has seen fire (pairKey). */
  seenPairings:   Set<string>;
  normalSize:     number;
  starterOnly:    boolean;
  hireCostOf:     (rarity: string) => number;
}

async function loadPubContext(run: RunRow, user: UserRow): Promise<PubContext> {
  // currentMarkerIndex was already incremented by rolls.ts on TRANSITION.
  const clearedIndex  = run.currentMarkerIndex - 1;
  const clearedTarget = GAUNTLET[clearedIndex]?.targetCents ?? GAUNTLET[0]!.targetCents;
  // FB-041: a run's first pub is Starter-only; the opening pub's pick is free.
  const opening       = isOpeningPub(run.currentMarkerIndex);
  const starterOnly   = isStarterOnlyPub(run.currentMarkerIndex);
  const hireCostOf    = (rarity: string): number =>
    opening ? 0 : getCrewHireCost(rarity as CrewRarity, clearedTarget);

  // A Starter-only pub ignores guaranteed unlocks; they stay queued on the run
  // and appear at the next pub. FB-043: so does a rail crew member whose
  // earliest floor (minFloor) is still ahead.
  const nextFloor = Math.floor(run.currentMarkerIndex / 3) + 1;
  const guaranteedIds = new Set(starterOnly ? [] : run.guaranteedPubDraftIds.filter((id) => isDraftableOnFloor(id, nextFloor)));
  const queuedIds = run.guaranteedPubDraftIds.filter((id) => !guaranteedIds.has(id));
  const seated = run.crewSlots.map((s) => (s === null ? null : s.crewId));
  const occupiedIds = new Set(seated.filter((id): id is number => id !== null));

  const allCrew = (await db.select().from(crewDefinitions)).filter((c) => !PARKED_IDS.has(c.id));
  const unlockedSet = new Set(user.unlockedCrewIds);
  // A crew is available if it's Starter, unlocked, or guaranteed (handles the
  // race where evaluateUnlocks() write hasn't committed yet).
  const isAvailable = (crewId: number, isStarterRoster: boolean): boolean =>
    isStarterRoster || unlockedSet.has(crewId) || guaranteedIds.has(crewId);

  // Exclude crew already in the squad from both lists to prevent duplicates.
  const guaranteedCrew = allCrew.filter((c) => guaranteedIds.has(c.id) && !occupiedIds.has(c.id));
  const maxRarityTier  = getMaxRarityTier(clearedIndex);
  // FB-043: the breaking pieces arrive late — a crew member's minFloor gates
  // the pubs before the floor about to be played.
  const pool = allCrew.filter(
    (c) =>
      !guaranteedIds.has(c.id) &&
      !occupiedIds.has(c.id) &&
      isDraftableOnFloor(c.id, nextFloor) &&
      (starterOnly
        ? c.isStarterRoster
        : isAvailable(c.id, c.isStarterRoster) && (RARITY_TIER[c.rarity] ?? 99) <= maxRarityTier),
  );

  return {
    byId: new Map(allCrew.map((c) => [c.id, c])),
    guaranteedIds, guaranteedCrew, queuedIds, pool, seated,
    seenPairings: new Set(user.seenPairings ?? []),
    // 3 options during F1 (clearedIndex 0–2), 2 options from F2 onwards.
    normalSize: clearedIndex <= 2 ? 3 : 2,
    starterOnly, hireCostOf,
  };
}

/**
 * Draws the non-guaranteed cards: the synergy card first (a pool crew member
 * who works with someone seated, when any does), then random cards.
 */
function drawFill(ctx: PubContext, count: number): { ids: number[]; synergyId: number | null } {
  if (count <= 0) return { ids: [], synergyId: null };
  const synergyId = pickSynergyCard(ctx.pool.map((c) => c.id), ctx.seated, (n) => Math.floor(Math.random() * n));
  const rest = shuffle(ctx.pool.filter((c) => c.id !== synergyId)).slice(0, synergyId === null ? count : count - 1).map((c) => c.id);
  return { ids: synergyId === null ? rest : [synergyId, ...rest], synergyId };
}

function roundState(run: RunRow, draft: StoredPubDraft): RoundState {
  const roundsBought = draft.rounds ?? 0;
  return {
    roundsBought,
    nextRoundPriceCents: getRoundPriceCents(run.currentMarkerIndex, roundsBought),
    cannibalFed:         draft.fed === true,
  };
}

function toResponse(ctx: PubContext, saved: StoredPubDraft): PubDraftEntry[] {
  return saved.crewIds
    .map((id) => ctx.byId.get(id))
    .filter((c): c is CrewDef => c !== undefined)
    .map((c) => ({
      ...toDraftEntry(c, ctx.hireCostOf(c.rarity)),
      isGuaranteed: saved.guaranteedIds.includes(c.id),
      isSynergy:    saved.synergyId === c.id,
      worksWith:    worksWithSeated(c.id, ctx.seated),
      knownWith:    worksWithSeated(c.id, ctx.seated)
        .filter((id) => ctx.seenPairings.has(pairKey(c.id, id)))
        .map((id) => ({ id, seat: seatHint(c.id, id) })),
    }));
}

/** Loads the run + user and checks ownership and that the run is at a pub. */
async function loadRunAtPub(
  request: FastifyRequest<{ Params: PubDraftParams }>,
  reply: FastifyReply,
): Promise<{ run: RunRow; user: UserRow } | null> {
  const user = await resolveUserByClerkId(request.clerkId);
  if (!user) { await reply.status(401).send({ error: 'User not found — please re-sign in.' }); return null; }
  const run = await db.query.runs.findFirst({ where: eq(runs.id, request.params.id) });
  if (!run) { await reply.status(404).send({ error: 'Run not found.' }); return null; }
  if (run.userId !== user.id) { await reply.status(403).send({ error: 'Forbidden.' }); return null; }
  if (run.status !== 'TRANSITION') {
    await reply.status(409).send({ error: `Pub draft is only available during TRANSITION. Current status: "${run.status}".` });
    return null;
  }
  return { run, user };
}

// ---------------------------------------------------------------------------
// Plugin
// ---------------------------------------------------------------------------

interface PubDraftParams {
  id: string; // run UUID
}

export async function pubDraftPlugin(app: FastifyInstance): Promise<void> {
  app.get<{ Params: PubDraftParams }>(
    '/runs/:id/pub-draft',
    { preHandler: [requireClerkAuth] },
    async (
      request: FastifyRequest<{ Params: PubDraftParams }>,
      reply: FastifyReply,
    ): Promise<void> => {
      const loaded = await loadRunAtPub(request, reply);
      if (!loaded) return;
      const { run, user } = loaded;
      const runId = run.id;
      const ctx = await loadPubContext(run, user);

      // ── Saved draft: return it (plus any late guaranteed unlocks) ──────────
      if (run.pubDraft) {
        const late = ctx.guaranteedCrew.map((c) => c.id).filter((id) => !run.pubDraft!.crewIds.includes(id));
        if (late.length === 0 && ctx.guaranteedIds.size === 0) {
          return reply.send({ draft: toResponse(ctx, run.pubDraft), ...roundState(run, run.pubDraft) });
        }
        const merged: StoredPubDraft = {
          ...run.pubDraft,
          crewIds:       [...run.pubDraft.crewIds, ...late],
          guaranteedIds: [...run.pubDraft.guaranteedIds, ...late],
        };
        await db
          .update(runs)
          .set({ pubDraft: merged, guaranteedPubDraftIds: ctx.queuedIds })
          .where(eq(runs.id, runId));
        return reply.send({ draft: toResponse(ctx, merged), ...roundState(run, merged) });
      }

      // ── Build a new draft ─────────────────────────────────────────────────
      // Guaranteed crew always expand the draft if they exceed the normal size.
      const draftSize = Math.max(ctx.normalSize, ctx.guaranteedCrew.length);
      const fill      = drawFill(ctx, Math.max(0, draftSize - ctx.guaranteedCrew.length));
      const newDraft: StoredPubDraft = {
        crewIds:       [...ctx.guaranteedCrew.map((c) => c.id), ...fill.ids],
        guaranteedIds: ctx.guaranteedCrew.map((c) => c.id),
        ...(fill.synergyId !== null ? { synergyId: fill.synergyId } : {}),
      };

      // ── Save it (first writer wins) and clear guaranteedPubDraftIds ───────
      // Conditional on pub_draft IS NULL so two simultaneous first loads can't
      // save different drafts; the loser returns the winner's draft.
      const saved = await db
        .update(runs)
        .set({ pubDraft: newDraft, guaranteedPubDraftIds: ctx.queuedIds })
        .where(and(eq(runs.id, runId), isNull(runs.pubDraft)))
        .returning({ pubDraft: runs.pubDraft });

      const draft = saved[0]?.pubDraft
        ?? (await db.query.runs.findFirst({ where: eq(runs.id, runId) }))?.pubDraft
        ?? newDraft;

      return reply.send({ draft: toResponse(ctx, draft), ...roundState(run, draft) });
    },
  );

  // ── FB-043: Buy Another Round — a paid re-draw of the draft ───────────────
  app.post<{ Params: PubDraftParams }>(
    '/runs/:id/pub-draft/round',
    { preHandler: [requireClerkAuth] },
    async (
      request: FastifyRequest<{ Params: PubDraftParams }>,
      reply: FastifyReply,
    ): Promise<void> => {
      const loaded = await loadRunAtPub(request, reply);
      if (!loaded) return;
      const { run, user } = loaded;
      if (!run.pubDraft) {
        return reply.status(409).send({ error: 'No draft yet — open the pub first.' });
      }
      const rounds = run.pubDraft.rounds ?? 0;
      const price  = getRoundPriceCents(run.currentMarkerIndex, rounds);
      if (price === null) {
        return reply.status(422).send({
          error: isOpeningPub(run.currentMarkerIndex)
            ? 'No rounds at the opening pub.'
            : 'The bar is closed — no more rounds this visit.',
        });
      }
      // Keep enough to bet the next table: a round never leaves you below its minimum.
      if (run.bankrollCents - price < getMinBet(run.currentMarkerIndex)) {
        return reply.status(422).send({ error: 'You need to keep enough for the next table.' });
      }

      const ctx = await loadPubContext(run, user);
      // The guaranteed cards stay put; the rest re-draw (the synergy card too).
      const kept = run.pubDraft.guaranteedIds.filter((id) => run.pubDraft!.crewIds.includes(id));
      const fill = drawFill(ctx, Math.max(0, run.pubDraft.crewIds.length - kept.length));
      const newDraft: StoredPubDraft = {
        crewIds:       [...kept, ...fill.ids],
        guaranteedIds: kept,
        rounds:        rounds + 1,
        ...(fill.synergyId !== null ? { synergyId: fill.synergyId } : {}),
        // A round re-draws the cards, not the visit: the Cannibal's meal stands.
        ...(run.pubDraft.fed === true ? { fed: true } : {}),
      };
      const bankrollCents = run.bankrollCents - price;

      // Optimistic lock: two quick taps can't buy one round twice.
      const updated = await db
        .update(runs)
        .set({ pubDraft: newDraft, bankrollCents, updatedAt: new Date() })
        .where(and(eq(runs.id, run.id), eq(runs.updatedAt, run.updatedAt)))
        .returning({ id: runs.id });
      if (!updated[0]) {
        return reply.status(409).send({ error: 'Conflict: run was modified by another request. Please retry.' });
      }
      return reply.send({
        draft: toResponse(ctx, newDraft),
        ...roundState(run, newDraft),
        bankrollCents,
        priceCents: price,
      });
    },
  );
}

function toDraftEntry(
  c: CrewDef,
  hireCostCents: number,
): Omit<PubDraftEntry, 'isGuaranteed' | 'isSynergy' | 'worksWith' | 'knownWith'> {
  return {
    id:                  c.id,
    name:                c.name,
    abilityCategory:     c.abilityCategory,
    cooldownType:        c.cooldownType,
    hireCostCents,
    visualId:            c.visualId,
    rarity:              c.rarity,
    briefDescription:    c.briefDescription,
    detailedDescription: c.detailedDescription,
    unlockDescription:   c.unlockDescription,
  };
}
