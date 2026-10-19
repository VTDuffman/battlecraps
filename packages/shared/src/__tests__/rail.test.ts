// =============================================================================
// FB-043 Phase 1 — the trigger / apply split and the rail view
// =============================================================================

import { describe, it, expect } from 'vitest';
import { resolveCascade } from '../cascade.js';
import { buildRailView, runCrew, SOLO_RAIL } from '../crew/rail.js';
import * as crew from '../crew/index.js';
import type { CrewMember, RailView, RollDiceFn, TurnContext } from '../types.js';
import { makeCtx, makeBets, neverCalledRng } from './helpers.js';

const ALL_CREW: CrewMember[] = Object.values(crew)
  .filter((v): v is CrewMember => typeof v === 'object' && v !== null && 'execute' in v)
  .sort((a, b) => a.id - b.id);

// A deterministic dice stream for the property checks (LCG).
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

function randomCtx(rand: () => number): TurnContext {
  const d = (): number => 1 + Math.floor(rand() * 6);
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rand() * a.length)] as T;
  const dice: [number, number] = [d(), d()];
  const total = dice[0] + dice[1];
  const activePoint = rand() < 0.4 ? null : pick([4, 5, 6, 8, 9, 10] as const);
  return makeCtx({
    dice,
    diceTotal:  total,
    isHardway:  dice[0] === dice[1] && [4, 6, 8, 10].includes(total),
    // A result that fits the phase (Lefty / the Physics Prof re-classify in POINT_ACTIVE).
    rollResult: activePoint === null
      ? pick(['NATURAL', 'CRAPS_OUT', 'POINT_SET'] as const)
      : pick(['POINT_HIT', 'SEVEN_OUT', 'NO_RESOLUTION'] as const),
    activePoint,
    previousRollTotal: rand() < 0.2 ? null : 2 + Math.floor(rand() * 11),
    shooterRollCount: Math.floor(rand() * 12),
    pointPhaseBlankStreak: Math.floor(rand() * 6),
    shooters: pick([1, 2, 5]),
    basePassLinePayout: pick([0, 0, 1000]),
    baseHardwaysPayout: pick([0, 0, 0, 3500]),
    bets: makeBets({ passLine: pick([0, 1000]), hardways: { hard4: pick([0, 500]), hard6: 0, hard8: pick([0, 500]), hard10: 0 } }),
    hype: 1 + Math.floor(rand() * 30) / 10,
  });
}

// ---------------------------------------------------------------------------
// The contract
// ---------------------------------------------------------------------------

describe('trigger / apply split — every crew member', () => {
  it('all 55 crew define trigger and apply', () => {
    expect(ALL_CREW).toHaveLength(55);
    expect(ALL_CREW.map((m) => m.id)).toEqual(Array.from({ length: 55 }, (_, i) => i + 1));
    for (const m of ALL_CREW) {
      expect(typeof m.trigger, m.name).toBe('function');
      expect(typeof m.apply, m.name).toBe('function');
    }
  });

  it('execute ≡ trigger ? apply : unchanged, over random turns', () => {
    const rand = lcg(43);
    for (let n = 0; n < 3000; n++) {
      const m = ALL_CREW[n % ALL_CREW.length]!;
      const ctx = randomCtx(rand);
      const dice: [number, number][] = [[1 + (n % 6), 1 + ((n * 5) % 6)], [3, 4]];
      const rdA: RollDiceFn = (() => { let k = 0; return () => dice[k++ % 2]!; })();
      const rdB: RollDiceFn = (() => { let k = 0; return () => dice[k++ % 2]!; })();
      const viaExecute = m.execute(ctx, rdA);
      const fires = m.trigger!(ctx, SOLO_RAIL);
      const viaSplit = fires ? m.apply!(ctx, rdB, SOLO_RAIL) : { context: ctx, newCooldown: 0 };
      expect(viaSplit, `${m.name} #${n}`).toEqual(viaExecute);
    }
  });

  it('a turn that does not trigger comes back as the same object', () => {
    const rand = lcg(7);
    for (let n = 0; n < 600; n++) {
      const m = ALL_CREW[n % ALL_CREW.length]!;
      const ctx = randomCtx(rand);
      if (m.trigger!(ctx, SOLO_RAIL)) continue;
      expect(m.execute(ctx, neverCalledRng).context, m.name).toBe(ctx);
    }
  });

  it('the passive crew never trigger', () => {
    const rand = lcg(5);
    for (const m of [crew.mechanic, crew.mimic, crew.oldPro, crew.bodyguard, crew.apprentice, crew.insomniac, crew.scapegoat, crew.bailBondsman]) {
      for (let n = 0; n < 50; n++) expect(m.trigger!(randomCtx(rand), SOLO_RAIL)).toBe(false);
    }
  });
});

