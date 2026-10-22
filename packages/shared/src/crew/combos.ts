// =============================================================================
// THE COMBO BOOK (FB-043 Phase 7)
// packages/shared/src/crew/combos.ts
//
// The 14 entries of the Combo Book — 11 named combos and 3 secrets — with the
// signature that discovers each one on a real roll, and the pairings record
// behind NEW LINK and the pub's "WORKS WITH" names.
//
// The signatures are the Phase 3 sim's (scripts/sim/crew-synergy-sim.mjs, the
// per-roll instrumentation), so the sim's combo rates and the game agree. The
// server runs `detectCombos` after every roll; discoveries are per player,
// permanent, and never recorded from dev runs.
// =============================================================================

import type { CascadeEvent } from '../cascade.js';
import type { CrewMemory, SlotEffect, TurnContext } from '../types.js';
import { describeChain } from './chain.js';
import { getCrewTemplate } from './registry.js';
import { memList } from './rail.js';
import {
  ALCHEMIST_ID, ANCHOR_ID, APPRENTICE_ID, ARSONIST_ID, BODYGUARD_ID, CANNIBAL_ID, FENCE_ID, HYPE_MAN_ID,
  INSOMNIAC_ID, LONER_ID, LUCKY_CHARM_CREW_ID, MARTYR_ID, MIDDLE_CHILD_ID, MIMIC_CREW_ID, PALINDROME_ID,
  RINGLEADER_ID, SCAPEGOAT_ID, UNDERSTUDY_ID, WINGMAN_ID,
} from './ids.js';

const WHALE_ID = 9;
const BOOKKEEPER_ID = 28;
const PRESSURE_COOKER_ID = 29;

export type ComboId =
  | 'feedback' | 'bank' | 'burn' | 'fallguy' | 'longshift' | 'graduate'
  | 'mirrorhall' | 'lonewolf' | 'glutton' | 'circus' | 'fullhouse'
  | 'twowhales' | 'homegrown' | 'lastrites';

export interface ComboDef {
  readonly id:      ComboId;
  readonly name:    string;
  /** Shown before it's discovered (a secret shows only this, under "???"). */
  readonly riddle:  string;
  /** What it does — shown once discovered. */
  readonly what:    string;
  /** The crew it's built from (portraits in the book once discovered). */
  readonly pieces:  readonly number[];
  /** Hidden entry: no name until discovered. */
  readonly secret:  boolean;
}

/** The Combo Book, in book order. */
export const COMBOS: readonly ComboDef[] = [
  { id: 'feedback', name: 'The Feedback Loop', secret: false, pieces: [WINGMAN_ID, HYPE_MAN_ID],
    riddle: 'Some crew only listen to whoever sits on their left.',
    what: 'Hype → cash → Hype → cash: three links in one roll, each set off by the crew to their left. Swap two seats and it dies.' },
  { id: 'bank', name: 'The Bank', secret: false, pieces: [FENCE_ID],
    riddle: 'Hype is worth more cashed than kept.',
    what: 'Build Hype and let the Fence cash 1.0× or more of it in one roll — banked, where no reset or bleed can touch it.' },
  { id: 'burn', name: 'Burn It Down', secret: false, pieces: [ARSONIST_ID, LUCKY_CHARM_CREW_ID],
    riddle: 'The worst roll at the table can be the setup.',
    what: 'Seven out on big Hype and the Arsonist carries it — ×2 or more — into your next win.' },
  { id: 'fallguy', name: 'The Fall Guy', secret: false, pieces: [SCAPEGOAT_ID, BODYGUARD_ID],
    riddle: 'Somebody has to take the charm.',
    what: 'In Mme. Le Prix\'s room the charm always lands on the Scapegoat — paid hazard pay 3 times in one fight while the rest of the rail runs clean.' },
  { id: 'longshift', name: 'The Long Shift', secret: false, pieces: [INSOMNIAC_ID, PRESSURE_COOKER_ID, BOOKKEEPER_ID],
    riddle: 'Some nights every blank counts twice.',
    what: 'With the Insomniac awake every blank counts twice — the Pressure Cooker releases after three blanks instead of five.' },
  { id: 'graduate', name: 'The Graduate', secret: false, pieces: [APPRENTICE_ID],
    riddle: 'Watch someone long enough and you become them.',
    what: 'Fifteen fires of the crew on their left and the Apprentice graduates — now there are two of them.' },
  { id: 'mirrorhall', name: 'The Mirror Hall', secret: false, pieces: [UNDERSTUDY_ID, MIMIC_CREW_ID, MIDDLE_CHILD_ID],
    riddle: 'One trick, seen three times.',
    what: 'Copies of copies: one crew member\'s ability lands three or more times in a single roll.' },
  { id: 'lonewolf', name: 'The Lone Wolf', secret: false, pieces: [LONER_ID],
    riddle: 'Sometimes the best hire is nobody.',
    what: 'Leave three seats empty and the Loner pays ×3.38 or more on a win.' },
  { id: 'glutton', name: 'The Glutton', secret: false, pieces: [CANNIBAL_ID],
    riddle: 'You are what you eat. Twice.',
    what: 'A Cannibal carrying two meals or more fires them all at once, at ×1.5 each.' },
  { id: 'circus', name: 'The Circus', secret: false, pieces: [RINGLEADER_ID],
    riddle: 'On the right roll, everybody\'s on.',
    what: 'The Ringleader forces four or more crew to fire on one Point Hit.' },
  { id: 'fullhouse', name: 'Full House', secret: false, pieces: [ANCHOR_ID],
    riddle: 'Everyone pulls, and the last seat counts them.',
    what: 'Five crew on the rail and the Anchor in the last seat, paying for everyone who fired.' },
  { id: 'twowhales', name: 'Two Whales', secret: true, pieces: [APPRENTICE_ID, WHALE_ID],
    riddle: 'The biggest fish, twice, in one small pond.',
    what: 'An Apprentice who studied the Whale until they became one: two Whales on one rail.' },
  { id: 'homegrown', name: 'Home-Grown', secret: true, pieces: [PALINDROME_ID],
    riddle: 'Symmetry, from the ones who were here first.',
    what: 'The Palindrome pays on a rail built only from Starter crew.' },
  { id: 'lastrites', name: 'Last Rites', secret: true, pieces: [MARTYR_ID],
    riddle: 'Someone stays behind so the last one can go on.',
    what: 'The Martyr saves your last shooter in a boss fight.' },
];

