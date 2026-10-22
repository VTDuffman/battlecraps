// =============================================================================
// FB-043 Phase 7 — the Combo Book: every signature over real cascades, the
// pairings record (NEW LINK / the pub's names) and the seat hint
// =============================================================================

import { describe, it, expect } from 'vitest';
import { resolveCascade } from '../cascade.js';
import { applySlotEffects } from '../crew/rail.js';
import { COMBOS, detectCombos, pairingsFired, pairKey, type ComboId } from '../crew/combos.js';
import { seatHint } from '../crew/synergy.js';
import * as crew from '../crew/index.js';
import type { CrewMember, CrewMemory, TurnContext } from '../types.js';
import { makeCtx, makeBets, neverCalledRng } from './helpers.js';

const TARGET = 100_000;
const pointHit = (over: Partial<TurnContext> = {}): TurnContext => makeCtx({
  rollResult: 'POINT_HIT', activePoint: 6, dice: [4, 2], diceTotal: 6,
  basePassLinePayout: 1000, markerTargetCents: TARGET, ...over,
});
const sevenOut = (over: Partial<TurnContext> = {}): TurnContext => makeCtx({
  rollResult: 'SEVEN_OUT', activePoint: 6, dice: [3, 4], diceTotal: 7, shooters: 1,
  bets: makeBets({ passLine: 1000 }), markerTargetCents: TARGET, ...over,
});
const blank = (over: Partial<TurnContext> = {}): TurnContext => makeCtx({
  rollResult: 'NO_RESOLUTION', activePoint: 6, dice: [5, 3], diceTotal: 8, markerTargetCents: TARGET, ...over,
});
const mem = (m: CrewMember, memory: CrewMemory): CrewMember => ({ ...m, memory });

interface Opts {
  blankTicks?: number; charmInForce?: boolean; hazardSoFar?: number; bossFight?: boolean;
  benched?: number[]; shootersBefore?: number;
}

/** Runs the roll through the cascade, then the signatures — what the server does. */
function combosOf(slots: (CrewMember | null)[], ctx: TurnContext, o: Opts = {}) {
  const r = resolveCascade(slots, ctx, neverCalledRng, undefined, undefined, undefined,
    o.benched !== undefined ? { benchedSlots: new Set(o.benched) } : undefined);
  const before = slots.map((s) => (s === null ? null : { crewId: s.id, cooldownState: 0, ...(s.memory !== undefined ? { memory: s.memory } : {}) }));
  const after = applySlotEffects(before, r.slotEffects);
  return detectCombos({
    initial: ctx, final: r.finalContext, events: r.events,
    crewBefore: before, crewAfter: after, slotEffects: r.slotEffects,
    blankTicks: o.blankTicks ?? 1, charmInForce: o.charmInForce ?? false, hazardSoFar: o.hazardSoFar ?? 0,
    bossFight: o.bossFight ?? false, shootersBefore: o.shootersBefore ?? ctx.shooters,
  });
}
const found = (slots: (CrewMember | null)[], ctx: TurnContext, o: Opts = {}): ComboId[] => combosOf(slots, ctx, o).combos;

describe('the Combo Book', () => {
  it('has 14 entries — 11 named, 3 secret — with unique ids', () => {
    expect(COMBOS).toHaveLength(14);
    expect(COMBOS.filter((c) => c.secret)).toHaveLength(3);
    expect(new Set(COMBOS.map((c) => c.id)).size).toBe(14);
  });
});