// ---------------------------------------------------------------------------
// runCrew
// ---------------------------------------------------------------------------

describe('runCrew', () => {
  it('falls back to execute for a member without the split', () => {
    const ctx = makeCtx({ hype: 1.0 });
    const legacy: CrewMember = {
      id: 999, name: 'Legacy', abilityCategory: 'HYPE', cooldownType: 'none', cooldownState: 0,
      visualId: 'x', rarity: 'Starter',
      execute: (c) => ({ context: { ...c, hype: 2 }, newCooldown: 0 }),
    };
    expect(runCrew(legacy, ctx, neverCalledRng).context.hype).toBe(2);
  });

  it('keeps `this` as the member (Lefty reads his own cooldown)', () => {
    const spent: CrewMember = { ...crew.lefty, cooldownState: 1 };
    const ctx = makeCtx({ rollResult: 'SEVEN_OUT', activePoint: 6 });
    const r = runCrew(spent, ctx, neverCalledRng);
    expect(r.context).toBe(ctx);
    expect(r.newCooldown).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// buildRailView
// ---------------------------------------------------------------------------

describe('buildRailView', () => {
  const slots = [crew.hypeTrainHolly, crew.shark, null, crew.whale, crew.lookout];

  it('neighbours are the adjacent slots; an empty slot is not skipped', () => {
    const r = buildRailView(slots, 5, 3, []);
    expect(r.left).toBeNull();                              // slot 2 is empty
    expect(r.right).toEqual({ crewId: crew.lookout.id, category: 'DICE' });
    const r1 = buildRailView(slots, 5, 1, []);
    expect(r1.left).toEqual({ crewId: crew.hypeTrainHolly.id, category: 'HYPE' });
    expect(r1.right).toBeNull();
  });

  it('the ends have no neighbour outside the rail', () => {
    expect(buildRailView(slots, 5, 0, []).left).toBeNull();
    expect(buildRailView(slots, 5, 4, []).right).toBeNull();
  });

  it('covers only the active slots (unlockedSlots)', () => {
    const r = buildRailView(slots, 3, 2, []);
    expect(r.slots).toHaveLength(3);
    expect(r.capacity).toBe(3);
    expect(r.right).toBeNull();                              // slot 3 is beyond the rail
    expect(r.emptySlots).toBe(1);
  });

  it('counts empty slots', () => {
    expect(buildRailView([crew.shark, null, null, null, null], 5, 0, []).emptySlots).toBe(4);
  });
});

// ---------------------------------------------------------------------------
// The cascade hands each slot its rail
// ---------------------------------------------------------------------------

function railSpy(id: number, seen: RailView[], fire = true): CrewMember {
  return {
    id, name: `Spy_${id}`, abilityCategory: 'HYPE', cooldownType: 'none', cooldownState: 0,
    visualId: 'spy', rarity: 'Starter',
    trigger: (_ctx, rail) => { seen.push(rail); return fire; },
    apply: (ctx) => ({ context: { ...ctx, hype: ctx.hype + 0.1 }, newCooldown: 0 }),
    execute(ctx, rd) { return runCrew(this, ctx, rd); },
  };
}

describe('resolveCascade — the rail (FB-043)', () => {
  it('each slot sees its own seat, its neighbours and who fired before it', () => {
    const seen: RailView[] = [];
    const slots = [railSpy(901, seen), railSpy(902, seen), null, railSpy(904, seen)];
    resolveCascade(slots, makeCtx({ unlockedSlots: 4 }), neverCalledRng);

    expect(seen.map((r) => r.slotIndex)).toEqual([0, 1, 3]);
    expect(seen[0]!.firedSoFar).toHaveLength(0);
    expect(seen[1]!.left?.crewId).toBe(901);
    expect(seen[1]!.right).toBeNull();
    expect(seen[1]!.firedSoFar.map((f) => f.slotIndex)).toEqual([0]);
    expect(seen[2]!.firedSoFar.map((f) => f.slotIndex)).toEqual([0, 1]);
    expect(seen[2]!.emptySlots).toBe(1);
    expect(seen[2]!.capacity).toBe(4);
  });

  it("a slot's rail is a snapshot — later fires don't leak into it", () => {
    const seen: RailView[] = [];
    resolveCascade([railSpy(901, seen), railSpy(902, seen)], makeCtx({ unlockedSlots: 5 }), neverCalledRng);
    expect(seen[0]!.firedSoFar).toHaveLength(0);
  });

  it('a crew member who does not trigger is not in firedSoFar', () => {
    const seen: RailView[] = [];
    resolveCascade([railSpy(901, seen, false), railSpy(902, seen)], makeCtx(), neverCalledRng);
    expect(seen[1]!.firedSoFar).toHaveLength(0);
  });

  it('the Mimic copies from its own seat and tags the copied slot', () => {
    const seen: RailView[] = [];
    const slots = [railSpy(901, seen), crew.shark, crew.mimic];
    const { events } = resolveCascade(slots, makeCtx({ rollResult: 'NATURAL' }), neverCalledRng);
    const mimicEvent = events.find((e) => e.crewId === crew.mimic.id);
    expect(mimicEvent?.copyOfSlot).toBe(0);
    expect(mimicEvent?.barkCrewId).toBe(901);
    // The spy ran twice: once in slot 0, once as the Mimic's copy in slot 2.
    expect(seen.map((r) => r.slotIndex)).toEqual([0, 2]);
  });

  it('a plain fire carries no copy or cause tags', () => {
    const { events } = resolveCascade([crew.hypeTrainHolly], makeCtx({ rollResult: 'POINT_HIT' }), neverCalledRng);
    expect(events[0]).not.toHaveProperty('copyOfSlot');
    expect(events[0]).not.toHaveProperty('causeSlot');
  });

  it('causeSlot on an ExecuteResult reaches the event', () => {
    const reactor: CrewMember = {
      id: 950, name: 'Reactor', abilityCategory: 'PAYOUT', cooldownType: 'none', cooldownState: 0,
      visualId: 'r', rarity: 'Starter',
      trigger: (_ctx, rail) => rail.firedSoFar.some((f) => f.slotIndex === rail.slotIndex - 1),
      apply: (ctx, _rd, rail) => ({
        context: { ...ctx, additives: ctx.additives + 100 }, newCooldown: 0, causeSlot: rail.slotIndex - 1,
      }),
      execute(ctx, rd) { return runCrew(this, ctx, rd); },
    };
    const { events } = resolveCascade([crew.hypeTrainHolly, reactor], makeCtx({ rollResult: 'POINT_HIT' }), neverCalledRng);
    expect(events.map((e) => [e.slotIndex, e.causeSlot])).toEqual([[0, undefined], [1, 0]]);
  });
});

// ---------------------------------------------------------------------------
// KI-085 — the Mimic copying a once-per-shooter save
// ---------------------------------------------------------------------------

describe('KI-085 — the Mimic and once-per-shooter saves', () => {
  const sevenOut = (): TurnContext => makeCtx({
    rollResult: 'SEVEN_OUT', activePoint: 6, dice: [3, 4], diceTotal: 7, shooters: 4,
    bets: makeBets({ passLine: 1000 }),
  });
  const pointHit = (): TurnContext => makeCtx({ rollResult: 'POINT_HIT', activePoint: 6, dice: [3, 3], diceTotal: 6, markerTargetCents: 100000 });

  it('is spent for the shooter after copying a save, then free again for the next shooter', () => {
    const first = resolveCascade([crew.luckyCharm, crew.mimic], sevenOut(), neverCalledRng);
    expect(first.events.map((e) => e.crewId)).toEqual([crew.luckyCharm.id, crew.mimic.id]);
    const mimicAfter = first.updatedCrewSlots[1]!;
    expect(mimicAfter.cooldownType).toBe('per_shooter');
    expect(mimicAfter.cooldownState).toBe(1);

    // The server frees per_shooter cooldowns when the next shooter steps up.
    const nextShooter = first.updatedCrewSlots.map((m) =>
      m && m.cooldownType === 'per_shooter' ? { ...m, cooldownState: 0 } : m);
    nextShooter[0] = crew.shark;
    const second = resolveCascade(nextShooter, pointHit(), neverCalledRng);
    expect(second.events.map((e) => e.crewId)).toEqual([crew.shark.id, crew.mimic.id]);
  });

  it('copying an ordinary crew member leaves it ready', () => {
    const r = resolveCascade([crew.shark, crew.mimic], pointHit(), neverCalledRng);
    expect(r.updatedCrewSlots[1]!.cooldownState).toBe(0);
  });
});

describe('KI-086 — the Mimic copying the Floor Walker', () => {
  it('refunds the Pass Line once, and the copy does not spend the Mimic', () => {
    const ctx = makeCtx({
      rollResult: 'SEVEN_OUT', activePoint: 6, dice: [3, 4], diceTotal: 7, shooters: 4,
      bets: makeBets({ passLine: 1000 }),
    });
    const r = resolveCascade([crew.floorWalker, crew.mimic], ctx, neverCalledRng);
    expect(r.finalContext.baseStakeReturned).toBe(1000);
    expect(r.updatedCrewSlots[1]!.cooldownState).toBe(0);
  });
});
