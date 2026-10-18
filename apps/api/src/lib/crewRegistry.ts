// =============================================================================
// BATTLECRAPS — CREW REGISTRY
// apps/api/src/lib/crewRegistry.ts
//
// Maps crew IDs to their full CrewMember implementations (which include the
// execute() function that cannot be persisted to the database).
//
// The `runs.crew_slots` JSONB column stores only { crewId, cooldownState }.
// Before a roll, the API hydrates those stored slots into live CrewMember
// objects using this registry, injecting the saved cooldownState so the
// cascade runs with the correct per-roll/per-shooter counters.
// =============================================================================

import type { CrewMember, CrewMemory } from '@battlecraps/shared';
import { allCrewTemplates } from '@battlecraps/shared';

/**
 * Every crew member, keyed by their numeric ID.
 * IDs 1–15: original crew (require unlock). IDs 16–30: Starter crew.
 * IDs 31–52: FB-043 rail crew — hydratable (dev runs, tests) but not seeded or
 * drafted until FB-043 Phase 4/6.
 */
const CREW_REGISTRY = new Map<number, CrewMember>(allCrewTemplates().map((m) => [m.id, m]));

// ---------------------------------------------------------------------------
// Hydration helper
// ---------------------------------------------------------------------------

/**
 * Reconstructs a live CrewMember from a stored { crewId, cooldownState } pair.
 *
 * Returns a new object that spreads the canonical crew definition and overwrites
 * cooldownState with the persisted value — preserving the correct per-roll or
 * per-shooter counter without mutating the singleton in the registry.
 *
 * @throws If the crewId is not found in the registry (data integrity error).
 */
export function hydrateCrewMember(crewId: number, cooldownState: number, memory?: CrewMemory): CrewMember {
  const template = CREW_REGISTRY.get(crewId);
  if (template === undefined) {
    throw new Error(`crewRegistry: unknown crew ID ${crewId}. Is this crew registered?`);
  }
  // Spread the immutable template and inject the live cooldown state.
  // Object.assign preserves the execute() method reference cleanly.
  return Object.assign(Object.create(Object.getPrototypeOf(template)) as CrewMember, template, {
    cooldownState,
    // FB-043: the crew member's own state (absent = empty).
    ...(memory !== undefined && Object.keys(memory).length > 0 ? { memory } : {}),
  });
}

/** Looks up a crew member template by ID without modifying cooldownState. */
export function getCrewById(crewId: number): CrewMember | undefined {
  return CREW_REGISTRY.get(crewId);
}