export const COMBO_COUNT = COMBOS.length;

export function getCombo(id: string): ComboDef | undefined {
  return COMBOS.find((c) => c.id === id);
}

// ---------------------------------------------------------------------------
// Detection — one roll
// ---------------------------------------------------------------------------

type SlotLike = { readonly crewId: number; readonly memory?: CrewMemory } | null;

export interface ComboRollInput {
  /** The turn as the cascade began (gains are read against it). */
  readonly initial:       TurnContext;
  /** The turn after the cascade. */
  readonly final:         TurnContext;
  readonly events:        readonly CascadeEvent[];
  /** The crew as they sat for the roll (memory as it was). */
  readonly crewBefore:    readonly SlotLike[];
  /** The crew after the roll's rail changes. */
  readonly crewAfter:     readonly SlotLike[];
  readonly slotEffects:   readonly SlotEffect[];
  /** How many times this roll's blank counts (2 with the Insomniac). */
  readonly blankTicks:    number;
  /** Mme. Le Prix's charm is in force this roll. */
  readonly charmInForce:  boolean;
  /** The Scapegoat's hazard pays so far this fight (the Fall Guy's count). */
  readonly hazardSoFar:   number;
  /** This roll is in a boss fight. */
  readonly bossFight:     boolean;
  /** Shooters left before the roll. */
  readonly shootersBefore: number;
}

export interface ComboRollResult {
  /** The combos this roll's signature matched (each at most once). */
  readonly combos: ComboId[];
  /** The Fall Guy's count after this roll (carry it through the fight). */
  readonly hazard: number;
}

interface Gains { hype: number; cash: number; mults: number[] }

/** What each event added, read in order from the starting turn (the sim's eventGains). */
function eventGains(initial: TurnContext, events: readonly CascadeEvent[]): Gains[] {
  let hype = initial.hype;
  let add  = initial.additives;
  let mlen = initial.multipliers.length;
  return events.map((e) => {
    const d = e.contextDelta;
    const g: Gains = { hype: 0, cash: 0, mults: [] };
    if (d.hype !== undefined) { g.hype = d.hype - hype; hype = d.hype; }
    if (d.additives !== undefined) { g.cash = d.additives - add; add = d.additives; }
    if (d.multipliers !== undefined) { g.mults = d.multipliers.slice(mlen); mlen = d.multipliers.length; }
    return g;
  });
}

const isStarter = (crewId: number): boolean => getCrewTemplate(crewId)?.rarity === 'Starter';