describe('signatures', () => {
  it('The Feedback Loop — three links, each set off by the crew to their left', () => {
    expect(found([crew.hypeTrainHolly, crew.wingman, crew.hypeMan, crew.wingman], pointHit())).toContain('feedback');
    expect(found([crew.hypeTrainHolly, crew.wingman, crew.hypeMan], pointHit())).not.toContain('feedback');
  });

  it('The Bank — the Fence cashes 1.0× Hype or more', () => {
    expect(found([crew.fence], pointHit({ hype: 3.0 }))).toContain('bank');
    expect(found([crew.fence], pointHit({ hype: 2.9 }))).not.toContain('bank');
  });

  it('Burn It Down — an Arsonist multiplier of ×2 or more lands', () => {
    expect(found([mem(crew.arsonist, { burn: 200 })], pointHit())).toContain('burn');
    expect(found([mem(crew.arsonist, { burn: 150 })], pointHit())).not.toContain('burn');
  });

  it('The Lone Wolf — the Loner pays ×3.375 or more (three empty seats)', () => {
    expect(found([crew.loner, crew.whale, null, null, null], pointHit())).toContain('lonewolf');
    expect(found([crew.loner, crew.whale, crew.shark, null, null], pointHit())).not.toContain('lonewolf');
  });

  it('The Glutton — a Cannibal fires carrying two meals', () => {
    expect(found([mem(crew.cannibal, { eaten: [crew.shark.id, crew.hypeTrainHolly.id] })], pointHit())).toContain('glutton');
    expect(found([mem(crew.cannibal, { eaten: [crew.shark.id] })], pointHit())).not.toContain('glutton');
  });

  it('Full House — the Anchor fires with five crew on the rail', () => {
    const five = [crew.hypeTrainHolly, crew.shark, crew.whale, crew.regular, crew.anchor];
    expect(found(five, pointHit())).toContain('fullhouse');
    expect(found([crew.hypeTrainHolly, crew.shark, crew.whale, crew.anchor, null], pointHit())).not.toContain('fullhouse');
  });

  it('The Long Shift — the Insomniac\'s double tick fires the Pressure Cooker', () => {
    // The Insomniac's streak runs 0 → 2 → 4: the third blank releases it.
    expect(found([crew.insomniac, crew.pressureCooker], blank({ pointPhaseBlankStreak: 4 }), { blankTicks: 2 })).toContain('longshift');
    // Alone, the fifth blank releases it the ordinary way — no combo.
    expect(found([crew.pressureCooker], blank({ pointPhaseBlankStreak: 4 }))).not.toContain('longshift');
  });

  it('The Graduate — an Apprentice graduates (and Two Whales when it\'s into a second Whale)', () => {
    expect(found([crew.shark, mem(crew.apprentice, { of: crew.shark.id, count: 14 })], pointHit())).toEqual(['graduate']);
    const whales = found([crew.whale, mem(crew.apprentice, { of: crew.whale.id, count: 14 })], pointHit());
    expect(whales).toEqual(expect.arrayContaining(['graduate', 'twowhales']));
    // Two Whales hired the ordinary way don't count.
    expect(found([crew.whale, crew.whale], pointHit())).not.toContain('twowhales');
  });

  it('The Mirror Hall — one ability lands three times in a roll', () => {
    // The Understudy copies the Shark, the Shark fires, the Roadie re-fires the Shark.
    expect(found([crew.understudy, crew.shark, crew.roadie], pointHit())).toContain('mirrorhall');
    expect(found([crew.understudy, crew.shark], pointHit())).not.toContain('mirrorhall');
  });

  it('The Circus — the Ringleader forces four crew on one Point Hit', () => {
    const ctx = pointHit({ dice: [3, 3], isHardway: true, previousRollTotal: 2 });
    expect(found([crew.ringleader, crew.doorman, crew.evenKeel, crew.contrarian, crew.grinder], ctx)).toContain('circus');
    expect(found([crew.ringleader, crew.doorman, crew.evenKeel, crew.contrarian, null], ctx)).not.toContain('circus');
  });

  it('The Fall Guy — hazard pay 3 times in Le Prix\'s fight (counted across rolls)', () => {
    const rail = [crew.shark, crew.scapegoat, crew.hypeTrainHolly];
    const third = combosOf(rail, blank(), { charmInForce: true, hazardSoFar: 2, benched: [1] });
    expect(third.hazard).toBe(3);
    expect(third.combos).toContain('fallguy');
    const second = combosOf(rail, blank(), { charmInForce: true, hazardSoFar: 1, benched: [1] });
    expect(second).toEqual({ combos: [], hazard: 2 });
    // The Emissary's blackout pays hazard pay too, but it isn't her charm.
    expect(combosOf(rail, blank(), { charmInForce: false, hazardSoFar: 5, benched: [1] }).combos).not.toContain('fallguy');
  });

  it('Home-Grown — the Palindrome pays on a rail of Starters only', () => {
    expect(found([crew.lookout, crew.palindrome, crew.aceMcgee, null, null], pointHit({ unlockedSlots: 3 }))).toContain('homegrown');
    expect(found([crew.lefty, crew.palindrome, crew.aceMcgee, null, null], pointHit({ unlockedSlots: 3 }))).not.toContain('homegrown');
  });

  it('Last Rites — the Martyr saves the last shooter in a boss fight', () => {
    const rail = [crew.shark, crew.martyr, crew.hypeTrainHolly];
    expect(found(rail, sevenOut(), { bossFight: true, shootersBefore: 1 })).toContain('lastrites');
    expect(found(rail, sevenOut(), { bossFight: false, shootersBefore: 1 })).not.toContain('lastrites');
    expect(found(rail, sevenOut({ shooters: 3 }), { bossFight: true, shootersBefore: 3 })).not.toContain('lastrites');
  });

  it('an ordinary rail discovers nothing', () => {
    expect(found([crew.hypeTrainHolly, crew.shark, crew.whale], pointHit())).toEqual([]);
  });
});

