// =============================================================================
// THE CHAIN ON THE RAIL (FB-043 Phase 5)
// packages/shared/src/crew/chain.ts
//
// Reads a roll's cascade events as a chain: for each fire, where its link came
// from (the spark the rail draws), what kind of link it is, how deep it sits
// (the link note rises with it), which chain it belongs to, whether it barks,
// and how long its flash holds. Pure — the client annotates its cascade queue
// with it; the server will read the same links for the Combo Book (Phase 7).
//
// Links:
//   cause  — the crew member reacted to a neighbour (`causeSlot`: the Wingman,
//            the Hype Man).
//   echo   — a re-fire of another slot (the Roadie).
//   copy   — another slot's ability run from this seat (the Understudy, the
//            Mimic, the Middle Child — who copies two).
//   forced — the Ringleader made them fire.
//   feed   — a converter took what earlier fires made (the Fence cashes the
//            Hype, the Alchemist turns the crew cash into a multiplier).
// =============================================================================

import { ALCHEMIST_ID, ARSONIST_ID, FENCE_ID, RETRIGGER_IDS, RINGLEADER_ID } from './ids.js';

export type ChainLinkKind = 'cause' | 'echo' | 'copy' | 'forced' | 'feed';

/** The parts of a CascadeEvent the chain reads. */
export interface ChainEventLike {
  readonly slotIndex:    number;
  readonly crewId:       number;
  readonly contextDelta: { readonly hype?: number; readonly additives?: number };
  readonly causeSlot?:   number;
  readonly copyOfSlot?:  number;
  readonly copyOfSlots?: readonly number[];
  readonly forced?:      boolean;
  readonly benched?:     boolean;
}

export interface ChainStep {
  /** The seats the spark comes from (empty: not a link). */
  readonly from:      readonly number[];
  readonly kind:      ChainLinkKind | null;
  /** 0 for a fire nothing led to; otherwise 1 + the step of the fire it came from. */
  readonly step:      number;
  /** Which chain of the roll this fire belongs to (0, 1, …; a lone fire is its own). */
  readonly chain:     number;
  /** How many fires are in that chain. */
  readonly chainSize: number;
  /** Whether this fire barks (a long chain keeps only its first and last). */
  readonly bark:      boolean;
  /** How long this fire's portrait flash holds (deep links run quicker). */
  readonly flashMs:   number;
}

/** A chain this long or longer keeps only its first and last barks. */
export const CHAIN_BARK_THIN_AT = 3;
/** The portrait flash: the classic length, then quicker deeper in a chain. */
export const FLASH_MS = 600;
const FLASH_MS_BY_STEP: readonly number[] = [FLASH_MS, FLASH_MS, 480, 400];
const FLASH_MS_MIN = 340;

export interface DescribeChainOptions {
  /** The crew ID in a seat (finds the Ringleader for forced fires). */
  readonly crewAt?: (slot: number) => number | null;
}

/** The roll's fires, read as chains — one ChainStep per event, same order. */
export function describeChain(
  events: readonly ChainEventLike[],
  options: DescribeChainOptions = {},
): ChainStep[] {
  const ringleaderSeat = findRingleader(events, options.crewAt);

  // Per event: the link, and the earlier events it hangs off.
  const links = events.map((e, j) => linkOf(e, j, events, ringleaderSeat));

  // Steps: a fire sits one deeper than the deepest fire it came from.
  const steps: number[] = [];
  links.forEach((l) => {
    if (l.kind === null) { steps.push(0); return; }
    const parentDepth = Math.max(0, ...l.parents.map((p) => steps[p] ?? 0));
    steps.push(parentDepth + 1);
  });

  // Chains: fires joined by links (union-find over the parent edges).
  const parent = events.map((_, i) => i);
  const find = (i: number): number => {
    let r = i;
    while (parent[r] !== r) r = parent[r]!;
    while (parent[i] !== r) { const n = parent[i]!; parent[i] = r; i = n; }
    return r;
  };
  links.forEach((l, j) => l.parents.forEach((p) => { parent[find(j)] = find(p); }));

  const roots = events.map((_, i) => find(i));
  const chainIds = new Map<number, number>();
  const members = new Map<number, number[]>();
  roots.forEach((r, i) => {
    if (!chainIds.has(r)) chainIds.set(r, chainIds.size);
    const list = members.get(r) ?? [];
    list.push(i);
    members.set(r, list);
  });

  return events.map((_, i) => {
    const root  = roots[i]!;
    const group = members.get(root) ?? [i];
    const size  = group.length;
    const step  = steps[i] ?? 0;
    const link  = links[i]!;
    const bark  = size < CHAIN_BARK_THIN_AT || i === group[0] || i === group[group.length - 1];
    return {
      from:      link.from,
      kind:      link.kind,
      step,
      chain:     chainIds.get(root) ?? 0,
      chainSize: size,
      bark,
      flashMs:   FLASH_MS_BY_STEP[step] ?? FLASH_MS_MIN,
    };
  });
}