/** The combos one roll discovers (or re-fires). Pure. */
export function detectCombos(r: ComboRollInput): ComboRollResult {
  const found = new Set<ComboId>();
  const gains = eventGains(r.initial, r.events);
  let causedLinks = 0;
  let forced = 0;
  let hazard = r.hazardSoFar;
  const srcCount = new Map<number, number>();
  const bump = (slot: number): void => { srcCount.set(slot, (srcCount.get(slot) ?? 0) + 1); };
  const seatedAfter = r.crewAfter.filter((s) => s !== null).length;

  r.events.forEach((e, i) => {
    const g = gains[i] ?? { hype: 0, cash: 0, mults: [] };
    if (e.causeSlot !== undefined && e.causeSlot === e.slotIndex - 1) causedLinks++;
    if (e.forced === true) forced++;
    if (e.copyOfSlot === undefined) bump(e.slotIndex);
    for (const s of e.copyOfSlots ?? (e.copyOfSlot !== undefined ? [e.copyOfSlot] : [])) bump(s);

    if (e.crewId === FENCE_ID && g.hype <= -1.0 + 1e-9) found.add('bank');
    if (e.crewId === ARSONIST_ID && g.mults.some((x) => x >= 2 - 1e-9)) found.add('burn');
    if (e.crewId === LONER_ID && g.mults.some((x) => x >= 3.375 - 1e-9)) found.add('lonewolf');
    if (e.crewId === CANNIBAL_ID && memList(r.crewBefore[e.slotIndex]?.memory, 'eaten').length >= 2) found.add('glutton');
    if (e.crewId === ANCHOR_ID && seatedAfter >= 5) found.add('fullhouse');
    // The Insomniac's double tick released it (three blanks instead of five). (The sim's
    // first cut wanted a streak of exactly 3 — with the Insomniac seated the streak
    // runs 0 → 2 → 4, so that almost never happened.)
    if (e.crewId === PRESSURE_COOKER_ID && r.blankTicks === 2) found.add('longshift');
    if (e.crewId === SCAPEGOAT_ID && e.signal === 'HAZARD_PAY' && r.charmInForce) hazard++;
    if (e.crewId === PALINDROME_ID && g.mults.some((x) => x >= 2 - 1e-9) &&
        r.crewBefore.every((s) => s === null || s.crewId === PALINDROME_ID || isStarter(s.crewId))) found.add('homegrown');
  });

  if (causedLinks >= 3) found.add('feedback');
  if (forced >= 4) found.add('circus');
  if ([...srcCount.values()].some((k) => k >= 3)) found.add('mirrorhall');
  if (r.charmInForce && hazard >= 3) found.add('fallguy');

  for (const fx of r.slotEffects) {
    if (fx.becomes === undefined || fx.becomes === null || r.crewBefore[fx.slot]?.crewId !== APPRENTICE_ID) continue;
    found.add('graduate');
    // Two Whales comes through the Apprentice — hiring a second Whale doesn't count.
    if (fx.becomes === WHALE_ID && r.crewAfter.filter((s) => s?.crewId === WHALE_ID).length >= 2) found.add('twowhales');
  }
  if (r.final.flags.martyrSaved === true && r.bossFight && r.shootersBefore === 1) found.add('lastrites');

  return { combos: COMBOS.map((c) => c.id).filter((id) => found.has(id)), hazard };
}

// ---------------------------------------------------------------------------
// Pairings — two crew members seen playing off each other
// ---------------------------------------------------------------------------

/** One key per unordered pair of crew IDs ("31-11" and "11-31" are one pairing). */
export function pairKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export interface FiredPairing {
  /** The event (index in the roll's events) whose link this is. */
  readonly index: number;
  readonly key:   string;
}

/**
 * The pairings a roll's chain links show — each link (a neighbour's reaction,
 * an echo, a copy, a feed, a forced fire) pairs the firing crew member with the
 * one(s) it came from. A crew member never pairs with themself.
 */
export function pairingsFired(
  events: readonly CascadeEvent[],
  crewAt: (slot: number) => number | null,
): FiredPairing[] {
  const steps = describeChain(events, { crewAt });
  const out: FiredPairing[] = [];
  steps.forEach((s, i) => {
    const e = events[i];
    if (e === undefined || s.kind === null) return;
    for (const seat of s.from) {
      const other = crewAt(seat);
      if (other === null || other === e.crewId) continue;
      out.push({ index: i, key: pairKey(e.crewId, other) });
    }
  });
  return out;
}