describe('pairings', () => {
  it('each chain link pairs the firing crew member with where it came from', () => {
    const slots = [crew.hypeTrainHolly, crew.wingman, crew.hypeMan, crew.wingman];
    const r = resolveCascade(slots, pointHit(), neverCalledRng);
    const p = pairingsFired(r.events, (s) => slots[s]?.id ?? null);
    expect(p.map((x) => x.key)).toEqual([
      pairKey(crew.hypeTrainHolly.id, crew.wingman.id),
      pairKey(crew.wingman.id, crew.hypeMan.id),
      pairKey(crew.hypeMan.id, crew.wingman.id),
    ]);
    expect(p.map((x) => x.index)).toEqual([1, 2, 3]);
  });

  it('one key per unordered pair; nobody pairs with themself', () => {
    expect(pairKey(31, 11)).toBe(pairKey(11, 31));
    const slots = [crew.shark, crew.roadie];
    const r = resolveCascade(slots, pointHit(), neverCalledRng);
    expect(pairingsFired(r.events, (s) => slots[s]?.id ?? null).map((x) => x.key)).toEqual([pairKey(crew.shark.id, crew.roadie.id)]);
  });

  it('the classic crew never pair', () => {
    const slots = [crew.hypeTrainHolly, crew.shark, crew.whale];
    const r = resolveCascade(slots, pointHit(), neverCalledRng);
    expect(pairingsFired(r.events, (s) => slots[s]?.id ?? null)).toEqual([]);
  });
});

describe('seatHint', () => {
  it('says where the card sits relative to the partner', () => {
    expect(seatHint(crew.wingman.id, crew.hypeTrainHolly.id)).toBe('right-of');   // the Wingman listens left
    expect(seatHint(crew.hypeTrainHolly.id, crew.wingman.id)).toBe('left-of');    // so Holly sits on their left
    expect(seatHint(crew.understudy.id, crew.shark.id)).toBe('left-of');          // copies their right
    expect(seatHint(crew.shark.id, crew.understudy.id)).toBe('right-of');
    expect(seatHint(crew.fence.id, crew.hypeTrainHolly.id)).toBe('after');
    expect(seatHint(crew.hypeTrainHolly.id, crew.fence.id)).toBe('before');
    expect(seatHint(crew.middleChild.id, crew.shark.id)).toBe('beside');
  });

  it('null when the seat doesn\'t matter or they don\'t work together', () => {
    expect(seatHint(crew.collector.id, crew.shark.id)).toBeNull();
    expect(seatHint(crew.shark.id, crew.whale.id)).toBeNull();
  });
});
