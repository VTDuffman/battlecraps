// =============================================================================
// BATTLECRAPS — GET /crew-roster
// apps/api/src/routes/crewRoster.ts
//
// Returns the full 52-crew roster (FB-043 added 31–52) with unlock status for the
// authenticated user — and (FB-043 Phase 7) the player's Combo Book.
//
// A crew member is available if:
//   - crewDefinitions.isStarterRoster === true  (IDs 16–30), OR
//   - crewDefinitions.id ∈ users.unlockedCrewIds
//
// For cross-run cumulative unlocks (IDs 5 and 8), unlockProgress and
// unlockThreshold are included so the client can render a progress bar.
// All other crew return null for those fields.
//
// Sort order: Starter first, then by rarity tier (Common → Legendary), then by ID.
// =============================================================================

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { db } from '../db/client.js';
import { crewDefinitions, type DiscoveredCombo } from '../db/schema.js';
import { COMBOS } from '@battlecraps/shared';
import { RAIL_UNLOCK_THRESHOLDS } from '../lib/railUnlocks.js';
import { requireClerkAuth } from '../lib/clerkAuth.js';
import { resolveUserByClerkId } from '../lib/resolveUser.js';

// ---------------------------------------------------------------------------
// Rarity sort order
// ---------------------------------------------------------------------------

const RARITY_ORDER: Record<string, number> = {
  Starter:   0,
  Common:    1,
  Uncommon:  2,
  Rare:      3,
  Epic:      4,
  Legendary: 5,
};

// ---------------------------------------------------------------------------
// Cross-run cumulative unlock thresholds (IDs with progress tracking)
// ---------------------------------------------------------------------------

const UNLOCK_THRESHOLDS: Record<number, number> = {
  5: 8,   // Floor Walker: 8 seven-outs across all runs
  8: 10,  // Shark: 10 point hits across all runs
  // FB-043 Phase 8: the Understudy (Mimic fires), the Anchor (every seat fired),
  // the Ringleader (combos discovered), the Martyr (Lefty's saves).
  ...RAIL_UNLOCK_THRESHOLDS,
};

// ---------------------------------------------------------------------------
// Response type
// ---------------------------------------------------------------------------

export interface CrewRosterEntry {
  id:                  number;
  name:                string;
  abilityCategory:     string;
  cooldownType:        string;
  visualId:            string;
  rarity:              string;
  briefDescription:    string | null;
  detailedDescription: string | null;
  unlockDescription:   string;
  unlockQuote:         string | null;
  isAvailable:         boolean;
  unlockProgress:      number | null;
  unlockThreshold:     number | null;
}

/**
 * FB-043 Phase 7: one Combo Book entry, as this player may see it. Before it's
 * discovered only the riddle is sent (a secret hides its name too) — the
 * pieces and what it does never reach the client until it's found.
 */
export interface ComboBookEntry {
  id:          string;
  secret:      boolean;
  name:        string | null;
  riddle:      string;
  discovered:  boolean;
  what:        string | null;
  pieces:      number[] | null;
  at:          string | null;
  markerIndex: number | null;
  bestCents:   number | null;
}

// ---------------------------------------------------------------------------
// Plugin
// ---------------------------------------------------------------------------

export async function crewRosterPlugin(app: FastifyInstance): Promise<void> {
  app.get(
    '/crew-roster',
    { preHandler: [requireClerkAuth] },
    async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<void> => {
      // ── 0. Auth guard ──────────────────────────────────────────────────────
      const user = await resolveUserByClerkId(request.clerkId);
      if (!user) {
        return reply.status(401).send({ error: 'User not found — please re-sign in.' });
      }

      const unlockedSet     = new Set(user.unlockedCrewIds);
      const unlockProgress  = user.unlockProgress;

      // ── 1. Load all crew definitions ───────────────────────────────────────
      const allCrew = await db.select().from(crewDefinitions);

      // ── 2. Build roster entries ────────────────────────────────────────────
      const roster: CrewRosterEntry[] = allCrew.map((crew) => {
        const isAvailable = crew.isStarterRoster || unlockedSet.has(crew.id);

        const threshold = UNLOCK_THRESHOLDS[crew.id] ?? null;
        const progress  = threshold !== null
          ? (unlockProgress[crew.id] ?? 0)
          : null;

        return {
          id:                  crew.id,
          name:                crew.name,
          abilityCategory:     crew.abilityCategory,
          cooldownType:        crew.cooldownType,
          visualId:            crew.visualId,
          rarity:              crew.rarity,
          briefDescription:    crew.briefDescription,
          detailedDescription: crew.detailedDescription,
          unlockDescription:   crew.unlockDescription,
          unlockQuote:         crew.unlockQuote,
          isAvailable,
          unlockProgress:      progress,
          unlockThreshold:     threshold,
        };
      });

      // ── 3. Sort: Starter first, then rarity tier order, then by ID ─────────
      roster.sort((a, b) => {
        const rarityDiff =
          (RARITY_ORDER[a.rarity] ?? 99) - (RARITY_ORDER[b.rarity] ?? 99);
        if (rarityDiff !== 0) return rarityDiff;
        return a.id - b.id;
      });

      // ── 4. FB-043 Phase 7: the Combo Book ──────────────────────────────────
      const found = (user.discoveredCombos ?? {}) as Record<string, DiscoveredCombo>;
      const combos: ComboBookEntry[] = COMBOS.map((c) => {
        const d = found[c.id];
        return {
          id:          c.id,
          secret:      c.secret,
          name:        c.secret && d === undefined ? null : c.name,
          riddle:      c.riddle,
          discovered:  d !== undefined,
          what:        d !== undefined ? c.what : null,
          pieces:      d !== undefined ? [...c.pieces] : null,
          at:          d?.at ?? null,
          markerIndex: d?.markerIndex ?? null,
          bestCents:   d?.bestCents ?? null,
        };
      });

      return reply.send({ roster, combos });
    },
  );
}
