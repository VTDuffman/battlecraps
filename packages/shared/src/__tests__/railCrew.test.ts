// =============================================================================
// FB-043 Phase 2 — the rail crew (IDs 31–52) and the rules of the rail
// =============================================================================

import { describe, it, expect } from 'vitest';
import { resolveCascade } from '../cascade.js';
import { applySlotEffects, runCrew } from '../crew/rail.js';
import { collectLoanSharkDebts } from '../crew/loanShark.js';
import { feedCannibal } from '../crew/cannibal.js';
import { isDraftableOnFloor, getCrewTemplate } from '../crew/registry.js';
import { charmCandidates, guardedSlots, blankTicksForSlots, pickEntryCharmSlot } from '../config.js';
import { advanceRuleCounter } from '../convergence.js';
import { disableCrewHooks } from '../bossRules/disableCrew.js';
import * as crew from '../crew/index.js';
import type { BossRuleParams } from '../config.js';
import type { CrewMember, CrewMemory, TurnContext } from '../types.js';
import { makeCtx, makeBets, neverCalledRng } from './helpers.js';

// $1,000 target → crew cash base $100 (10,000 cents): 0.3× = 3,000, 0.65× = 6,500.
const TARGET = 100_000;
const BASE   = 10_000;

/** A Point Hit on 6 with a winning Pass Line (so multiplier crew apply). */
function pointHit(over: Partial<TurnContext> = {}): TurnContext {
  return makeCtx({
    rollResult: 'POINT_HIT', activePoint: 6, dice: [4, 2], diceTotal: 6,
    basePassLinePayout: 1000, markerTargetCents: TARGET, ...over,
  });
}
const sevenOut = (over: Partial<TurnContext> = {}): TurnContext => makeCtx({
  rollResult: 'SEVEN_OUT', activePoint: 6, dice: [3, 4], diceTotal: 7, shooters: 4,
  bets: makeBets({ passLine: 1000 }), markerTargetCents: TARGET, ...over,
});
const blank = (over: Partial<TurnContext> = {}): TurnContext => makeCtx({
  rollResult: 'NO_RESOLUTION', activePoint: 6, dice: [5, 3], diceTotal: 8, markerTargetCents: TARGET, ...over,
});
const withMemory = (m: CrewMember, memory: CrewMemory): CrewMember => ({ ...m, memory });
const ids = (r: ReturnType<typeof resolveCascade>): number[] => r.events.map((e) => e.crewId);

// ---------------------------------------------------------------------------
// Neighbours
// ---------------------------------------------------------------------------

describe('The Wingman / The Hype Man', () => {
  it('the Wingman pays when the crew to their left adds Hype', () => {
    const r = resolveCascade([crew.hypeTrainHolly, crew.wingman], pointHit(), neverCalledRng);
    expect(ids(r)).toEqual([crew.hypeTrainHolly.id, crew.wingman.id]);
    expect(r.finalContext.additives).toBe(0.4 * BASE);
    expect(r.events[1]!.causeSlot).toBe(0);
  });

  it('the Wingman ignores cash on their left, and an empty slot breaks the link', () => {
    expect(ids(resolveCascade([crew.shark, crew.wingman], pointHit(), neverCalledRng))).toEqual([crew.shark.id]);
    expect(ids(resolveCascade([crew.hypeTrainHolly, null, crew.wingman], pointHit(), neverCalledRng)))
      .toEqual([crew.hypeTrainHolly.id]);
  });

  it('the Hype Man adds Hype when the crew to their left adds cash', () => {
    const r = resolveCascade([crew.shark, crew.hypeMan], pointHit({ hype: 1 }), neverCalledRng);
    expect(r.finalContext.hype).toBeCloseTo(1.35);
    expect(r.events[1]!.causeSlot).toBe(0);
  });

  it('the Feedback Loop: Holly → Wingman → Hype Man → Wingman, every link caused by the last', () => {
    const r = resolveCascade([crew.hypeTrainHolly, crew.wingman, crew.hypeMan, crew.wingman], pointHit({ hype: 1 }), neverCalledRng);
    expect(r.events.map((e) => e.causeSlot)).toEqual([undefined, 0, 1, 2]);
    expect(r.finalContext.additives).toBe(2 * 0.4 * BASE);
    expect(r.finalContext.hype).toBeCloseTo(1 + 0.25 + 0.35);
  });
});

