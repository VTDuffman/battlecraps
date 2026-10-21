// =============================================================================
// FB-043 Phase 5 — the chain on the rail (describeChain over real cascades)
// =============================================================================

import { describe, it, expect } from 'vitest';
import { resolveCascade } from '../cascade.js';
import { describeChain, CHAIN_BARK_THIN_AT, FLASH_MS } from '../crew/chain.js';
import * as crew from '../crew/index.js';
import type { CrewMember, TurnContext } from '../types.js';
import { makeCtx, makeBets, neverCalledRng } from './helpers.js';

const TARGET = 100_000;
const pointHit = (over: Partial<TurnContext> = {}): TurnContext => makeCtx({
  rollResult: 'POINT_HIT', activePoint: 6, dice: [4, 2], diceTotal: 6,
  basePassLinePayout: 1000, markerTargetCents: TARGET, ...over,
});
const sevenOut = (over: Partial<TurnContext> = {}): TurnContext => makeCtx({
  rollResult: 'SEVEN_OUT', activePoint: 6, dice: [3, 4], diceTotal: 7, shooters: 4,
  bets: makeBets({ passLine: 1000 }), markerTargetCents: TARGET, ...over,
});

function chainOf(slots: (CrewMember | null)[], ctx: TurnContext) {
  const r = resolveCascade(slots, ctx, neverCalledRng);
  return { events: r.events, steps: describeChain(r.events, { crewAt: (s) => slots[s]?.id ?? null }) };
}

describe('describeChain', () => {
  it('the Feedback Loop is one chain: each link one deeper, sparks from the left', () => {
    const { steps } = chainOf([crew.hypeTrainHolly, crew.wingman, crew.hypeMan, crew.wingman], pointHit({ hype: 1 }));
    expect(steps.map((s) => s.kind)).toEqual([null, 'cause', 'cause', 'cause']);
    expect(steps.map((s) => s.from)).toEqual([[], [0], [1], [2]]);
    expect(steps.map((s) => s.step)).toEqual([0, 1, 2, 3]);
    expect(new Set(steps.map((s) => s.chain)).size).toBe(1);
    expect(steps.every((s) => s.chainSize === 4)).toBe(true);
  });

  it('a long chain keeps only its first and last barks', () => {
    const { steps } = chainOf([crew.hypeTrainHolly, crew.wingman, crew.hypeMan, crew.wingman], pointHit({ hype: 1 }));
    expect(steps.map((s) => s.bark)).toEqual([true, false, false, true]);
  });

  it('a short chain (and every lone fire) barks as before', () => {
    const { steps } = chainOf([crew.hypeTrainHolly, crew.wingman], pointHit({ hype: 1 }));
    expect(steps.length).toBeLessThan(CHAIN_BARK_THIN_AT);
    expect(steps.map((s) => s.bark)).toEqual([true, true]);
  });

  it('deeper links flash quicker; a lone fire keeps the classic flash', () => {
    const { steps } = chainOf([crew.hypeTrainHolly, crew.wingman, crew.hypeMan, crew.wingman], pointHit({ hype: 1 }));
    expect(steps[0]!.flashMs).toBe(FLASH_MS);
    expect(steps[1]!.flashMs).toBe(FLASH_MS);
    expect(steps[2]!.flashMs).toBeLessThan(FLASH_MS);
    expect(steps[3]!.flashMs).toBeLessThan(steps[2]!.flashMs);
  });

  it('the classic crew never link: no sparks, every fire barks, classic timing', () => {
    const { steps } = chainOf([crew.hypeTrainHolly, crew.shark, crew.whale, crew.nervousIntern, crew.lookout], pointHit({ hype: 1 }));
    expect(steps.length).toBeGreaterThan(2);
    expect(steps.every((s) => s.kind === null && s.from.length === 0 && s.bark && s.flashMs === FLASH_MS)).toBe(true);
    expect(new Set(steps.map((s) => s.chain)).size).toBe(steps.length);
  });

  it('the Roadie is an echo of their left neighbour', () => {
    const { steps } = chainOf([crew.hypeTrainHolly, crew.roadie], pointHit({ hype: 1 }));
    expect(steps[1]).toMatchObject({ kind: 'echo', from: [0], step: 1 });
  });

  it('the Understudy copies a neighbour who has not fired yet: a spark, but its own chain root', () => {
    const { events, steps } = chainOf([crew.understudy, crew.shark], pointHit({ hype: 1 }));
    expect(events.map((e) => e.crewId)).toEqual([crew.understudy.id, crew.shark.id]);
    expect(steps[0]).toMatchObject({ kind: 'copy', from: [1], step: 1 });
    // Nothing earlier to hang off: two separate chains.
    expect(steps[0]!.chain).not.toBe(steps[1]!.chain);
  });

  it('the Middle Child draws two sparks, one from each side', () => {
    const { events, steps } = chainOf([crew.hypeTrainHolly, crew.middleChild, crew.shark], pointHit({ hype: 1 }));
    const i = events.findIndex((e) => e.crewId === crew.middleChild.id);
    expect(steps[i]!.kind).toBe('copy');
    expect([...steps[i]!.from].sort()).toEqual([0, 2]);
  });

  it('the Fence is fed by the last Hype fire before them', () => {
    const { events, steps } = chainOf([crew.hypeTrainHolly, crew.shark, crew.fence], pointHit({ hype: 2.5 }));
    const i = events.findIndex((e) => e.crewId === crew.fence.id);
    expect(i).toBeGreaterThan(0);
    expect(steps[i]).toMatchObject({ kind: 'feed', from: [0] });
  });

  it('the Alchemist is fed by every cash fire before them', () => {
    const { events, steps } = chainOf([crew.shark, crew.hypeTrainHolly, crew.wingman, crew.alchemist], pointHit({ hype: 1 }));
    const i = events.findIndex((e) => e.crewId === crew.alchemist.id);
    expect(i).toBeGreaterThan(0);
    expect(steps[i]!.kind).toBe('feed');
    expect([...steps[i]!.from].sort()).toEqual([0, 2]);
    // Fed by the Wingman (step 1) → step 2.
    expect(steps[i]!.step).toBe(2);
  });

  it('no Hype or cash before a converter → no link', () => {
    const { events, steps } = chainOf([crew.fence], pointHit({ hype: 3 }));
    expect(events).toHaveLength(1);
    expect(steps[0]!.kind).toBeNull();
  });

  it('benched fires (the Scapegoat\'s hazard pay) never link', () => {
    const steps = describeChain([
      { slotIndex: 0, crewId: crew.hypeTrainHolly.id, contextDelta: { hype: 1.25 } },
      { slotIndex: 1, crewId: crew.scapegoat.id, contextDelta: { additives: 100 }, causeSlot: 0, benched: true },
    ]);
    expect(steps[1]!.kind).toBeNull();
  });

  it('the Ringleader\'s forced fires spark from the Ringleader\'s seat', () => {
    const steps = describeChain(
      [{ slotIndex: 0, crewId: crew.shark.id, contextDelta: { additives: 100 }, forced: true }],
      { crewAt: (s) => (s === 3 ? crew.ringleader.id : null) },
    );
    expect(steps[0]).toMatchObject({ kind: 'forced', from: [3], step: 1 });
  });

  it('a 7-out with the Arsonist: no links, nothing breaks', () => {
    const { steps } = chainOf([crew.hypeTrainHolly, crew.arsonist], sevenOut({ hype: 2 }));
    expect(steps.every((s) => s.bark)).toBe(true);
  });
});
