// =============================================================================
// CREW: THE BAIL BONDSMAN (FB-043 — survival Legendaries, 2026-10-19) — PARKED (cut after the sim; see PARKED_IDS)
// packages/shared/src/crew/bailBondsman.ts
//
// Category:  TABLE · Legendary · Floor 6+ (the rarity gate holds Legendaries to Floor 7)
// Ability:   Passive. When a shooter would be lost, post bail — 1× the max bet,
//            doubling with each bail in the same marker — and keep them. Money
//            becomes survival. "You're out. Don't skip town."
// Cooldown:  none
//
// Never fires in the cascade: the server posts bail after the roll settles
// (it needs the bankroll) via `postBail`. Bail is posted only when it still
// leaves the next minimum bet. Memory: `bailMarker` (the marker of the last
// bail) and `bails` (how many there).
// =============================================================================

import type { CrewMember, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { memNum, runCrew, type StoredSlotLike } from './rail.js';
import { BAIL_BONDSMAN_ID } from './ids.js';
import { RAIL_CREW_TUNING } from './tuning.js';

export const bailBondsman: CrewMember = {
  id:               BAIL_BONDSMAN_ID,
  name:             'The Bail Bondsman',
  abilityCategory:  'TABLE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'bail_bondsman',
  rarity:           'Legendary',
  minFloor:         6,

  trigger(_ctx: TurnContext): boolean {
    // Passive — the server posts bail after the roll (postBail).
    return false;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    return { context: ctx, newCooldown: 0 };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};

/**
 * A shooter is about to be lost: does a Bail Bondsman on the active rail (not
 * benched) post bail? Bail = bailMult × maxBet × growth^(bails this marker),
 * rounded to the dollar; posted only if the bankroll still covers `minBetCents`
 * after it. Returns the cost and the slots with the bondsman's count updated.
 */
export function postBail<T extends StoredSlotLike>(
  slots:          readonly (T | null)[],
  unlockedSlots:  number,
  benched:        ReadonlySet<number>,
  markerIndex:    number,
  maxBetCents:    number,
  bankrollCents:  number,
  minBetCents:    number,
  /** Shooters left before this loss (the last-shooter-only variant). */
  shootersLeft:   number = 2,
): { posted: false } | { posted: true; costCents: number; slot: number; slots: (StoredSlotLike | null)[] } {
  const slot = slots.findIndex((s, i) => i < unlockedSlots && s !== null && s.crewId === BAIL_BONDSMAN_ID && !benched.has(i));
  const me = slot >= 0 ? slots[slot] : null;
  if (me == null) return { posted: false };
  const { bailMult, growth, lastShooterOnly } = RAIL_CREW_TUNING.bailBondsman;
  const bails = memNum(me.memory, 'bailMarker') === markerIndex + 1 ? memNum(me.memory, 'bails') : 0;
  if (lastShooterOnly && (shootersLeft > 1 || bails > 0)) return { posted: false };
  const costCents = Math.max(100, Math.round(bailMult * maxBetCents * growth ** bails / 100) * 100);
  if (bankrollCents - costCents < minBetCents) return { posted: false };
  const out: (StoredSlotLike | null)[] = slots.map((s) => (s === null ? null : { ...s }));
  // bailMarker is stored +1 so 0 / absent means "never".
  out[slot] = { ...me, memory: { ...(me.memory ?? {}), bailMarker: markerIndex + 1, bails: bails + 1 } };
  return { posted: true, costCents, slot, slots: out };
}