describe('The Roadie', () => {
  it('fires the crew to their left again', () => {
    const r = resolveCascade([crew.hypeTrainHolly, crew.roadie], pointHit({ hype: 1 }), neverCalledRng);
    expect(r.finalContext.hype).toBeCloseTo(1.5);
    expect(r.events[1]).toMatchObject({ crewId: crew.roadie.id, causeSlot: 0, copyOfSlot: 0 });
  });

  it('never retriggers a DICE crew member or another retrigger crew member', () => {
    const lefty = resolveCascade([crew.lefty, crew.roadie], sevenOut(), () => [4, 4]);
    expect(ids(lefty)).toEqual([crew.lefty.id]);
    const twoRoadies = resolveCascade([crew.hypeTrainHolly, crew.roadie, crew.roadie], pointHit(), neverCalledRng);
    expect(ids(twoRoadies)).toEqual([crew.hypeTrainHolly.id, crew.roadie.id]);
  });

  it('does nothing when the left neighbour did not fire', () => {
    expect(ids(resolveCascade([crew.hypeTrainHolly, crew.roadie], blank(), neverCalledRng))).toEqual([]);
  });

  it('replays the neighbour from their own seat, not the Roadie\'s', () => {
    const seats: number[] = [];
    const spy: CrewMember = {
      ...crew.shark,
      apply(ctx, rd, rail) { seats.push(rail.slotIndex); return crew.shark.apply!.call(this, ctx, rd, rail); },
    };
    const r = resolveCascade([null, spy, crew.roadie], pointHit(), neverCalledRng);
    expect(ids(r)).toEqual([crew.shark.id, crew.roadie.id]);
    expect(seats).toEqual([1, 1]);   // own fire, then the Roadie's replay — both from seat 1
  });

  it('a re-fired Middle Child reads their own neighbours (never the Roadie\'s right)', () => {
    // Before the fix the Middle Child, replayed from the Roadie's seat, saw
    // itself on the left and Holly on the right — and copied Holly's Hype.
    const r = resolveCascade([crew.shark, crew.middleChild, crew.roadie, crew.hypeTrainHolly], pointHit({ hype: 1 }), neverCalledRng);
    expect(r.finalContext.hype).toBeCloseTo(1.25);   // Holly's own fire only
  });

  it('a half-copy that adds nothing is no fire (no spark, no run used)', () => {
    // The Middle Child's half of the Roadie adds nothing here (the Shark is at
    // its 3 runs), so the Middle Child copied only the Shark.
    const r = resolveCascade([crew.understudy, crew.shark, crew.middleChild, crew.roadie], pointHit(), neverCalledRng);
    const mc = r.events.find((e) => e.crewId === crew.middleChild.id);
    expect(mc?.copyOfSlot).toBe(1);
    expect(mc?.copyOfSlots).toBeUndefined();
  });
});

describe('The Understudy', () => {
  it('copies the crew to their right first', () => {
    const r = resolveCascade([crew.understudy, crew.hypeTrainHolly], pointHit({ hype: 1 }), neverCalledRng);
    expect(ids(r)).toEqual([crew.understudy.id, crew.hypeTrainHolly.id]);
    expect(r.events[0]!.copyOfSlot).toBe(1);
    expect(r.finalContext.hype).toBeCloseTo(1.5);
  });

  it("can't copy the Martyr (a copy would save the shooter with nobody leaving)", () => {
    const r = resolveCascade([crew.understudy, crew.martyr], sevenOut(), neverCalledRng);
    expect(ids(r)).toEqual([crew.martyr.id]);
    expect(r.slotEffects).toContainEqual({ slot: 1, becomes: null });
  });

  it('a chain of copies stops at the copy depth and the per-roll cap', () => {
    const slots = [crew.understudy, crew.understudy, crew.understudy, crew.understudy, crew.hypeTrainHolly];
    const r = resolveCascade(slots, pointHit({ hype: 1 }), neverCalledRng);
    // Holly's ability runs at most 3 times in one roll, however the copies stack.
    expect(r.finalContext.hype).toBeLessThanOrEqual(1 + 3 * 0.25 + 1e-9);
    expect(r.finalContext.hype).toBeGreaterThan(1.25);
  });
});

describe('The Middle Child', () => {
  it('half of each neighbour, numbers only', () => {
    const r = resolveCascade([crew.hypeTrainHolly, crew.middleChild, crew.shark], pointHit({ hype: 1 }), neverCalledRng);
    // Holly 0.25 + half 0.125 · Shark 6,500 + half 3,250 → 3,300 (to the dollar).
    expect(r.finalContext.hype).toBeCloseTo(1.375);
    expect(r.finalContext.additives).toBe(6500 + 3300);
    expect(r.events[1]).toMatchObject({ crewId: crew.middleChild.id, copyOfSlot: 0, copyOfSlots: [0, 2] });
  });

  it('needs a neighbour on both sides', () => {
    expect(ids(resolveCascade([crew.hypeTrainHolly, crew.middleChild], pointHit(), neverCalledRng)))
      .toEqual([crew.hypeTrainHolly.id]);
  });
});

describe('The Bodyguard', () => {
  it('guards the seats beside them', () => {
    const slots = [{ crewId: 8 }, { crewId: crew.bodyguard.id }, { crewId: 11 }, { crewId: 9 }, null];
    expect([...guardedSlots(slots, 5)].sort()).toEqual([0, 2]);
  });

  it('Le Prix charms someone else — the Bodyguards themselves are fair game', () => {
    expect(charmCandidates([{ crewId: 8 }, { crewId: crew.bodyguard.id }, { crewId: 11 }, { crewId: 9 }], 4)).toEqual([1, 3]);
    expect(charmCandidates([{ crewId: 8 }, { crewId: crew.bodyguard.id }], 2)).toEqual([1]);
    expect(charmCandidates([{ crewId: crew.bodyguard.id }, { crewId: 8 }, { crewId: crew.bodyguard.id }], 3)).toEqual([0, 2]);
    // Nobody unguarded at all (two Bodyguards guarding each other) → anyone.
    expect(charmCandidates([{ crewId: crew.bodyguard.id }, { crewId: crew.bodyguard.id }], 2)).toEqual([0, 1]);
  });
});

// ---------------------------------------------------------------------------
// Converters
// ---------------------------------------------------------------------------

describe('The Fence', () => {
  it('cashes out Hype above 2.0×', () => {
    const r = resolveCascade([crew.fence], blank({ hype: 3 }), neverCalledRng);
    expect(r.finalContext.hype).toBe(2);
    expect(r.finalContext.additives).toBe(2 * BASE);   // 1.0× of Hype → 0.2 per 0.1× = 2× max bet
  });

  it('leaves Hype at or under 2.0× alone', () => {
    expect(ids(resolveCascade([crew.fence], blank({ hype: 2 }), neverCalledRng))).toEqual([]);
  });
});

