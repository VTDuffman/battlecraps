// =============================================================================
// WORKS WITH (FB-043)
// packages/shared/src/crew/synergy.ts
//
// Which crew members play off each other — the relation behind the pub's
// synergy card (one card per draft that works with your rail) and the "works
// with: Holly (slot 2)" hint. Symmetric: A works with B if either feeds on the
// other. Rail-shape and boss-counter crew (the Loner, the Palindrome, the
// Bodyguard, the Scapegoat, the Martyr) feed on no one in particular.
// =============================================================================

import type { CrewMember } from '../types.js';
import { getCrewTemplate } from './registry.js';
import {
  ALCHEMIST_ID, ANCHOR_ID, APPRENTICE_ID, ARSONIST_ID, CANNIBAL_ID, COLLECTOR_ID, FENCE_ID, HYPE_MAN_ID,
  INSOMNIAC_ID, LOAN_SHARK_ID, MIDDLE_CHILD_ID, MIMIC_CREW_ID, RETRIGGER_IDS, RINGLEADER_ID, ROADIE_ID,
  STREAKER_ID, UNCOPYABLE_IDS, UNDERSTUDY_ID, UNFORCED_IDS, UNION_REP_ID, WINGMAN_ID, LUCKY_CHARM_CREW_ID,
  INEDIBLE_IDS, MECHANIC_ID, OLD_PRO_CREW_ID, BODYGUARD_ID, SCAPEGOAT_ID, MARTYR_ID, LONER_ID, PALINDROME_ID,
  GETAWAY_DRIVER_ID, BAIL_BONDSMAN_ID, SAVE_IDS,
} from './ids.js';

/** Crew whose ability adds Hype. */
export const HYPE_GAINER_IDS: ReadonlySet<number> = new Set([10, 11, 12, 15, 16, 19, 20, 21, 22, 26, 27, 29, HYPE_MAN_ID, UNION_REP_ID]);
/** Crew whose ability adds crew cash. */
export const CASH_GAINER_IDS: ReadonlySet<number> = new Set([4, 6, 7, 8, 17, 18, 23, 24, 25, 28, 29, 30, WINGMAN_ID, FENCE_ID, LOAN_SHARK_ID, ANCHOR_ID]);
/** Crew who count rolls (the Insomniac doubles their blanks). */
export const COUNTER_IDS: ReadonlySet<number> = new Set([28, 29, STREAKER_ID]);
/** Crew who fire on a 7-out — what the Getaway Driver needs before them. */
export const SEVEN_OUT_FIRER_IDS: ReadonlySet<number> = new Set([1, 5, 15, 27, 39]);
/** Money engines (cash and multipliers) — what makes bail affordable. */
const MONEY_IDS: ReadonlySet<number> = new Set([...CASH_GAINER_IDS, 9, 38, 41, 43, 45, 48]);

/** Crew who never fire on their own (nothing to copy, count or force). */
const PASSIVE_IDS: ReadonlySet<number> = new Set([MECHANIC_ID, OLD_PRO_CREW_ID, BODYGUARD_ID, SCAPEGOAT_ID, INSOMNIAC_ID, APPRENTICE_ID, LONER_ID, PALINDROME_ID, BAIL_BONDSMAN_ID]);

const active = (b: CrewMember): boolean => !PASSIVE_IDS.has(b.id);
const copyable = (b: CrewMember): boolean => active(b) && !UNCOPYABLE_IDS.has(b.id);