interface Link {
  readonly from:    readonly number[];
  readonly kind:    ChainLinkKind | null;
  /** Indexes of earlier events this one hangs off. */
  readonly parents: readonly number[];
}

const NO_LINK: Link = { from: [], kind: null, parents: [] };

function linkOf(e: ChainEventLike, j: number, events: readonly ChainEventLike[], ringleaderSeat: number | null): Link {
  if (e.benched === true) return NO_LINK;

  // The latest earlier fire from a seat (a link to a seat that hasn't fired yet
  // still draws a spark — the Understudy copies first — but hangs off nothing).
  const lastFrom = (seat: number): number[] => {
    for (let i = j - 1; i >= 0; i--) if (events[i]!.slotIndex === seat) return [i];
    return [];
  };
  const fromSeats = (kind: ChainLinkKind, seats: readonly number[]): Link => {
    const from = [...new Set(seats)].filter((s) => s !== e.slotIndex);
    return from.length === 0 ? NO_LINK : { from, kind, parents: from.flatMap(lastFrom) };
  };

  if (e.copyOfSlots !== undefined && e.copyOfSlots.length > 1) return fromSeats('copy', e.copyOfSlots);
  if (e.copyOfSlot !== undefined) {
    return fromSeats(RETRIGGER_IDS.has(e.crewId) ? 'echo' : 'copy', [e.copyOfSlot]);
  }
  if (e.causeSlot !== undefined) return fromSeats('cause', [e.causeSlot]);
  if (e.forced === true && ringleaderSeat !== null) return fromSeats('forced', [ringleaderSeat]);

  // Converters feed on what came before them this roll.
  if (e.crewId === FENCE_ID) {
    for (let i = j - 1; i >= 0; i--) {
      const p = events[i]!;
      if (p.contextDelta.hype !== undefined && p.crewId !== FENCE_ID && p.crewId !== ARSONIST_ID && p.benched !== true) {
        return p.slotIndex === e.slotIndex ? NO_LINK : { from: [p.slotIndex], kind: 'feed', parents: [i] };
      }
    }
    return NO_LINK;
  }
  if (e.crewId === ALCHEMIST_ID) {
    const parents: number[] = [];
    for (let i = 0; i < j; i++) {
      const p = events[i]!;
      if (p.contextDelta.additives !== undefined && p.crewId !== ALCHEMIST_ID && p.slotIndex !== e.slotIndex && p.benched !== true) parents.push(i);
    }
    if (parents.length === 0) return NO_LINK;
    return { from: [...new Set(parents.map((i) => events[i]!.slotIndex))], kind: 'feed', parents };
  }
  return NO_LINK;
}

function findRingleader(events: readonly ChainEventLike[], crewAt?: (slot: number) => number | null): number | null {
  const fired = events.find((e) => e.crewId === RINGLEADER_ID);
  if (fired !== undefined) return fired.slotIndex;
  if (crewAt === undefined) return null;
  for (let s = 0; s < 5; s++) if (crewAt(s) === RINGLEADER_ID) return s;
  return null;
}