describe('The Alchemist', () => {
  it('turns the crew cash before them into a multiplier', () => {
    const r = resolveCascade([crew.shark, crew.alchemist], pointHit(), neverCalledRng);
    expect(r.finalContext.additives).toBe(0);
    expect(r.finalContext.multipliers).toEqual([1.325]);   // 6,500 / 10,000 × 0.5
  });

  it('does nothing without crew cash before them', () => {
    expect(ids(resolveCascade([crew.alchemist, crew.shark], pointHit(), neverCalledRng))).toEqual([crew.shark.id]);
  });
});

describe('The Arsonist', () => {
  it('a 7-out burns the Hype into a stored multiplier; the next win spends it', () => {
    const burn = resolveCascade([crew.arsonist], sevenOut({ hype: 3 }), neverCalledRng);
    expect(burn.events[0]).toMatchObject({ crewId: crew.arsonist.id, signal: 'BURN' });
    const stored = burn.updatedCrewSlots[0]!;
    expect(stored.memory).toEqual({ burn: 200 });            // 1 + (3 − 1) ÷ 2 = ×2.00

    const win = resolveCascade([stored], pointHit(), neverCalledRng);
    expect(win.finalContext.multipliers).toEqual([2]);
    expect(win.updatedCrewSlots[0]!.memory).toEqual({});
  });

  it('a bigger burn replaces a smaller one, not the other way round', () => {
    const r = resolveCascade([withMemory(crew.arsonist, { burn: 300 })], sevenOut({ hype: 2 }), neverCalledRng);
    expect(r.updatedCrewSlots[0]!.memory).toEqual({ burn: 300 });
  });

  it('nothing stored, nothing on a win', () => {
    expect(ids(resolveCascade([crew.arsonist], pointHit(), neverCalledRng))).toEqual([]);
  });
});

describe('The Loan Shark', () => {
  const comeOut = (): TurnContext => makeCtx({ rollResult: 'POINT_SET', activePoint: null, dice: [4, 2], diceTotal: 6, markerTargetCents: TARGET });

  it('lends 1.5× max bet on every come-out and remembers the debt', () => {
    const first = resolveCascade([crew.loanShark], comeOut(), neverCalledRng);
    expect(first.finalContext.additives).toBe(15_000);
    expect(first.updatedCrewSlots[0]!.memory).toEqual({ debt: 15_000 });
    const second = resolveCascade([first.updatedCrewSlots[0]!], comeOut(), neverCalledRng);
    expect(second.updatedCrewSlots[0]!.memory).toEqual({ debt: 30_000 });
  });

  it('collects debt × 1.5 at the clear', () => {
    const r = collectLoanSharkDebts([{ crewId: crew.loanShark.id, cooldownState: 0, memory: { debt: 15_000 } }, null], 100_000);
    expect(r.bankrollCents).toBe(100_000 - 22_500);
    expect(r.slots[0]).toEqual({ crewId: crew.loanShark.id, cooldownState: 0, memory: {} });
    expect(r.collections).toEqual([{ slot: 0, owedCents: 22_500, paidCents: 22_500, left: false }]);
  });

  it("takes what's there and leaves when you can't pay", () => {
    const r = collectLoanSharkDebts([{ crewId: crew.loanShark.id, cooldownState: 0, memory: { debt: 15_000 } }], 10_000);
    expect(r.bankrollCents).toBe(0);
    expect(r.slots[0]).toBeNull();
    expect(r.collections[0]).toMatchObject({ paidCents: 10_000, left: true });
  });
});

// ---------------------------------------------------------------------------
// Scaling
// ---------------------------------------------------------------------------

describe('The Collector', () => {
  it("counts the other crew's fires after the roll and pays ×(1 + stored) on wins", () => {
    const first = resolveCascade([crew.hypeTrainHolly, crew.shark, crew.collector], pointHit(), neverCalledRng);
    expect(first.finalContext.multipliers).toEqual([]);                 // nothing stored yet
    expect(first.updatedCrewSlots[2]!.memory).toEqual({ hundredths: 2 });
    const next = resolveCascade([crew.hypeTrainHolly, crew.shark, first.updatedCrewSlots[2]!], pointHit(), neverCalledRng);
    expect(next.finalContext.multipliers).toEqual([1.02]);
    // Their own fire doesn't count.
    expect(next.updatedCrewSlots[2]!.memory).toEqual({ hundredths: 4 });
  });
});

describe('The Apprentice', () => {
  it('graduates into the crew to their left after 15 of their fires', () => {
    let slots: (CrewMember | null)[] = [crew.shark, crew.apprentice];
    let last: ReturnType<typeof resolveCascade> | null = null;
    for (let n = 0; n < 15; n++) {
      last = resolveCascade(slots, pointHit(), neverCalledRng);
      slots = last.updatedCrewSlots;
      if (n < 14) expect(last.slotEffects).toEqual([]);
    }
    expect(last!.slotEffects).toEqual([{ slot: 1, becomes: crew.shark.id }]);
    expect(slots[1]!.memory).toEqual({});
  });

  it('a different crew member on the left starts the count again', () => {
    const studying = withMemory(crew.apprentice, { of: crew.shark.id, count: 14 });
    const r = resolveCascade([crew.hypeTrainHolly, studying], pointHit(), neverCalledRng);
    expect(r.slotEffects).toEqual([]);
    expect(r.updatedCrewSlots[1]!.memory).toEqual({ of: crew.hypeTrainHolly.id, count: 1 });
  });
});