/** What each rail crew member feeds on (A feeds on B). */
const FEEDS_ON: Readonly<Record<number, (b: CrewMember) => boolean>> = {
  [WINGMAN_ID]:      (b) => HYPE_GAINER_IDS.has(b.id),
  [HYPE_MAN_ID]:     (b) => CASH_GAINER_IDS.has(b.id),
  [ROADIE_ID]:       (b) => copyable(b) && b.abilityCategory !== 'DICE' && !RETRIGGER_IDS.has(b.id),
  [UNDERSTUDY_ID]:   copyable,
  [MIDDLE_CHILD_ID]: copyable,
  [MIMIC_CREW_ID]:   (b) => copyable(b) && b.id !== MIMIC_CREW_ID,
  [FENCE_ID]:        (b) => HYPE_GAINER_IDS.has(b.id),
  [ALCHEMIST_ID]:    (b) => CASH_GAINER_IDS.has(b.id),
  [ARSONIST_ID]:     (b) => HYPE_GAINER_IDS.has(b.id) || b.id === LUCKY_CHARM_CREW_ID,
  [LOAN_SHARK_ID]:   (b) => HYPE_GAINER_IDS.has(b.id),
  [COLLECTOR_ID]:    (b) => active(b) && b.id !== COLLECTOR_ID,
  [APPRENTICE_ID]:   (b) => copyable(b),
  [STREAKER_ID]:     (b) => active(b) && b.id !== STREAKER_ID,
  [CANNIBAL_ID]:     (b) => SAVE_IDS.has(b.id) || (b.abilityCategory !== 'DICE' && !INEDIBLE_IDS.has(b.id)),
  [UNION_REP_ID]:    (b) => b.abilityCategory === 'HYPE' && b.id !== UNION_REP_ID,
  [ANCHOR_ID]:       (b) => CASH_GAINER_IDS.has(b.id) && b.id !== ANCHOR_ID,
  [RINGLEADER_ID]:   (b) => SAVE_IDS.has(b.id) || (b.abilityCategory !== 'DICE' && !UNFORCED_IDS.has(b.id)),
  [GETAWAY_DRIVER_ID]: (b) => SEVEN_OUT_FIRER_IDS.has(b.id),
  [BAIL_BONDSMAN_ID]:  (b) => MONEY_IDS.has(b.id),
  [INSOMNIAC_ID]:    (b) => COUNTER_IDS.has(b.id),
};

/** A feeds on B (one direction). */
function feedsOn(a: number, b: number): boolean {
  if (a === b) return false;
  const rule = FEEDS_ON[a];
  const other = getCrewTemplate(b);
  return rule !== undefined && other !== undefined && rule(other);
}

/** A and B play off each other (either way round). */
export function worksWith(a: number, b: number): boolean {
  return feedsOn(a, b) || feedsOn(b, a);
}

/**
 * Where a crew member sits relative to the crew member they feed on (FB-043
 * Phase 7 — the pub's "WORKS WITH: HOLLY · SEAT TO THEIR RIGHT"). Absent: anywhere.
 */
const SEAT_OF: Readonly<Record<number, SeatHint>> = {
  [WINGMAN_ID]:      'right-of',   // reacts to the crew on their left
  [HYPE_MAN_ID]:     'right-of',
  [ROADIE_ID]:       'right-of',   // re-fires their left
  [APPRENTICE_ID]:   'right-of',   // studies their left
  [UNDERSTUDY_ID]:   'left-of',    // copies their right
  [CANNIBAL_ID]:     'left-of',    // eats their right
  [MIDDLE_CHILD_ID]: 'beside',
  [MIMIC_CREW_ID]:   'after',      // copies whoever fired before them
  [FENCE_ID]:        'after',      // cashes the Hype made before them
  [ALCHEMIST_ID]:    'after',      // converts the cash made before them
  [ANCHOR_ID]:       'after',      // the last seat, counting everyone
};

/**
 * Where `candidate` should sit relative to `partner`: right-of / left-of /
 * beside / after (anywhere to their right) / before (anywhere to their left),
 * or null when it doesn't matter.
 */
export type SeatHint = 'right-of' | 'left-of' | 'beside' | 'after' | 'before';
export function seatHint(candidate: number, partner: number): SeatHint | null {
  if (feedsOn(candidate, partner)) return SEAT_OF[candidate] ?? null;
  if (feedsOn(partner, candidate)) {
    const theirs = SEAT_OF[partner];
    if (theirs === undefined) return null;
    const mirror: Record<SeatHint, SeatHint> = { 'right-of': 'left-of', 'left-of': 'right-of', beside: 'beside', after: 'before', before: 'after' };
    return mirror[theirs];
  }
  return null;
}

/** The seated crew a candidate works with (for the pub's hint). */
export function worksWithSeated(candidate: number, seated: readonly (number | null)[]): number[] {
  return seated.filter((id): id is number => id !== null && worksWith(candidate, id));
}

/**
 * The pub's synergy card: from the draftable pool, a crew member who works with
 * someone on your rail (picked with `randomBelow`), or null when nobody does.
 */
export function pickSynergyCard(
  poolIds:     readonly number[],
  seated:      readonly (number | null)[],
  randomBelow: (n: number) => number,
): number | null {
  const fits = poolIds.filter((id) => worksWithSeated(id, seated).length > 0);
  return fits.length === 0 ? null : fits[randomBelow(fits.length)] ?? null;
}

// Rail-shape / boss-counter crew are deliberately absent from FEEDS_ON.
void MARTYR_ID;
