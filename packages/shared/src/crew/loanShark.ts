// =============================================================================
// CREW: THE LOAN SHARK (FB-043 — Converters)
// packages/shared/src/crew/loanShark.ts
//
// Category:  PAYOUT · Uncommon · Floor 2+
// Ability:   +1.5× max bet of crew cash on every come-out roll — all borrowed.
//            When the marker clears, the debt is repaid with 50% interest from
//            the bankroll; if you can't cover it, they take what's there and
//            leave the crew. "Take it. Take it all." … "Pay up."
// Cooldown:  none
//
// Memory: `debt` — cents borrowed so far this marker (the nominal additive, not
// what Hype made of it). Collected by `collectLoanSharkDebts` at the clear.
// =============================================================================

import type { CrewMember, CrewMemory, ExecuteResult, RollDiceFn, TurnContext } from '../types.js';
import { crewCash, memNum, runCrew, type StoredSlotLike } from './rail.js';
import { LOAN_SHARK_ID } from './ids.js';

/** Cash lent per come-out, × max bet (FB-043 starting value — sim). */
const LOAN_MULT = 1.5;
/** Repayment = debt × this (50% interest). */
export const LOAN_SHARK_INTEREST = 1.5;

export const loanShark: CrewMember = {
  id:               LOAN_SHARK_ID,
  name:             'The Loan Shark',
  abilityCategory:  'PAYOUT',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'loan_shark',
  rarity:           'Uncommon',
  minFloor:         2,

  trigger(ctx: TurnContext): boolean {
    return ctx.rollResult === 'NATURAL' || ctx.rollResult === 'CRAPS_OUT' || ctx.rollResult === 'POINT_SET';
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn): ExecuteResult {
    const loan = crewCash(LOAN_MULT, ctx);
    if (loan <= 0) return { context: ctx, newCooldown: 0 };
    const memory: CrewMemory = { ...this.memory, debt: memNum(this.memory, 'debt') + loan };
    return {
      context:     { ...ctx, additives: ctx.additives + loan },
      newCooldown: 0,
      memory,
    };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};

/** One Loan Shark's collection at a marker clear. */
export interface LoanSharkCollection {
  readonly slot:      number;
  /** Debt × interest. */
  readonly owedCents: number;
  /** What they actually took. */
  readonly paidCents: number;
  /** Couldn't cover it — they took the bankroll and left the crew. */
  readonly left:      boolean;
}

/**
 * The Loan Sharks collect when a marker clears (left to right). Each takes debt
 * × 1.5 from the bankroll; one that can't be paid in full takes what's there
 * and leaves. Returns the new bankroll and slots (debts cleared).
 */
export function collectLoanSharkDebts<T extends StoredSlotLike>(
  slots:         readonly (T | null)[],
  bankrollCents: number,
): { bankrollCents: number; slots: (StoredSlotLike | null)[]; collections: LoanSharkCollection[] } {
  let bankroll = bankrollCents;
  const out: (StoredSlotLike | null)[] = slots.map((s) => (s === null ? null : { ...s }));
  const collections: LoanSharkCollection[] = [];
  out.forEach((s, slot) => {
    if (s === null || s.crewId !== LOAN_SHARK_ID) return;
    const debt = memNum(s.memory, 'debt');
    if (debt <= 0) return;
    const owed = Math.round(debt * LOAN_SHARK_INTEREST / 100) * 100;
    if (bankroll >= owed) {
      bankroll -= owed;
      const { debt: _paid, ...rest } = s.memory ?? {};
      out[slot] = { ...s, memory: rest };
      collections.push({ slot, owedCents: owed, paidCents: owed, left: false });
    } else {
      collections.push({ slot, owedCents: owed, paidCents: bankroll, left: true });
      bankroll = 0;
      out[slot] = null;
    }
  });
  return { bankrollCents: bankroll, slots: out, collections };
}