describe('The Streaker', () => {
  it('builds on busy rolls, pays on wins, resets on a quiet roll', () => {
    const busy = resolveCascade([crew.hypeTrainHolly, crew.shark, crew.whale, crew.streaker], pointHit(), neverCalledRng);
    const s1 = busy.updatedCrewSlots[3]!;
    expect(s1.memory).toEqual({ streak: 1 });
    const win = resolveCascade([crew.hypeTrainHolly, crew.shark, crew.whale, s1], pointHit(), neverCalledRng);
    expect(win.finalContext.multipliers).toEqual([1.2, 1.1]);
    const quiet = resolveCascade([null, null, null, win.updatedCrewSlots[3]!], blank(), neverCalledRng);
    expect(quiet.updatedCrewSlots[3]!.memory).toEqual({ streak: 0 });
  });
});

describe('The Cannibal', () => {
  it('carries what they ate at ×1.5', () => {
    const fed = withMemory(crew.cannibal, { eaten: [crew.shark.id] });
    const r = resolveCascade([fed], pointHit(), neverCalledRng);
    expect(r.finalContext.additives).toBe(9800);   // 6,500 × 1.5 = 9,750 → to the dollar
  });

  it('eats the crew to their right at a pub — a save, but no other DICE crew member', () => {
    const slots = [{ crewId: crew.cannibal.id, cooldownState: 0 }, { crewId: crew.shark.id, cooldownState: 0 }];
    const ok = feedCannibal(slots, 0, 5);
    expect(ok).toMatchObject({ ok: true, eatenCrewId: crew.shark.id });
    if (ok.ok) {
      expect(ok.slots[1]).toBeNull();
      expect(ok.slots[0]!.memory).toEqual({ eaten: [crew.shark.id] });
    }
    expect(feedCannibal([{ crewId: crew.cannibal.id, cooldownState: 0 }, { crewId: crew.lefty.id, cooldownState: 0 }], 0, 5).ok).toBe(true);    // a save (2026-10-19 rework)
    expect(feedCannibal([{ crewId: crew.cannibal.id, cooldownState: 0 }, { crewId: crew.physicsProfessor.id, cooldownState: 0 }], 0, 5).ok).toBe(false);
    expect(feedCannibal([{ crewId: crew.cannibal.id, cooldownState: 0 }, null], 0, 5).ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Rail shape
// ---------------------------------------------------------------------------

describe('The Loner', () => {
  it('×1.5 per empty slot on a win', () => {
    const r = resolveCascade([crew.loner, null, null, null, null], pointHit(), neverCalledRng);
    expect(r.finalContext.multipliers).toEqual([5.0625]);
  });
  it('a full rail gives nothing', () => {
    const r = resolveCascade([crew.loner, crew.lookout, crew.lookout, crew.lookout, crew.lookout], pointHit({ dice: [1, 5], diceTotal: 6 }), neverCalledRng);
    expect(ids(r)).toEqual([]);
  });
});

describe('The Union Rep', () => {
  it('+0.05 Hype for each crew member who shares a type, every roll', () => {
    const r = resolveCascade([crew.unionRep, crew.hypeTrainHolly, crew.shark, crew.whale], blank({ hype: 1 }), neverCalledRng);
    expect(r.finalContext.hype).toBeCloseTo(1.2);   // 2 HYPE + 2 PAYOUT = 4 members
  });
});

describe('The Anchor', () => {
  it('rightmost: +50% of the crew cash for each other crew member who fired', () => {
    const r = resolveCascade([crew.shark, crew.hypeTrainHolly, crew.anchor], pointHit({ unlockedSlots: 3 }), neverCalledRng);
    expect(r.finalContext.additives).toBe(2 * 6500);
  });
  it('an empty seat or a crew member who sat still just counts one fire fewer', () => {
    // One other fire: +0.5 × 6,500 = 3,250 → 3,300 (to the dollar).
    expect(resolveCascade([crew.shark, null, crew.anchor], pointHit({ unlockedSlots: 3 }), neverCalledRng).finalContext.additives).toBe(6500 + 3300);
    expect(resolveCascade([crew.shark, crew.regular, crew.anchor], pointHit({ unlockedSlots: 3 }), neverCalledRng).finalContext.additives).toBe(6500 + 3300);
  });
  it('only from the rightmost seat', () => {
    expect(resolveCascade([crew.shark, crew.anchor, crew.regular], pointHit({ unlockedSlots: 3 }), neverCalledRng).finalContext.additives).toBe(6500);
  });
});

describe('The Palindrome', () => {
  it('×2 on a win when the types read the same both ways', () => {
    const r = resolveCascade([crew.shark, crew.palindrome, crew.regular], pointHit({ unlockedSlots: 3 }), neverCalledRng);
    expect(r.finalContext.multipliers).toEqual([2]);
    const empties = resolveCascade([null, crew.palindrome, null], pointHit({ unlockedSlots: 3 }), neverCalledRng);
    expect(empties.finalContext.multipliers).toEqual([2]);
  });
  it('nothing when it does not', () => {
    expect(resolveCascade([crew.shark, crew.palindrome, crew.hypeTrainHolly], pointHit({ unlockedSlots: 3 }), neverCalledRng)
      .finalContext.multipliers).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Rule-breakers
// ---------------------------------------------------------------------------

describe('The Ringleader', () => {
  it('on a Point Hit, forces every forcible crew member — not DICE crew', () => {
    // The Regular only fires on a Natural; the Lookout is DICE (and no 6 shows).
    const r = resolveCascade([crew.regular, crew.ringleader, crew.lookout], pointHit({ dice: [4, 2] }), neverCalledRng);
    expect(r.events.map((e) => [e.crewId, e.forced ?? false, e.signal ?? null])).toEqual([
      [crew.regular.id, true, null],
      [crew.ringleader.id, false, 'EVERYBODY_UP'],
    ]);
    expect(r.finalContext.additives).toBe(0.4 * BASE);
  });
  it('nothing forced on any other roll', () => {
    expect(ids(resolveCascade([crew.regular, crew.ringleader], blank(), neverCalledRng))).toEqual([]);
  });
});

describe('The Insomniac', () => {
  it('a blank counts twice for the Bookkeeper and the Pressure Cooker', () => {
    // Bookkeeper: roll count 2 — alone it waits for 3; with the Insomniac the blank covers 2 and 3.
    expect(ids(resolveCascade([crew.bookkeeper], blank({ shooterRollCount: 2 }), neverCalledRng))).toEqual([]);
    expect(ids(resolveCascade([crew.insomniac, crew.bookkeeper], blank({ shooterRollCount: 2 }), neverCalledRng)))
      .toEqual([crew.bookkeeper.id]);
    // Pressure Cooker: 3 blanks before this one — the 4th and 5th with the Insomniac.
    expect(ids(resolveCascade([crew.pressureCooker], blank({ pointPhaseBlankStreak: 3 }), neverCalledRng))).toEqual([]);
    expect(ids(resolveCascade([crew.insomniac, crew.pressureCooker], blank({ pointPhaseBlankStreak: 3 }), neverCalledRng)))
      .toEqual([crew.pressureCooker.id]);
  });
  it('the server counters: 2 with an Insomniac on the active rail, not benched', () => {
    expect(blankTicksForSlots([{ crewId: 8 }, { crewId: crew.insomniac.id }], 5)).toBe(2);
    expect(blankTicksForSlots([{ crewId: 8 }, { crewId: crew.insomniac.id }], 5, new Set([1]))).toBe(1);
    expect(blankTicksForSlots([{ crewId: 8 }, null, null, { crewId: crew.insomniac.id }], 3)).toBe(1);
    const sarge = { rule: 'DOUBLE_TIME' } as BossRuleParams;
    expect(advanceRuleCounter('DOUBLE_TIME', sarge, 3, 'NO_RESOLUTION', 2)).toBe(5);
    expect(advanceRuleCounter('DOUBLE_TIME', sarge, 3, 'NO_RESOLUTION')).toBe(4);
  });
});

describe('The Martyr', () => {
  it('turns a 7-out into a blank, leaves, and boosts the neighbours', () => {
    const r = resolveCascade([crew.shark, crew.martyr, crew.hypeTrainHolly], sevenOut(), neverCalledRng);
    expect(r.finalContext.rollResult).toBe('NO_RESOLUTION');
    expect(r.finalContext.flags.martyrSaved).toBe(true);
    expect(r.finalContext.resolvedBets.passLine).toBe(1000);   // the Pass Line stays up
    expect(r.slotEffects).toEqual([{ slot: 1, becomes: null }, { slot: 0, boostPct: 25 }, { slot: 2, boostPct: 25 }]);
    const after = applySlotEffects(
      [{ crewId: crew.shark.id, cooldownState: 0 }, { crewId: crew.martyr.id, cooldownState: 0 }, { crewId: crew.hypeTrainHolly.id, cooldownState: 0 }],
      r.slotEffects,
    );
    expect(after).toEqual([
      { crewId: crew.shark.id, cooldownState: 0, memory: { boost: 25 } },
      null,
      { crewId: crew.hypeTrainHolly.id, cooldownState: 0, memory: { boost: 25 } },
    ]);
  });

  it('a boosted crew member fires 25% stronger', () => {
    const r = resolveCascade([withMemory(crew.shark, { boost: 25 })], pointHit(), neverCalledRng);
    expect(r.finalContext.additives).toBe(8100);   // 6,500 × 1.25 = 8,125 → to the dollar
  });
});

describe('The Scapegoat', () => {
  it('Le Prix always charms the Scapegoat', () => {
    const slots = [{ crewId: 8 }, { crewId: crew.scapegoat.id }, { crewId: 11 }];
    expect(charmCandidates(slots, 3)).toEqual([1]);
    expect(pickEntryCharmSlot(slots, 3, () => 0)).toBe(1);
  });

  it('is paid hazard pay while benched — charmed or blacked out — and keeps the seat', () => {
    const charmed = resolveCascade(
      [crew.scapegoat, crew.shark], pointHit(), neverCalledRng,
      disableCrewHooks, { rule: 'DISABLE_CREW' } as BossRuleParams, { bossPointHits: 0, markerIndex: 8 },
    );
    expect(charmed.events[0]).toMatchObject({ crewId: crew.scapegoat.id, signal: 'HAZARD_PAY', benched: true });
    expect(charmed.finalContext.additives).toBe(1000 + 6500);   // hazard pay 0.1× max bet

    const dark = resolveCascade([crew.scapegoat, crew.shark], pointHit(), neverCalledRng, undefined, undefined, undefined,
      { benchedSlots: new Set([0, 1]) });
    expect(ids(dark)).toEqual([crew.scapegoat.id]);
  });
});

// ---------------------------------------------------------------------------
// The rules of the rail
// ---------------------------------------------------------------------------

describe('rules of the rail', () => {
  it('a benched seat still blocks: the Wingman beside a charmed Holly gets nothing', () => {
    const r = resolveCascade([crew.hypeTrainHolly, crew.wingman], pointHit(), neverCalledRng, undefined, undefined, undefined,
      { benchedSlots: new Set([0]) });
    expect(ids(r)).toEqual([]);
    expect(r.updatedCrewSlots[0]).toBe(crew.hypeTrainHolly);   // untouched
  });

  it("one ability runs at most 3 times in a roll, however it's copied", () => {
    const greedy: CrewMember = {
      id: 990, name: 'Greedy', abilityCategory: 'WILDCARD', cooldownType: 'none', cooldownState: 0,
      visualId: 'g', rarity: 'Starter',
      trigger: () => true,
      apply(ctx, rd, rail) {
        let c = ctx;
        for (let k = 0; k < 5; k++) c = rail.copy(rail.slotIndex - 1, c, rd, { force: true })?.context ?? c;
        return { context: c, newCooldown: 0 };
      },
      execute(ctx, rd) { return runCrew(this, ctx, rd); },
    };
    const r = resolveCascade([crew.hypeTrainHolly, greedy], pointHit({ hype: 1 }), neverCalledRng);
    expect(r.finalContext.hype).toBeCloseTo(1 + 3 * 0.25);
  });

  it('copies never write the copier\'s memory', () => {
    // The Mimic copying the Loan Shark lends again but books no debt on itself.
    const comeOut = makeCtx({ rollResult: 'POINT_SET', activePoint: null, dice: [4, 2], diceTotal: 6, markerTargetCents: TARGET });
    const r = resolveCascade([crew.loanShark, crew.mimic], comeOut, neverCalledRng);
    expect(r.finalContext.additives).toBe(30_000);
    expect(r.updatedCrewSlots[1]!.memory).toBeUndefined();
    expect(r.updatedCrewSlots[0]!.memory).toEqual({ debt: 15_000 });
  });

  it('the classic crew produce no slot effects', () => {
    const r = resolveCascade([crew.shark, crew.whale, crew.mimic], pointHit(), neverCalledRng);
    expect(r.slotEffects).toEqual([]);
  });

  it('applySlotEffects: leave, become, boost — a boost on an emptied slot is dropped', () => {
    const out = applySlotEffects(
      [{ crewId: 1, cooldownState: 1 }, { crewId: 2, cooldownState: 0, memory: { count: 3 } }],
      [{ slot: 1, becomes: 8 }, { slot: 0, becomes: null }, { slot: 0, boostPct: 25 }],
    );
    expect(out).toEqual([null, { crewId: 8, cooldownState: 0 }]);
  });
});

describe('minFloor — the breaking pieces arrive late', () => {
  it('honours each crew member\'s first floor', () => {
    expect(isDraftableOnFloor(crew.ringleader.id, 5)).toBe(false);
    expect(isDraftableOnFloor(crew.ringleader.id, 6)).toBe(true);
    expect(isDraftableOnFloor(crew.loner.id, 3)).toBe(false);
    expect(isDraftableOnFloor(crew.loner.id, 4)).toBe(true);
    expect(isDraftableOnFloor(crew.wingman.id, 1)).toBe(true);
    expect(isDraftableOnFloor(crew.hypeTrainHolly.id, 1)).toBe(true);
    expect(isDraftableOnFloor(999, 1)).toBe(true);
  });

  it('the registry knows all 55', () => {
    for (let id = 1; id <= 55; id++) expect(getCrewTemplate(id)?.id).toBe(id);
  });
});

// ---------------------------------------------------------------------------
// The tuning table (Phase 3) — the sim's knobs
// ---------------------------------------------------------------------------

import { RAIL_CREW_TUNING, DEFAULT_RAIL_CREW_TUNING, resetRailCrewTuning } from '../crew/tuning.js';

describe('rail crew tuning', () => {
  it('the crew read the live table; reset puts the shipped numbers back', () => {
    try {
      RAIL_CREW_TUNING.wingman.cashMult = 1.0;
      const r = resolveCascade([crew.hypeTrainHolly, crew.wingman], pointHit(), neverCalledRng);
      expect(r.finalContext.additives).toBe(BASE);
    } finally {
      resetRailCrewTuning();
    }
    expect(RAIL_CREW_TUNING).toEqual(DEFAULT_RAIL_CREW_TUNING);
    const r = resolveCascade([crew.hypeTrainHolly, crew.wingman], pointHit(), neverCalledRng);
    expect(r.finalContext.additives).toBe(0.4 * BASE);
  });

  it('the defaults are frozen (the app can never change them by accident)', () => {
    expect(Object.isFrozen(DEFAULT_RAIL_CREW_TUNING)).toBe(true);
  });

  it('the Alchemist, wins only: no conversion on a roll that pays nothing', () => {
    try {
      const set = makeCtx({ rollResult: 'POINT_SET', activePoint: null, dice: [4, 2], diceTotal: 6, markerTargetCents: TARGET });
      // The Loan Shark lends on the come-out; nothing wins — the cash stays cash.
      const r = resolveCascade([crew.loanShark, crew.alchemist], set, neverCalledRng);
      expect(r.finalContext.additives).toBe(15_000);
      expect(r.finalContext.multipliers).toEqual([]);
      const win = resolveCascade([crew.shark, crew.alchemist], pointHit(), neverCalledRng);
      expect(win.finalContext.multipliers).toEqual([1.325]);
    } finally {
      resetRailCrewTuning();
    }
  });

  it("the Anchor, per fire: +share × the roll's crew cash for each other crew member who fired", () => {
    try {
      // Shark (6,500) and Holly fired; the Regular sat still: 2 fires × 0.5 × 6,500.
      const r = resolveCascade([crew.shark, crew.hypeTrainHolly, crew.regular, crew.anchor], pointHit({ unlockedSlots: 4 }), neverCalledRng);
      expect(r.finalContext.additives).toBe(6500 + 6500);
      // An empty seat no longer stops it.
      const gap = resolveCascade([crew.shark, null, crew.anchor], pointHit({ unlockedSlots: 3 }), neverCalledRng);
      expect(gap.finalContext.additives).toBe(6500 + 3300);
    } finally {
      resetRailCrewTuning();
    }
  });

  it('caps hold: the Loner and the Collector', () => {
    try {
      RAIL_CREW_TUNING.loner.cap = 3;
      expect(resolveCascade([crew.loner, null, null, null, null], pointHit(), neverCalledRng).finalContext.multipliers).toEqual([3]);
      RAIL_CREW_TUNING.collector.capHundredths = 1;
      const r = resolveCascade([crew.hypeTrainHolly, crew.shark, crew.collector], pointHit(), neverCalledRng);
      expect(r.updatedCrewSlots[2]!.memory).toEqual({ hundredths: 1 });
    } finally {
      resetRailCrewTuning();
    }
  });
});

// ---------------------------------------------------------------------------
// Works with — the synergy card and the pub hint
// ---------------------------------------------------------------------------

import { worksWith, worksWithSeated, pickSynergyCard } from '../crew/synergy.js';

describe('works with', () => {
  it('is symmetric and reads each rail crew member\'s food', () => {
    expect(worksWith(crew.wingman.id, crew.hypeTrainHolly.id)).toBe(true);
    expect(worksWith(crew.hypeTrainHolly.id, crew.wingman.id)).toBe(true);
    expect(worksWith(crew.wingman.id, crew.shark.id)).toBe(false);
    expect(worksWith(crew.hypeMan.id, crew.shark.id)).toBe(true);
    expect(worksWith(crew.insomniac.id, crew.bookkeeper.id)).toBe(true);
    expect(worksWith(crew.roadie.id, crew.lefty.id)).toBe(false);          // never a DICE crew member
    expect(worksWith(crew.cannibal.id, crew.shark.id)).toBe(true);
    expect(worksWith(crew.cannibal.id, crew.lefty.id)).toBe(true);         // a save — edible (rework)
    expect(worksWith(crew.cannibal.id, crew.physicsProfessor.id)).toBe(false);
    expect(worksWith(crew.shark.id, crew.whale.id)).toBe(false);           // two classic crew: no rule links them
    expect(worksWith(crew.loner.id, crew.shark.id)).toBe(false);           // rail-shape: no partner
  });

  it('the hint lists the seated crew a card works with', () => {
    expect(worksWithSeated(crew.wingman.id, [crew.hypeTrainHolly.id, null, crew.shark.id, crew.lookout.id]))
      .toEqual([crew.hypeTrainHolly.id, crew.lookout.id]);
  });

  it('the synergy card comes from the pool and fits the rail — or there is none', () => {
    const pool = [crew.shark.id, crew.wingman.id, crew.whale.id];
    expect(pickSynergyCard(pool, [crew.hypeTrainHolly.id], () => 0)).toBe(crew.wingman.id);
    expect(pickSynergyCard([crew.shark.id, crew.whale.id], [crew.hypeTrainHolly.id], () => 0)).toBeNull();
    expect(pickSynergyCard(pool, [null, null], () => 0)).toBeNull();
  });
});

describe('the Ringleader knobs (late-buff sim)', () => {
  it('forcedScale makes forced fires land harder; alsoNaturals forces on a Natural', () => {
    try {
      RAIL_CREW_TUNING.ringleader.forcedScale = 2;
      const r = resolveCascade([crew.regular, crew.ringleader], pointHit({ dice: [4, 2] }), neverCalledRng);
      expect(r.finalContext.additives).toBe(2 * 0.4 * BASE);
      RAIL_CREW_TUNING.ringleader.alsoNaturals = true;
      const nat = makeCtx({ rollResult: 'NATURAL', activePoint: null, dice: [4, 3], diceTotal: 7, basePassLinePayout: 1000, markerTargetCents: TARGET });
      const n = resolveCascade([crew.shark, crew.ringleader], nat, neverCalledRng);
      expect(n.events[0]).toMatchObject({ crewId: crew.shark.id, forced: true });
    } finally {
      resetRailCrewTuning();
    }
  });
});

// ---------------------------------------------------------------------------
// The survival Legendaries (2026-10-19)
// ---------------------------------------------------------------------------

import { postBail } from '../crew/bailBondsman.js';
import { fixRollsGranted } from '../crew/fixer.js';

describe('The Getaway Driver', () => {
  it('escapes a 7-out when 3 crew fired before them', () => {
    // Mirror (any 7), Lucky Charm (7-out), Floor Walker (7-out, Pass Line up) — then the Driver.
    const r = resolveCascade([crew.mirror, crew.luckyCharm, crew.floorWalker, crew.getawayDriver], sevenOut({ unlockedSlots: 4 }), neverCalledRng);
    expect(r.finalContext.flags.escaped).toBe(true);
    expect(r.events.at(-1)).toMatchObject({ crewId: crew.getawayDriver.id, signal: 'GETAWAY' });
  });
  it('not with fewer, nor from the left end', () => {
    expect(resolveCascade([crew.mirror, crew.luckyCharm, crew.getawayDriver], sevenOut(), neverCalledRng).finalContext.flags.escaped).toBeUndefined();
    expect(resolveCascade([crew.getawayDriver, crew.mirror, crew.luckyCharm, crew.floorWalker], sevenOut({ unlockedSlots: 4 }), neverCalledRng).finalContext.flags.escaped).toBeUndefined();
  });
});

describe('The Bail Bondsman', () => {
  const rail = (memory?: CrewMemory) => [{ crewId: 8, cooldownState: 0 }, { crewId: crew.bailBondsman.id, cooldownState: 0, ...(memory ? { memory } : {}) }];
  it('posts bail at 1× the max bet, doubling within a marker', () => {
    const first = postBail(rail(), 5, new Set(), 20, 300_000, 1_000_000, 50_000);
    expect(first).toMatchObject({ posted: true, costCents: 300_000, slot: 1 });
    if (!first.posted) return;
    const second = postBail(first.slots, 5, new Set(), 20, 300_000, 1_000_000, 50_000);
    expect(second).toMatchObject({ posted: true, costCents: 600_000 });
    // A new marker starts the price again.
    expect(postBail(first.slots, 5, new Set(), 21, 300_000, 1_000_000, 50_000)).toMatchObject({ costCents: 300_000 });
  });
  it("won't post bail it can't afford (keeps the next min bet), or while benched", () => {
    expect(postBail(rail(), 5, new Set(), 20, 300_000, 320_000, 50_000).posted).toBe(false);
    expect(postBail(rail(), 5, new Set([1]), 20, 300_000, 1_000_000, 50_000).posted).toBe(false);
  });
});

describe('The Fixer', () => {
  it('each fire — own, retriggered, copied — takes a boss roll off', () => {
    const retrig = resolveCascade([crew.fixer, crew.roadie], pointHit(), neverCalledRng);
    expect(fixRollsGranted(retrig.events, [crew.fixer.id, crew.roadie.id])).toBe(2);
    const copied = resolveCascade([crew.fixer, crew.mimic], pointHit(), neverCalledRng);
    expect(fixRollsGranted(copied.events, [crew.fixer.id, crew.mimic.id])).toBe(2);
    // Both: the Mimic copies whoever fired last (the Roadie), and a retrigger can't be copied.
    const both = resolveCascade([crew.fixer, crew.roadie, crew.mimic], pointHit(), neverCalledRng);
    expect(fixRollsGranted(both.events, [crew.fixer.id, crew.roadie.id, crew.mimic.id])).toBe(2);
    expect(fixRollsGranted(resolveCascade([crew.fixer], blank(), neverCalledRng).events, [crew.fixer.id])).toBe(0);
  });
});

describe('The Ringleader rework — every save on a 7-out', () => {
  it('a spent Lefty re-rolls again, and stays spent', () => {
    const spent: CrewMember = { ...crew.lefty, cooldownState: 1 };
    const r = resolveCascade([spent, crew.ringleader], sevenOut(), () => [3, 3]);
    expect(r.finalContext.rollResult).toBe('POINT_HIT');
    expect(r.events[0]).toMatchObject({ crewId: crew.lefty.id, forced: true });
    expect(r.updatedCrewSlots[0]!.cooldownState).toBe(1);
  });
  it('no Ringleader, no second chance', () => {
    const spent: CrewMember = { ...crew.lefty, cooldownState: 1 };
    expect(resolveCascade([spent], sevenOut(), () => [3, 3]).finalContext.rollResult).toBe('SEVEN_OUT');
  });
});

describe('The Cannibal rework — eating a save', () => {
  it('an eaten Lefty re-rolls once per shooter, at full strength', () => {
    const fed = withMemory(crew.cannibal, { eaten: [crew.lefty.id] });
    const first = resolveCascade([fed], sevenOut({ shooterRollCount: 3 }), () => [3, 3]);
    expect(first.finalContext.rollResult).toBe('POINT_HIT');
    const spentOne = first.updatedCrewSlots[0]!;
    expect(spentOne.memory).toEqual({ eaten: [crew.lefty.id], saveSpent: 1 });
    // Same shooter: no second save.
    expect(resolveCascade([spentOne], sevenOut({ shooterRollCount: 6 }), () => [3, 3]).finalContext.rollResult).toBe('SEVEN_OUT');
    // A new shooter's first roll frees it (no 7-out there, but the memory resets).
    const fresh = resolveCascade([spentOne], blank({ shooterRollCount: 0 }), neverCalledRng).updatedCrewSlots[0]!;
    expect(fresh.memory).toEqual({ eaten: [crew.lefty.id], saveSpent: 0 });
  });
  it('an eaten Martyr saves without the Cannibal leaving', () => {
    const fed = withMemory(crew.cannibal, { eaten: [crew.martyr.id] });
    const r = resolveCascade([fed], sevenOut({ shooterRollCount: 3 }), neverCalledRng);
    expect(r.finalContext.rollResult).toBe('NO_RESOLUTION');
    expect(r.slotEffects).toEqual([]);
  });
});
