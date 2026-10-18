// =============================================================================
// SHARED CREW REGISTRY (FB-043)
// packages/shared/src/crew/registry.ts
//
// Every crew template by ID, for engine code that has to run a crew member who
// isn't on the rail (the Cannibal's meals) or look up a definition (minFloor in
// the draft). Built lazily: the crew files import this module, so building it
// at load time would read their bindings before they exist (an import cycle).
// =============================================================================

import type { CrewMember } from '../types.js';
import * as ALL_CREW from './index.js';

let byId: Map<number, CrewMember> | null = null;

function registry(): Map<number, CrewMember> {
  if (byId === null) {
    byId = new Map(
      Object.values(ALL_CREW)
        .filter((v): v is CrewMember =>
          typeof v === 'object' && v !== null && 'execute' in v && typeof (v as CrewMember).id === 'number')
        .map((m) => [m.id, m]),
    );
  }
  return byId;
}

/** The crew template with this ID (fresh: no cooldown, no memory), or undefined. */
export function getCrewTemplate(crewId: number): CrewMember | undefined {
  return registry().get(crewId);
}

/** Every crew template, by ID. */
export function allCrewTemplates(): CrewMember[] {
  return [...registry().values()].sort((a, b) => a.id - b.id);
}

/**
 * FB-043: whether a crew member can be drafted at a pub on this floor (1–9).
 * The breaking pieces arrive late (`minFloor`). Unknown IDs aren't gated here.
 */
export function isDraftableOnFloor(crewId: number, floor: number): boolean {
  const m = getCrewTemplate(crewId);
  return m === undefined || floor >= (m.minFloor ?? 1);
}
