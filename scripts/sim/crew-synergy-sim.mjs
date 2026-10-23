// FB-043 Phase 3 — the crew synergy sim.
// Run: npm run build -w @battlecraps/shared && node scripts/sim/crew-synergy-sim.mjs [mode]
//
// Monte Carlo of whole runs (Floor 1 → The Architect) on the REAL shared engine —
// resolveRoll → base Hype tick → resolveCascade (all 52 crew, the rules of the rail,
// memory, tally, slot effects, benched seats) → settleTurn — with every boss rule as
// rolls.ts runs it (the boss model is gauntlet-economy-sim.mjs's, kept in step), and a
// REAL pub: the draft (3 cards through marker 2, then 2; Starter-only first pubs; the
// rarity gate by marker cleared; FB-043 minFloor), hire costs (RARITY × max bet),
// replacing a seated crew member (no selling), the Cannibal's feed, and Buy Another Round
// (a re-draw whose price climbs within one pub visit).
//
// What it models that the economy sim doesn't: the 22 rail crew; the server's Insomniac
// ticks (shooter count, blank streak, Sarge's clock), the blank streak resetting after the
// Pressure Cooker fires, per-shooter cooldown resets, the Old Pro's 15% ceiling, the
// Emissary's blackout as benched seats (the Bodyguard), Le Prix's charm candidates (the
// Scapegoat / Bodyguard), the Martyr's save, the Apprentice's graduation, the Loan Shark's
// collection at each clear.
//
// Players ("policies"):
//   classic-greedy  smart player, the classic 30 only — the BASELINE (mixed build)
//   full-greedy     the same smart player with all 52 — finds combos on its own
//   classic-cash / classic-hype  the smart player restricted to one style
//   <combo>         a player chasing one named combo (FB-043 §6), buying rounds for pieces
//   chaos           takes a random card into a random slot (a casual player)
// The smart player scores every option (each card × each seat, or skip) by replaying the
// same 60 dice on the candidate rail (common random numbers) at the coming marker.
//
// Modes:
//   headline  every policy, whole runs (default)
//   early     Floors 1–3 from a new run (does early synergy break anything?)
//   rounds    Buy Another Round price curves
//   loner     the Loner's rate / cap
//   circus    Ringleader + Collector (+ Roadie, + Streaker) runaway
//   tune      tuning sweeps on finished rails (Feedback, Loan Shark, Circus, Full House, Lone Wolf, Mirror Hall, Bank, single pieces)
//   combos    each combo's finished rail vs classic rails, isolated at four fights
//   edges     isolated boss fights + rule edge cases (Loan Shark default, Insomniac trap,
//             Martyr, Scapegoat / Bodyguard, Fence vs Commander, Union Rep Hype, copy caps)
//   solo      every crew member alone — the solo-value table the players use
//   all       everything
// Env: SIM_N (runs per row, default 1500; smart players use SIM_N_SMART, default 400),
//      SIM_SEED (default 43 — deterministic).
import {
  resolveRoll, resolveCascade, settleTurn, getBaseHypeTick, getMaxBet, getMinBet, getTideStage,
  BOSS_RULE_HOOKS, GAUNTLET, getCrewCashBaseCents, OPENING_BANKROLL_CENTS, getCrewHireCost,
  allCrewTemplates, getCrewTemplate, isDraftableOnFloor, charmCandidates, guardedSlots,
  blankTicksForSlots, applySlotEffects, collectLoanSharkDebts, feedCannibal, isEdible,
  RAIL_CREW_TUNING, resetRailCrewTuning, memList, OLD_PRO_ID, pickSynergyCard, worksWithSeated,
  postBail, fixRollsGranted, SAVE_IDS, PARKED_IDS,
} from '../../packages/shared/dist/index.js';

const MODE = process.argv[2] ?? 'headline';
const N = Number(process.env.SIM_N ?? 1500);
const N_SMART = Number(process.env.SIM_N_SMART ?? 300);

// ── RNG (seeded: every row is reproducible) ──────────────────────────────────
let seed = Number(process.env.SIM_SEED ?? 43) >>> 0;
const rand = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const reseed = (s) => { seed = s >>> 0; };
const d6 = () => 1 + Math.floor(rand() * 6);
const randBelow = (k) => Math.floor(rand() * k);
const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = randBelow(i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; };

const NO_HARD = { hard4: 0, hard6: 0, hard8: 0, hard10: 0 };
const LAST = GAUNTLET.length - 1;
const BOSS = { FORE: 2, SARGE: 5, PRIX: 8, EXEC: 11, HIERO: 14, SOV: 17, CMDR: 20, EMI: 23, ARCH: 26 };
const isBossMarker = (m) => Object.values(BOSS).includes(m);
const SOV_PARAMS = GAUNTLET[BOSS.SOV].boss.ruleParams, CMDR_PARAMS = GAUNTLET[BOSS.CMDR].boss.ruleParams;
const EMI_PARAMS = GAUNTLET[BOSS.EMI].boss.ruleParams, FORE_PARAMS = GAUNTLET[BOSS.FORE].boss.ruleParams;
const SARGE_PARAMS = GAUNTLET[BOSS.SARGE].boss.ruleParams, PRIX_PARAMS = GAUNTLET[BOSS.PRIX].boss.ruleParams;
for (const [p, r] of [[SOV_PARAMS, 'TIDAL_SURGE'], [CMDR_PARAMS, 'ORBITAL_DECAY'], [EMI_PARAMS, 'TRANSMISSION_DELAY'],
  [FORE_PARAMS, 'EXTORTION_FEE'], [SARGE_PARAMS, 'DOUBLE_TIME'], [PRIX_PARAMS, 'DISABLE_CREW']]) {
  if (p.rule !== r) throw new Error(`${r} params changed — update the sim`);
}
const EMPTY_PACKET = { additives: 0, hype: 0, multipliers: [] };
const targetOf = (m) => GAUNTLET[m].targetCents;
const compsFor = (m) => ({
  vig: m > BOSS.FORE, jacket: m > BOSS.SARGE, keepsake: m > BOSS.PRIX, boardSeat: m > BOSS.EXEC,
  covenant: m > BOSS.HIERO, poseidon: m > BOSS.SOV, cargo: m > BOSS.CMDR, frequency: m > BOSS.EMI,
});
const slotsFor = (m) => (m > BOSS.CMDR ? 5 : m > BOSS.EXEC ? 4 : 3);
const floorOf = (m) => Math.floor(m / 3) + 1;

// ── Crew ─────────────────────────────────────────────────────────────────────
const TEMPLATES = allCrewTemplates();
const T = (id) => getCrewTemplate(id);
if (TEMPLATES.length !== 55) throw new Error('expected 55 crew');
const NAME = Object.fromEntries(TEMPLATES.map((c) => [c.id, c.name.replace(/^The /, '').replace(/"/g, '')]));
const fresh = (id, memory) => ({ ...T(id), cooldownState: 0, ...(memory ? { memory } : {}) });
const RARITY_TIER = { Starter: 0, Common: 1, Uncommon: 2, Rare: 3, Epic: 4, Legendary: 5 };
// The draft's rarity gate (pubDraft.ts): Uncommon ≤ 5, Rare ≤ 11, Epic ≤ 17, Legendary after.
// AVAIL moves it and the late rail crew's cost for the late-breaker study (defaults = shipped).
const AVAIL = { epicAfter: 12, legendaryAfter: 18, railEpicMult: null, railLegendaryMult: null, synergyLate: false };
const maxRarityTier = (cleared) => (cleared <= 5 ? 2 : cleared < AVAIL.epicAfter ? 3 : cleared < AVAIL.legendaryAfter ? 4 : 5);
const MANUAL = new Set([3]);            // the Mechanic needs a player's freeze — never drafted by the bots
const HARDWAY_ONLY = new Set([4, 7]);   // no hardway bets in the sim → no value

const asIds = (crew) => crew.map((c) => (c ? { crewId: c.id } : null));
const toStored = (crew) => crew.map((c) => (c ? { crewId: c.id, cooldownState: c.cooldownState, ...(c.memory ? { memory: c.memory } : {}) } : null));
const fromStored = (slots) => {
  const out = slots.map((s) => (s ? { ...T(s.crewId), cooldownState: s.cooldownState, ...(s.memory && Object.keys(s.memory).length ? { memory: s.memory } : {}) } : null));
  while (out.length < 5) out.push(null);
  return out;
};

// ── Combo signatures (FB-043 §6), detected on each roll ──────────────────────
const COMBOS = ['feedback', 'bank', 'burn', 'fallguy', 'longshift', 'graduate', 'mirrorhall', 'lonewolf', 'glutton', 'circus', 'fullhouse',
  // The survival Legendaries (2026-10-19): an escape, a bail, a fixed boss (3+ rolls off in a boss fight),
  // a forced save that kept the shooter, an eaten save that kept the shooter.
  'getaway', 'bail', 'fixed', 'ringsave', 'devour'];
function eventGains(ctx, events) {
  let hype = ctx.hype, add = ctx.additives, mlen = ctx.multipliers.length;
  return events.map((e) => {
    const d = e.contextDelta;
    const g = { hype: 0, cash: 0, mults: [] };
    if (d.hype !== undefined) { g.hype = d.hype - hype; hype = d.hype; }
    if (d.additives !== undefined) { g.cash = d.additives - add; add = d.additives; }
    if (d.multipliers !== undefined) { g.mults = d.multipliers.slice(mlen); mlen = d.multipliers.length; }
    return { ...e, g };
  });
}

// ── One marker ───────────────────────────────────────────────────────────────
// st: { bankroll, crew[5], slots, comps, stats } — the boss model follows rolls.ts.
function playMarker(m, st) {
  const target = targetOf(m), cashBase = getCrewCashBaseCents(m), comps = st.comps, S = st.stats;
  const startShooters = 5 + (comps.jacket ? 1 : 0);
  let bankroll = st.bankroll, shooters = startShooters, hype = 1.0, streak = 0;
  let phase = 'COME_OUT', point = null, prevTotal = null, shooterRolls = 0, blankStreak = 0;
  let bets = { passLine: 0, odds: 0, hardways: { ...NO_HARD } };
  const cnt = {}; const c = (b) => cnt[b] ?? 0;
  if (m === BOSS.EXEC) cnt[BOSS.EXEC] = 2;
  let sevenOuts = 0, pending = 0, covenantSpent = false, rolls = 0, transit = EMPTY_PACKET, dark = 0, cut = 0, hazard = 0;
  const isBoss = (b) => m === b;
  const archConv = m === BOSS.ARCH;
  let fixed = false, fixedInFight = 0;   // the Fixer: this roll the boss's rule is off
  const ROOM_ORDER = archConv ? shuffle([BOSS.FORE, BOSS.SARGE, BOSS.PRIX, BOSS.EXEC, BOSS.HIERO, BOSS.SOV, BOSS.CMDR, BOSS.EMI]) : [];
  const rooms = new Set(archConv ? [ROOM_ORDER[0]] : []);
  const on = (b) => !fixed && (isBoss(b) || rooms.has(b));
  const pickCharm = () => { const k = charmCandidates(asIds(st.crew), st.slots); return k.length ? k[randBelow(k.length)] : 0; };
  const enterRoom = (b) => { cnt[b] = b === BOSS.EXEC ? 2 : b === BOSS.PRIX ? pickCharm() : 0; };
  if (archConv) enterRoom(ROOM_ORDER[0]);
  if (isBoss(BOSS.PRIX)) cnt[BOSS.PRIX] = pickCharm();
  if (RAIL_CREW_TUNING.fixer.restOfShooter && (st.fixOff ?? 0) > 1e8) st.fixOff = 0;
  const end = (cleared, death = null) => ({ cleared, bankroll, rolls, death });
  const hasOldPro = () => st.crew.some((x) => x && x.id === OLD_PRO_ID);

  for (let guard = 0; guard < 6000; guard++) {
    if (phase === 'COME_OUT' && bets.passLine === 0) {
      const minBet = getMinBet(m);
      const maxBet = getMaxBet(m, 0, hasOldPro() ? 0.15 : 0.10);
      if (bankroll < minBet) return end(false, 'broke');
      const stake = Math.min(maxBet, bankroll);
      bankroll -= stake; bets = { ...bets, passLine: stake };
    }
    const tide = on(BOSS.SOV) ? getTideStage(SOV_PARAMS, c(BOSS.SOV)).effect : null;

    // The Fixer: a roll owed to them takes every boss rule off.
    fixed = (st.fixOff ?? 0) > 0;
    if (fixed) { st.fixOff--; if (isBossMarker(m)) fixedInFight++; }
    if (fixedInFight >= 3) hit(S, 'fixed', m);
    const preHype = hype;
    const dice = [d6(), d6()];
    let ctx = resolveRoll(dice, {
      phase, currentPoint: point, bets, hype, mechanicFreeze: null, previousRollTotal: prevTotal,
      shooterRollCount: shooterRolls, pointPhaseBlankStreak: blankStreak, markerTargetCents: target,
      crewCashBaseCents: cashBase, shooters, unlockedSlots: st.slots,
    });
    const poseidonBlocks = comps.poseidon && shooterRolls === 0 && ctx.rollResult === 'CRAPS_OUT';
    const tick = ctx.rollResult === 'POINT_HIT' ? getBaseHypeTick(streak) : ctx.rollResult === 'NATURAL' ? 0.10
      : ctx.rollResult === 'CRAPS_OUT' && !poseidonBlocks ? -0.05 : 0;
    if (tick !== 0) ctx = { ...ctx, hype: Math.max(1.0, Math.round((ctx.hype + tick) * 10_000) / 10_000) };
    if (poseidonBlocks) ctx = { ...ctx, rollResult: 'NO_RESOLUTION', resolvedBets: { ...ctx.resolvedBets, passLine: ctx.bets.passLine }, flags: { ...ctx.flags, crapsOutBlocked: true } };

    // The Emissary's blackout benches the crew (the Bodyguard's neighbours keep firing).
    const signal = on(BOSS.EMI), blackedOut = signal && dark > 0;
    let bench = null;
    if (blackedOut) {
      const g = guardedSlots(asIds(st.crew), st.slots); bench = new Set();
      for (let i = 0; i < st.slots; i++) if (st.crew[i] && !g.has(i)) bench.add(i);
    }
    const charm = on(BOSS.PRIX);
    const benchedNow = new Set(bench ?? []); if (charm) benchedNow.add(c(BOSS.PRIX));
    const ticks = blankTicksForSlots(asIds(st.crew), st.slots, benchedNow);
    const cascade = resolveCascade(
      st.crew, ctx, () => [d6(), d6()],
      charm ? BOSS_RULE_HOOKS.DISABLE_CREW : undefined, charm ? PRIX_PARAMS : undefined,
      charm ? { bossPointHits: c(BOSS.PRIX), markerIndex: BOSS.PRIX } : undefined,
      bench ? { benchedSlots: bench } : undefined,
    );
    let fc = cascade.finalContext;
    if (on(BOSS.SARGE) && phase === 'POINT_ACTIVE' && fc.rollResult === 'NO_RESOLUTION' && c(BOSS.SARGE) + ticks >= SARGE_PARAMS.rollLimit) {
      fc = { ...fc, rollResult: 'SEVEN_OUT', resolvedBets: { passLine: 0, odds: 0, hardways: { ...NO_HARD } }, flags: { ...fc.flags, clockExpired: true } };
      S.clockOuts++;
      if (ticks === 2) S.insomniacClockOuts++;
    }
    const crewBefore = st.crew;
    st.crew = cascade.updatedCrewSlots;
    // The Fixer's fires this roll → boss rolls off from the next one.
    {
      const granted = fixRollsGranted(cascade.events, crewBefore.map((x) => (x ? x.id : null)));
      // Rest-of-shooter variant: the rule stays off until the shooter changes.
      if (granted > 0 && RAIL_CREW_TUNING.fixer.restOfShooter) st.fixOff = 1e9;
      else st.fixOff = (st.fixOff ?? 0) + granted;
    }

    // ── Instrumentation: fires, combos, records ──
    const ev = eventGains(ctx, cascade.events);
    S.fires += ev.length;
    let causedLinks = 0, forced = 0;
    const srcCount = {};
    for (const e of ev) {
      if (e.causeSlot !== undefined && e.causeSlot === e.slotIndex - 1) causedLinks++;
      if (e.forced) forced++;
      if (e.copyOfSlot === undefined) srcCount[e.slotIndex] = (srcCount[e.slotIndex] ?? 0) + 1;
      for (const s of e.copyOfSlots ?? (e.copyOfSlot !== undefined ? [e.copyOfSlot] : [])) srcCount[s] = (srcCount[s] ?? 0) + 1;
      if (e.crewId === 37 && e.g.hype <= -1.0) hit(S, 'bank', m);
      if (e.crewId === 39 && e.g.mults.some((x) => x >= 2)) hit(S, 'burn', m);
      if (e.crewId === 45 && e.g.mults.some((x) => x >= 3.375 - 1e-9)) hit(S, 'lonewolf', m);
      if (e.crewId === 44 && memList(crewBefore[e.slotIndex]?.memory, 'eaten').length >= 2) hit(S, 'glutton', m);
      if (e.crewId === 47 && st.crew.filter(Boolean).length >= 5) hit(S, 'fullhouse', m);
      if (e.crewId === 29 && ticks === 2) hit(S, 'longshift', m);   // matches shared detectCombos (2026-10-21)
      if (e.crewId === 52 && e.signal === 'HAZARD_PAY' && charm) hazard++;
      if (e.crewId === 51) S.martyrSaves++;
      if (e.forced && SAVE_IDS.has(e.crewId) && ctx.rollResult === 'SEVEN_OUT' && fc.rollResult !== 'SEVEN_OUT') hit(S, 'ringsave', m);
      if (e.crewId === 44 && ctx.rollResult === 'SEVEN_OUT' && fc.rollResult !== 'SEVEN_OUT') hit(S, 'devour', m);
      if (e.crewId === 41) S.maxCollector = Math.max(S.maxCollector, ...e.g.mults);
      for (const x of e.g.mults) S.maxMult = Math.max(S.maxMult, x);
    }
    if (causedLinks >= 3) hit(S, 'feedback', m);
    if (forced >= 4) hit(S, 'circus', m);
    if (Object.values(srcCount).some((k) => k >= 3)) hit(S, 'mirrorhall', m);
    if (hazard >= 3) hit(S, 'fallguy', m);
    S.maxRollFires = Math.max(S.maxRollFires, ev.length);
    for (const v of Object.values(srcCount)) S.maxSameAbility = Math.max(S.maxSameAbility, v);

    // Slot effects (the Martyr leaving / boosting, the Apprentice graduating).
    if (cascade.slotEffects.length > 0) {
      for (const e of cascade.slotEffects) {
        if (e.becomes !== undefined && e.becomes !== null && crewBefore[e.slot]?.id === 42) { hit(S, 'graduate', m); S.graduations.push(e.becomes); }
      }
      st.crew = fromStored(applySlotEffects(toStored(st.crew), cascade.slotEffects));
    }

    // Vig → (Emissary: signal lag) → escrow hold
    let add = fc.additives;
    if (comps.vig && add > 0) add = Math.round(add * 1.2 / 100) * 100;
    if (signal) {
      const sevenOutNow = fc.rollResult === 'SEVEN_OUT';
      const sent = { additives: add, hype: Math.round((fc.hype - ctx.hype) * 10_000) / 10_000, multipliers: fc.multipliers.slice(ctx.multipliers.length) };
      const landed = sevenOutNow ? EMPTY_PACKET : transit;
      fc = { ...fc, hype: Math.round((ctx.hype + landed.hype) * 10_000) / 10_000, multipliers: [...ctx.multipliers, ...landed.multipliers] };
      add = landed.additives;
      transit = sevenOutNow ? EMPTY_PACKET : sent;
      dark = sevenOutNow ? EMI_PARAMS.blackoutRolls : Math.max(0, dark - 1);
    }
    const escrow = on(BOSS.HIERO);
    const held = escrow ? add : 0;
    fc = { ...fc, additives: escrow ? 0 : add };

    let payout = settleTurn(fc);
    if (on(BOSS.FORE) || (fixed && isBoss(BOSS.FORE))) {
      const profit = payout - fc.baseStakeReturned;
      const tax = profit > 0 ? Math.round(profit * FORE_PARAMS.taxPct / 100) * 100 : 0;
      if (!fixed) payout -= tax;
      cut += tax;
    }
    const r = fc.rollResult;
    const bad = r === 'CRAPS_OUT' || r === 'SEVEN_OUT', good = r === 'NATURAL' || r === 'POINT_HIT';
    if (on(BOSS.EXEC)) {
      if (bad && c(BOSS.EXEC) === 0) { rolls++; return end(false, 'pip'); }
      if (c(BOSS.EXEC) === 4) { const gp = payout - fc.baseStakeReturned; if (gp > 0) payout += Math.round(gp * 0.15 / 100) * 100; }
    }
    bankroll += payout;
    const over = (payout - fc.baseStakeReturned) / target;
    S.maxRollOverTarget = Math.max(S.maxRollOverTarget, over);
    const bucket = m < 9 ? 0 : m < 18 ? 1 : 2;
    S.maxRollBucket[bucket] = Math.max(S.maxRollBucket[bucket], over);
    if (comps.frequency && r === 'NATURAL' && phase === 'COME_OUT') bankroll += Math.round(target * 0.03 / 100) * 100;
    const withHype = (x) => Math.floor(x * fc.hype / 100) * 100;
    if (escrow) {
      const offering = pending + held;
      if (r === 'SEVEN_OUT' || good) { bankroll += Math.floor(withHype(offering) * (r === 'SEVEN_OUT' ? 0.25 : 1) / 100) * 100; pending = 0; }
      else pending = offering;
    }
    if (tide === 'UNDERTOW' && r === 'SEVEN_OUT') bankroll -= Math.floor(bankroll * SOV_PARAMS.undertowPct / 100) * 100;

    // ── Advance state ──
    rolls++;
    const sevenOut = r === 'SEVEN_OUT';
    const escaped = sevenOut && fc.flags.escaped === true;
    const covenantSaves = sevenOut && !escaped && comps.covenant && !covenantSpent;
    let bailed = false;
    if (sevenOut && !escaped && !covenantSaves) {
      const benchedNow2 = new Set(bench ?? []); if (charm) benchedNow2.add(c(BOSS.PRIX));
      const bail = postBail(toStored(st.crew), st.slots, benchedNow2, m, getMaxBet(m), bankroll, getMinBet(m), shooters);
      if (bail.posted) { bankroll -= bail.costCents; st.crew = fromStored(bail.slots); bailed = true; S.bails++; S.bailCents += bail.costCents; hit(S, 'bail', m); }
    }
    if (escaped) { S.escapes++; hit(S, 'getaway', m); }
    const kept = escaped || covenantSaves || bailed;
    const lost = tide === 'HIGH_TIDE' ? SOV_PARAMS.waveShooters : 1;
    bets = fc.resolvedBets ?? bets;
    const wasPoint = phase === 'POINT_ACTIVE';
    prevTotal = fc.diceTotal;
    shooterRolls += r === 'NO_RESOLUTION' && wasPoint && !fc.flags.crapsOutBlocked ? ticks : 1;
    switch (r) {
      case 'POINT_SET': phase = 'POINT_ACTIVE'; point = fc.diceTotal; blankStreak = 0; hype = fc.hype; break;
      case 'POINT_HIT': phase = 'COME_OUT'; point = null; streak++; blankStreak = 0; hype = fc.hype; break;
      case 'NATURAL': case 'CRAPS_OUT': hype = fc.hype; blankStreak = 0; break;
      case 'NO_RESOLUTION':
        if (wasPoint) blankStreak = blankStreak + ticks >= 5 ? 0 : blankStreak + ticks;
        hype = fc.hype; break;
      case 'SEVEN_OUT': {
        const cascadeDelta = Math.max(0, fc.hype - preHype);
        if (on(BOSS.CMDR)) hype = Math.max(1.0, 1.0 + cascadeDelta);
        else hype = Math.max(1.0, (comps.keepsake ? 1.0 + (preHype - 1.0) / 2 : 1.0) + cascadeDelta);
        phase = 'COME_OUT'; point = null; streak = 0; blankStreak = 0;
        if (covenantSaves) covenantSpent = true;
        if (kept) { /* the shooter stays */ }
        else {
          shooters = Math.max(0, shooters - lost); shooterRolls = 0; prevTotal = null; S.shootersLost += lost;
          if (RAIL_CREW_TUNING.fixer.restOfShooter && st.fixOff > 1e8) st.fixOff = 0;
          st.crew = st.crew.map((x) => (x && x.cooldownType === 'per_shooter' ? { ...x, cooldownState: 0 } : x));
        }
        break;
      }
      default: break;
    }
    S.maxHype = Math.max(S.maxHype, hype);
    if (phase === 'COME_OUT' && r !== 'NO_RESOLUTION') bets = { ...bets, passLine: 0, odds: 0 };

    if (on(BOSS.EXEC)) cnt[BOSS.EXEC] = Math.max(0, Math.min(4, c(BOSS.EXEC) + (good ? 1 : bad ? -1 : 0)));
    if (on(BOSS.SARGE)) cnt[BOSS.SARGE] = r === 'NO_RESOLUTION' ? c(BOSS.SARGE) + ticks : 0;
    if (on(BOSS.PRIX) && (good || bad)) cnt[BOSS.PRIX] = pickCharm();
    if (on(BOSS.SOV) && (good || bad)) cnt[BOSS.SOV] = (c(BOSS.SOV) + 1) % 4;

    const onTable = bets.passLine + bets.odds;
    const clears = isBoss(BOSS.FORE) ? cut >= FORE_PARAMS.payoffCents : bankroll + onTable >= target;
    if (clears) {
      bankroll += onTable + (escrow ? withHype(pending) : pending) + transit.additives;
      // The Loan Sharks collect (debt × interest; can't pay → take it all and leave).
      const coll = collectLoanSharkDebts(toStored(st.crew), bankroll);
      if (coll.collections.length > 0) {
        for (const k of coll.collections) { S.loanCollections++; S.loanPaidCents += k.paidCents; if (k.left) S.loanDefaults++; }
        bankroll = coll.bankrollCents; st.crew = fromStored(coll.slots);
      }
      return end(true);
    }
    if (on(BOSS.CMDR) && !sevenOut && hype > 1.0) hype = Math.round((1 + (hype - 1) * (1 - CMDR_PARAMS.bleedPct)) * 10_000) / 10_000;
    if (archConv && sevenOut && !fixed && !(escaped && RAIL_CREW_TUNING.getaway.blocksRoom)) {
      if (on(BOSS.EMI)) dark = EMI_PARAMS.blackoutRolls;
      sevenOuts++;
      const next = ROOM_ORDER[sevenOuts];
      if (next !== undefined) { rooms.add(next); enterRoom(next); }
    }
    if (shooters <= 0) return end(false, 'shooters');
  }
  return end(false, 'guard');
}

function hit(S, combo, m) {
  S.combo[combo] = (S.combo[combo] ?? 0) + 1;
  if (S.comboFirst[combo] === undefined) S.comboFirst[combo] = m;
}

// ── Rail value (the smart player's eye): the same dice on each candidate rail ──
const EVAL_ROLLS = 48;
// What the smart player thinks a shooter is worth, in max bets (so it can see survival crew).
const SHOOTER_VALUE = Number(process.env.SIM_SHOOTER_VALUE ?? 4);
function makeDiceTape(k) { return Array.from({ length: k }, () => [d6(), d6(), d6(), d6(), d6(), d6()]); }
function railValue(crewIn, slots, m, tape) {
  let crew = crewIn.map((x) => (x ? { ...x } : null));
  const target = targetOf(m), cashBase = getCrewCashBaseCents(m);
  const maxBet = getMaxBet(m, 0, crew.some((x) => x && x.id === OLD_PRO_ID) ? 0.15 : 0.10);
  let hype = 1, phase = 'COME_OUT', point = null, prev = null, sr = 0, bs = 0, streak = 0, net = 0;
  const bets0 = { passLine: maxBet, odds: 0, hardways: { ...NO_HARD } };
  for (const t of tape) {
    let extra = 2;
    const rd = () => { const a = t[extra % 6], b = t[(extra + 1) % 6]; extra += 2; return [a, b]; };
    let ctx = resolveRoll([t[0], t[1]], { phase, currentPoint: point, bets: bets0, hype, mechanicFreeze: null, previousRollTotal: prev,
      shooterRollCount: sr, pointPhaseBlankStreak: bs, markerTargetCents: target, crewCashBaseCents: cashBase, shooters: 5, unlockedSlots: slots });
    const tick = ctx.rollResult === 'POINT_HIT' ? getBaseHypeTick(streak) : ctx.rollResult === 'NATURAL' ? 0.10 : ctx.rollResult === 'CRAPS_OUT' ? -0.05 : 0;
    if (tick !== 0) ctx = { ...ctx, hype: Math.max(1, Math.round((ctx.hype + tick) * 10_000) / 10_000) };
    const res = resolveCascade(crew, ctx, rd);
    crew = res.slotEffects.length ? fromStored(applySlotEffects(toStored(res.updatedCrewSlots), res.slotEffects)) : res.updatedCrewSlots;
    const fc = res.finalContext;
    const r = fc.rollResult;
    // Net of a round of betting: what the roll returned minus what was staked on it when it resolved.
    if (r !== 'NO_RESOLUTION' && r !== 'POINT_SET') net += settleTurn(fc) - maxBet;
    else net += settleTurn(fc);
    sr = r === 'SEVEN_OUT' ? 0 : sr + 1; prev = fc.diceTotal;
    if (r === 'POINT_SET') { phase = 'POINT_ACTIVE'; point = fc.diceTotal; bs = 0; hype = fc.hype; }
    else if (r === 'POINT_HIT') { phase = 'COME_OUT'; point = null; streak++; bs = 0; hype = fc.hype; }
    else if (r === 'SEVEN_OUT') {
      phase = 'COME_OUT'; point = null; streak = 0; bs = 0; hype = Math.max(1, 1 + Math.max(0, fc.hype - ctx.hype));
      let kept = fc.flags.escaped === true;
      if (!kept) {
        const bail = postBail(toStored(crew), slots, new Set(), m, maxBet, 1e15, 0);
        if (bail.posted) { net -= bail.costCents / 1; crew = fromStored(bail.slots); kept = true; }
      }
      if (!kept) { net -= SHOOTER_VALUE * maxBet; crew = crew.map((x) => (x && x.cooldownType === 'per_shooter' ? { ...x, cooldownState: 0 } : x)); }
    }
    else if (r === 'NO_RESOLUTION') { bs = bs + 1 >= 5 ? 0 : bs + 1; hype = fc.hype; }
    else hype = fc.hype;
  }
  // The Loan Shark's debt comes due.
  for (const x of crew) if (x && x.id === 40) net -= Math.round((x.memory?.debt ?? 0) * RAIL_CREW_TUNING.loanShark.interest);
  return net / maxBet / tape.length;
}

// ── Players ──────────────────────────────────────────────────────────────────
const HYPE_IDS = [11, 16, 19, 20, 21, 22, 26, 27, 10, 15, 12];
const CASH_IDS = [8, 6, 25, 24, 23, 17, 18, 28, 30, 29];
const any = (...ids) => ({ any: new Set(ids.flat()) });
const free = { free: true }, empty = { empty: true };
const cat = (c) => ({ cat: c });
const fits = (spec, id) => spec.any ? spec.any.has(id) : spec.cat ? T(id).abilityCategory === spec.cat : typeof spec === 'number' ? spec === id : false;
// Combo plans by active slot count (3 / 4 / 5): a spec per seat, left → right.
const PLANS = {
  feedback:   { 3: [any(HYPE_IDS), 31, 32], 4: [any(HYPE_IDS), 31, 32, 31], 5: [any(HYPE_IDS), 31, 32, 31, 33] },
  bank:       { 3: [any(HYPE_IDS), any(HYPE_IDS), 37], 4: [any(HYPE_IDS), 46, any(HYPE_IDS), 37], 5: [any(HYPE_IDS), any(HYPE_IDS), 46, any(HYPE_IDS), 37] },
  burn:       { 3: [any(HYPE_IDS), 15, 39], 4: [any(HYPE_IDS), any(HYPE_IDS), 15, 39], 5: [any(HYPE_IDS), any(HYPE_IDS), 15, 39, free] },
  lonewolf:   { 3: [free, 45, empty], 4: [free, 45, empty, empty], 5: [free, 45, empty, empty, empty] },
  graduate:   { 3: [any(9, 8), 42, free], 4: [any(9, 8), 42, free, free], 5: [any(9, 8), 42, free, free, free] },
  glutton:    { 3: [44, free, free], 4: [44, free, free, free], 5: [44, free, free, free, free] },
  circus:     { 3: [any(CASH_IDS), 49, 41], 4: [any(CASH_IDS), any(CASH_IDS), 49, 41], 5: [any(CASH_IDS), any(CASH_IDS), 49, 33, 41] },
  longshift:  { 3: [50, 28, 29], 4: [50, 28, 29, 43], 5: [50, 28, 29, 25, 43] },
  mirrorhall: { 3: [34, any(9, 8), 13], 4: [34, any(9, 8), 13, free], 5: [34, any(9, 8), 13, 36, free] },
  fullhouse:  { 3: [any(CASH_IDS), any(CASH_IDS), 47], 4: [any(CASH_IDS), any(CASH_IDS), any(CASH_IDS), 47], 5: [any(CASH_IDS), any(CASH_IDS), any(CASH_IDS), any(CASH_IDS), 47] },
  palindrome: { 3: [cat('PAYOUT'), 48, cat('PAYOUT')], 4: [cat('HYPE'), cat('PAYOUT'), cat('PAYOUT'), cat('HYPE')], 5: [cat('HYPE'), cat('PAYOUT'), 48, cat('PAYOUT'), cat('HYPE')] },
  loanshark:  { 3: [40, any(HYPE_IDS), any(HYPE_IDS)], 4: [40, any(HYPE_IDS), any(HYPE_IDS), free], 5: [40, any(HYPE_IDS), any(HYPE_IDS), free, free] },
  martyr:     { 3: [free, 51, free], 4: [free, 51, free, free], 5: [free, 51, free, free, free] },
  // UAT D-5 (2026-10-23): three Starters — the Grinder's blank-roll cash sets off the Hype Man, whose Hype sets off the Wingman.
  grinderloop: { 3: [25, 32, 31], 4: [25, 32, 31, free], 5: [25, 32, 31, free, free] },
  getaway:    { 3: [27, 15, 53], 4: [27, 15, 5, 53], 5: [27, 15, 39, 5, 53] },
  bail:       { 3: [free, free, 54], 4: [free, free, free, 54], 5: [free, free, free, free, 54] },
  fixer:      { 3: [free, 55, 33], 4: [free, free, 55, 33], 5: [free, free, free, 55, 33] },
  ringsaves:  { 3: [1, 15, 49], 4: [1, 15, 49, 5], 5: [1, 13, 49, 15, 5] },
  devour:     { 3: [44, 1, free], 4: [44, 1, free, free], 5: [44, 1, free, free, free] },
  escape:     { 3: [27, 15, 53], 4: [27, 15, 49, 53], 5: [27, 15, 5, 49, 53] },
};

let SOLO = null;   // id → solo value (measured: `solo` mode, or lazily)
function soloValues() {
  if (SOLO) return SOLO;
  SOLO = {};
  const saved = seed; reseed(777);
  const tapes = Array.from({ length: 6 }, () => makeDiceTape(EVAL_ROLLS));
  for (const t of TEMPLATES) {
    const crew = [fresh(t.id), null, null, null, null];
    SOLO[t.id] = tapes.reduce((s, tape) => s + railValue(crew, 3, 9, tape), 0) / tapes.length;
  }
  const none = tapes.reduce((s, tape) => s + railValue([null, null, null, null, null], 3, 9, tape), 0) / tapes.length;
  for (const id of Object.keys(SOLO)) SOLO[id] -= none;
  reseed(saved);
  return SOLO;
}

// The economy sim's lineups (gauntlet-economy-sim.mjs) — the fidelity control.
const LINEUP_IDS = { mixed: [24, 17, 26, 19, 18], cash: [24, 25, 17, 18, 23] };
const POLICY_DEFS = {
  'econ-mixed':     { kind: 'lineup', lineup: 'mixed', pool: 'classic', label: 'Control: economy sim mixed lineup (Starters, fixed)', rounds: false },
  'econ-cash':      { kind: 'lineup', lineup: 'cash', pool: 'classic', label: 'Control: economy sim cash lineup (Starters, fixed)', rounds: false },
  'classic-greedy': { kind: 'smart', pool: 'classic', label: 'Smart player, classic 30 (BASELINE)' },
  'full-greedy':    { kind: 'smart', pool: 'all', label: 'Smart player, all 52' },
  'classic-cash':   { kind: 'smart', pool: 'classic', only: 'cash', label: 'Smart player, classic cash crew only' },
  'classic-hype':   { kind: 'smart', pool: 'classic', only: 'hype', label: 'Smart player, classic Hype crew only' },
  chaos:            { kind: 'chaos', pool: 'all', label: 'Casual player — random card, random seat' },
  hold:             { kind: 'hold', pool: 'all', label: 'Keeps the rail as it is (planted-combo tests)', rounds: false },
  ...Object.fromEntries(Object.keys(PLANS).map((k) => [k, { kind: 'plan', plan: k, pool: 'all', label: `Chases: ${k}` }])),
};

// Tuning presets: 'design' = the crew files' starting values; 'proposed' = the Phase 3 changes.
// 'shipped' = the signed-off defaults (2026-10-18). The late buffs go on top of it.
const LATE_BUFFS = {
  collector:  { collector: { perFireHundredths: 2 } },
  cannibal:   { cannibal: { mealScale: 2.0 } },
  ringleader: { ringleader: { forcedScale: 1.5, alsoNaturals: true } },
  loner:      { loner: { perEmpty: 2.0 } },
  palindrome: { palindrome: { mult: 3 } },
  streaker:   { streaker: { perRoll: 0.2 } },
};
const TUNING_PRESETS = {
  shipped: {},
  ...Object.fromEntries(Object.entries(LATE_BUFFS).map(([k, v]) => [`late-${k}`, v])),
  'late-all': Object.assign({}, ...Object.values(LATE_BUFFS)),
};
const PRESET = process.env.SIM_TUNING ?? 'shipped';
function applyPreset(name) { resetRailCrewTuning(); for (const [k, v] of Object.entries(TUNING_PRESETS[name])) Object.assign(RAIL_CREW_TUNING[k], v); }

// Buy Another Round — signed off: 0.5× max bet, ×2 per round, not at the opening pub, ≤ 3 a visit.
const ROUNDS = { base: 0.5, growth: 2.0, maxPerPub: 3, atOpening: false };
// Pub features signed off 2026-10-18: one synergy card per draft; free dismissal.
const PUB = { synergyCard: process.env.SIM_SYNERGY !== '0', dismissal: process.env.SIM_DISMISS !== '0' };

function poolFor(policy, m, st, unlock) {
  const cleared = m - 1, starterOnly = m <= 1, nextFloor = floorOf(m);
  const seated = new Set(st.crew.filter(Boolean).map((x) => x.id));
  return TEMPLATES.filter((t) => {
    if (seated.has(t.id) || MANUAL.has(t.id) || PARKED_IDS.has(t.id)) return false;
    if (!isDraftableOnFloor(t.id, nextFloor)) return false;
    if (unlock === 'classic' && t.id > 30) return false;
    if (unlock === 'new' && !(t.rarity === 'Starter')) return false;
    if (starterOnly) return t.rarity === 'Starter';
    return RARITY_TIER[t.rarity] <= maxRarityTier(cleared);
  });
}

function hireCost(m, t) {
  if (m === 0) return 0;
  const lateMult = t.id > 30 ? (t.rarity === 'Epic' ? AVAIL.railEpicMult : t.rarity === 'Legendary' ? AVAIL.railLegendaryMult : null) : null;
  return lateMult === null ? getCrewHireCost(t.rarity, targetOf(m - 1)) : lateMult * Math.floor(targetOf(m - 1) * 0.10);
}
function roundPrice(m, k) {
  const base = Math.floor(targetOf(Math.max(0, m - 1)) * 0.10);
  return Math.max(100, Math.round(ROUNDS.base * base * ROUNDS.growth ** k / 100) * 100);
}

// Planned player: which (card, seat) advances the plan; else the best solo filler.
function planSpec(policy, st) {
  if (policy.plan === 'lonewolf' && (policy.dismiss || PUB.dismissal) && !st.crew.some((x) => x && x.id === 45)) {
    return Array.from({ length: st.slots }, (_, i) => (i === 1 ? 45 : free));
  }
  return PLANS[policy.plan][st.slots];
}
function planChoice(policy, offer, st) {
  const spec = planSpec(policy, st);
  const solo = soloValues();
  let best = null;
  for (const card of offer) {
    for (let p = 0; p < st.slots; p++) {
      const sp = spec[p], cur = st.crew[p];
      if (sp.empty || sp.free) continue;
      if (fits(sp, card.id) && !(cur && fits(sp, cur.id))) {
        const score = 1000 - p;
        if (!best || score > best.score) best = { card, slot: p, score, piece: true };
      }
    }
  }
  if (best) return best;
  for (const card of offer) {
    if (HARDWAY_ONLY.has(card.id)) continue;
    for (let p = 0; p < st.slots; p++) {
      const sp = spec[p], cur = st.crew[p];
      if (sp.empty) continue;
      if (!sp.free && cur && fits(sp, cur.id)) continue;   // a plan piece is in place
      const gain = solo[card.id] - (cur ? solo[cur.id] : 0);
      if (gain > 0.02 && (!best || gain > best.score)) best = { card, slot: p, score: gain, piece: false };
    }
  }
  return best;
}
function planMissing(policy, st, pool) {
  const spec = planSpec(policy, st);
  return spec.some((sp, p) => !sp.empty && !sp.free && !(st.crew[p] && fits(sp, st.crew[p].id)) && pool.some((t) => fits(sp, t.id)));
}

// eye = { tape, now }: one dice tape and the current rail's value, shared by every offer in a pub.
function smartChoice(policy, offer, st, m, eye) {
  const val = (crew) => railValue(crew, st.slots, m, eye.tape);
  const now = eye.now;
  let best = null;
  for (const card of offer) {
    if (HARDWAY_ONLY.has(card.id)) continue;
    if (policy.only === 'cash' && !CASH_IDS.includes(card.id)) continue;
    if (policy.only === 'hype' && !HYPE_IDS.includes(card.id)) continue;
    for (let p = 0; p < st.slots; p++) {
      let crew = st.crew.map((x, i) => (i === p ? fresh(card.id) : x));
      // Look one pub ahead for the Cannibal: value it as if it had eaten the crew member to its right.
      if (card.id === 44) {
        const fed = feedCannibal(toStored(crew), p, st.slots);
        if (fed.ok) crew = fromStored(fed.slots);
      }
      const gain = val(crew) - now;
      if (!best || gain > best.score) best = { card, slot: p, score: gain, piece: gain > 0.05 };
    }
  }
  if (!best || best.score <= 0.01) return null;
  // Value for money: the gain over ~30 rolls (≈ 2–3 markers) must cover the hire (in max bets of the coming table).
  const maxBet = getMaxBet(m);
  if (best.score * 30 < hireCost(m, best.card) / maxBet) return null;
  return best;
}

function smartDismiss(st, m) {
  // Free dismissal: drop a crew member when the rail is better without them.
  const tape = makeDiceTape(EVAL_ROLLS);
  const now = railValue(st.crew, st.slots, m, tape);
  let best = null;
  for (let i = 0; i < st.slots; i++) {
    if (!st.crew[i]) continue;
    const v = railValue(st.crew.map((x, k) => (k === i ? null : x)), st.slots, m, tape) - now;
    if (v > 0.03 && (!best || v > best.v)) best = { i, v };
  }
  if (best) { st.crew = st.crew.map((x, k) => (k === best.i ? null : x)); st.stats.dismissals++; }
}

function pub(policy, m, st, unlock) {
  const S = st.stats;
  if (policy.kind === 'hold') return;
  if (PUB.dismissal && policy.kind === 'smart' && m > 0) smartDismiss(st, m);
  const pool = poolFor(policy, m, st, unlock);
  if (pool.length === 0) return;
  const size = m === 0 ? 3 : (m - 1 <= 2 ? 3 : 2);
  const reserve = getMinBet(m);
  let rounds = 0;
  let eye = null;
  if (policy.kind === 'smart') { const tape = makeDiceTape(EVAL_ROLLS); eye = { tape, now: railValue(st.crew, st.slots, m, tape) }; }
  for (;;) {
    let offer;
    const seatedIds = st.crew.map((x) => (x ? x.id : null));
    let synId = null;
    if (PUB.synergyCard) {
      if (AVAIL.synergyLate && floorOf(m) >= 5) {
        const late = pool.filter((t) => t.id > 30 && (t.rarity === 'Epic' || t.rarity === 'Legendary') && worksWithSeated(t.id, seatedIds).length > 0);
        if (late.length > 0) synId = late[randBelow(late.length)].id;
      }
      if (synId === null) synId = pickSynergyCard(pool.map((t) => t.id), seatedIds, randBelow);
    }
    if (synId !== null) {
      const syn = pool.find((t) => t.id === synId);
      offer = [syn, ...shuffle(pool.filter((t) => t.id !== synId)).slice(0, size - 1)];
      S.synergyCards++;
    } else offer = shuffle(pool).slice(0, size);
    for (const c of offer) S.offers[c.id] = (S.offers[c.id] ?? 0) + 1;
    let choice = null;
    if (policy.kind === 'lineup') {
      // The economy sim's pub: the lineup's next crew member into an empty seat (the draft is assumed to offer them).
      const seated = new Set(st.crew.filter(Boolean).map((x) => x.id));
      const next = LINEUP_IDS[policy.lineup].find((id) => !seated.has(id));
      const seat = st.crew.findIndex((x, k) => x === null && k < st.slots);
      if (next !== undefined && seat >= 0) {
        const cost = m === 0 ? 0 : 2 * Math.floor(targetOf(m - 1) * 0.10);
        if (st.bankroll - cost >= reserve) { st.bankroll -= cost; st.crew = st.crew.map((x, i) => (i === seat ? fresh(next) : x)); S.hires++; S.hireCents += cost; }
      }
      break;
    }
    if (policy.kind === 'chaos') {
      const card = offer[randBelow(offer.length)];
      choice = card ? { card, slot: randBelow(st.slots), piece: true } : null;
    } else if (policy.kind === 'plan') choice = planChoice(policy, offer, st);
    else choice = smartChoice(policy, offer, st, m, eye);
    // Buy another round when this draft doesn't have what the build wants.
    const wantsMore = policy.kind === 'plan' ? !(choice && choice.piece) && planMissing(policy, st, pool)
      : policy.kind === 'smart' ? !(choice && choice.piece) : false;
    const price = roundPrice(m, rounds);
    const roundsOk = (m > 0 || ROUNDS.atOpening) && rounds < ROUNDS.maxPerPub && (policy.rounds ?? true);
    // A sensible player: a round costs at most 15% of the bankroll and leaves a safety margin.
    const margin = Math.max(reserve * 2, Math.round(0.35 * targetOf(m)));
    if (wantsMore && roundsOk && price <= 0.15 * st.bankroll && st.bankroll - price >= margin) {
      st.bankroll -= price; rounds++; S.roundsBought++; S.roundCents += price;
      continue;
    }
    if (choice) {
      const cost = hireCost(m, choice.card);
      const keep = policy.kind === 'chaos' ? reserve : Math.max(reserve, Math.round(0.25 * targetOf(m)));
      if (st.bankroll - cost >= keep) {
        st.bankroll -= cost; S.hires++; S.hireCents += cost;
        S.picks[choice.card.id] = (S.picks[choice.card.id] ?? 0) + 1;
        st.crew = st.crew.map((x, i) => (i === choice.slot ? fresh(choice.card.id) : x));
      }
    }
    break;
  }
  if ((policy.dismiss || (PUB.dismissal && policy.plan === 'lonewolf')) && st.crew.some((x) => x && x.id === 45)) {
    // Keep the Loner and the single best crew member; dismiss the rest (no money back).
    const solo = soloValues();
    const others = st.crew.map((x, i) => [x, i]).filter(([x]) => x && x.id !== 45).sort((a, b) => solo[b[0].id] - solo[a[0].id]);
    for (const [, i] of others.slice(1)) { st.crew = st.crew.map((x, k) => (k === i ? null : x)); S.dismissals++; }
  }
  S.pubs++;
  // The Cannibal eats the crew member to their right (when it's worth it).
  if (policy.plan === 'glutton' || policy.plan === 'devour' || policy.kind === 'smart' || policy.kind === 'chaos') {
    const i = st.crew.findIndex((x) => x && x.id === 44);
    const right = i >= 0 ? st.crew[i + 1] : null;
    const wantsIt = policy.plan === 'devour' ? right && SAVE_IDS.has(right.id) : true;
    if (right && wantsIt && isEdible(right.id) && (policy.kind !== 'chaos' || rand() < 0.5)) {
      const fed = feedCannibal(toStored(st.crew), i, st.slots);
      if (fed.ok) { st.crew = fromStored(fed.slots); S.meals++; }
    }
  }
}

// ── A whole run ──────────────────────────────────────────────────────────────
function newStats() {
  return { fires: 0, combo: {}, comboFirst: {}, roundsBought: 0, roundCents: 0, hires: 0, hireCents: 0, pubs: 0, meals: 0,
    loanCollections: 0, loanDefaults: 0, loanPaidCents: 0, martyrSaves: 0, graduations: [], clockOuts: 0, insomniacClockOuts: 0,
    maxHype: 1, maxMult: 1, maxRollOverTarget: 0, maxRollFires: 0, maxSameAbility: 0, maxRollBucket: [0, 0, 0], offers: {}, picks: {}, maxCollector: 1, dismissals: 0, synergyCards: 0, escapes: 0, bails: 0, bailCents: 0, shootersLost: 0 };
}
function runGauntlet(policy, { from = 0, to = LAST, unlock = policy.pool === 'classic' ? 'classic' : 'all', startBankroll, startCrew } = {}) {
  const st = {
    bankroll: startBankroll ?? (from === 0 ? OPENING_BANKROLL_CENTS : Math.round(targetOf(from - 1) * 1.1)),
    crew: startCrew ? startCrew.map((x) => (x == null ? null : typeof x === 'object' ? fresh(x.id, x.memory) : fresh(x))) : [null, null, null, null, null],
    slots: slotsFor(from), comps: compsFor(from), stats: newStats(),
  };
  while (st.crew.length < 5) st.crew.push(null);
  const markers = [];
  let peak = st.bankroll;
  for (let m = from; m <= to; m++) {
    st.slots = slotsFor(m); st.comps = compsFor(m);
    if (!startCrew || m > from) pub(policy, m, st, unlock);
    const res = playMarker(m, st);
    st.bankroll = res.bankroll; peak = Math.max(peak, res.bankroll);
    markers.push({ m, cleared: res.cleared, death: res.death, rolls: res.rolls, over: res.bankroll / targetOf(m) });
    if (!res.cleared) break;
  }
  return { markers, finished: markers.length === to - from + 1 && markers[markers.length - 1].cleared, stats: st.stats, peak, finalCrew: st.crew.filter(Boolean).map((x) => x.id) };
}

// ── Reporting ────────────────────────────────────────────────────────────────
const pct = (x) => `${(100 * x).toFixed(1)}%`;
const q = (arr, p) => { if (!arr.length) return 0; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '—');

function summarise(name, runs, from = 0, to = LAST) {
  const n = runs.length;
  const reachedFloor = (f) => runs.filter((r) => r.markers.some((k) => floorOf(k.m) === f)).length / n;
  const clearedFloor = (f) => runs.filter((r) => r.markers.some((k) => floorOf(k.m) === f && k.m % 3 === 2 && k.cleared)).length / n;
  const fin = runs.filter((r) => r.finished).length / n;
  const comboRuns = Object.fromEntries(COMBOS.map((c) => [c, runs.filter((r) => r.stats.combo[c]).length / n]));
  const comboFirst = Object.fromEntries(COMBOS.map((c) => {
    const f = runs.map((r) => r.stats.comboFirst[c]).filter((x) => x !== undefined);
    return [c, f.length ? floorOf(q(f, 0.5)) : null];
  }));
  const deaths = {};
  for (const r of runs) { const last = r.markers[r.markers.length - 1]; if (!last.cleared) deaths[`${last.death}@${isBossMarker(last.m) ? GAUNTLET[last.m].boss.name : 'F' + floorOf(last.m)}`] = (deaths[`${last.death}@${isBossMarker(last.m) ? GAUNTLET[last.m].boss.name : 'F' + floorOf(last.m)}`] ?? 0) + 1; }
  const topDeaths = Object.entries(deaths).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${pct(v / n)}`).join(', ');
  const sum = (f) => runs.reduce((s, r) => s + f(r), 0);
  const reachedDepth = runs.map((r) => r.markers.length);
  return {
    name, n, fin, reached: Array.from({ length: 9 }, (_, i) => reachedFloor(i + 1)), clearedF: Array.from({ length: 9 }, (_, i) => clearedFloor(i + 1)),
    depthMean: reachedDepth.reduce((a, b) => a + b, 0) / n, depthSd: Math.sqrt(reachedDepth.reduce((a, b) => a + (b - reachedDepth.reduce((x, y) => x + y, 0) / n) ** 2, 0) / n),
    p95RollB: [0, 1, 2].map((b) => q(runs.map((r) => r.stats.maxRollBucket[b]), 0.95)),
    offers: runs.reduce((o, r) => { for (const [k, v] of Object.entries(r.stats.offers)) o[k] = (o[k] ?? 0) + v; return o; }, {}),
    picks: runs.reduce((o, r) => { for (const [k, v] of Object.entries(r.stats.picks)) o[k] = (o[k] ?? 0) + v; return o; }, {}),
    finalRails: runs.map((r) => r.finalCrew),
    p95Roll: q(runs.map((r) => r.stats.maxRollOverTarget), 0.95), maxRoll: Math.max(...runs.map((r) => r.stats.maxRollOverTarget)),
    p95Collector: q(runs.map((r) => r.stats.maxCollector), 0.95), maxCollector: Math.max(...runs.map((r) => r.stats.maxCollector)),
    p50CollectorDeep: q(runs.filter((r) => r.stats.maxCollector > 1).map((r) => r.stats.maxCollector), 0.5),
    p95Hype: q(runs.map((r) => r.stats.maxHype), 0.95), maxHype: Math.max(...runs.map((r) => r.stats.maxHype)),
    p95Mult: q(runs.map((r) => r.stats.maxMult), 0.95), maxMult: Math.max(...runs.map((r) => r.stats.maxMult)),
    maxSame: Math.max(...runs.map((r) => r.stats.maxSameAbility)), maxFires: Math.max(...runs.map((r) => r.stats.maxRollFires)),
    medRollsLate: q(runs.flatMap((r) => r.markers.filter((k) => k.m >= 18 && k.cleared).map((k) => k.rolls)), 0.5),
    roundsPerPub: sum((r) => r.stats.roundsBought) / Math.max(1, sum((r) => r.stats.pubs)),
    roundShare: sum((r) => r.stats.roundCents) / Math.max(1, sum((r) => r.stats.roundCents + r.stats.hireCents)),
    loanDefaultRate: sum((r) => r.stats.loanDefaults) / Math.max(1, sum((r) => r.stats.loanCollections)),
    shootersLost: sum((r) => r.stats.shootersLost) / n, escapes: sum((r) => r.stats.escapes) / n, bails: sum((r) => r.stats.bails) / n,
    dismissals: sum((r) => r.stats.dismissals) / n,
    martyr: sum((r) => r.stats.martyrSaves) / n, grads: sum((r) => r.stats.graduations.length) / n, meals: sum((r) => r.stats.meals) / n,
    comboRuns, comboFirst, topDeaths,
    comboFinish: Object.fromEntries(COMBOS.map((c) => {
      const hitRuns = runs.filter((r) => r.stats.combo[c]);
      return [c, { n: hitRuns.length, fin: hitRuns.length ? hitRuns.filter((r) => r.finished).length / hitRuns.length : null }];
    })),
    synergyPerPub: sum((r) => r.stats.synergyCards) / Math.max(1, sum((r) => r.stats.pubs)),
    comboLift: (() => {
      // P(finish | reached marker k), from every run in the row.
      const finishGivenReached = Array.from({ length: LAST + 1 }, (_, k) => {
        const reached = runs.filter((r) => r.markers.length > k - (r.markers[0]?.m ?? 0) && r.markers.some((x) => x.m === k));
        return reached.length ? reached.filter((r) => r.finished).length / reached.length : null;
      });
      return Object.fromEntries(COMBOS.map((c) => {
        const hits = runs.filter((r) => r.stats.comboFirst[c] !== undefined);
        if (hits.length === 0) return [c, null];
        const actual = hits.filter((r) => r.finished).length / hits.length;
        const expected = hits.reduce((acc, r) => acc + (finishGivenReached[r.stats.comboFirst[c]] ?? 0), 0) / hits.length;
        return [c, { n: hits.length, actual, expected, lift: actual - expected }];
      }));
    })(),
  };
}

function printHeadline(rows, base) {
  console.log('| Player | Runs | Finish | Δ vs baseline | Reach F4 | Reach F7 | Reach F9 | Depth (mean ± sd, markers) | p95 best roll ÷ target | max best roll | p95 peak Hype | max ×Mult | Rounds / pub | Main losses |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const s of rows) {
    const d = base ? (s.fin - base.fin) * 100 : 0;
    console.log(`| ${s.name} | ${s.n} | ${pct(s.fin)} | ${base && s !== base ? (d >= 0 ? '+' : '') + d.toFixed(1) : '—'} | ${pct(s.reached[3])} | ${pct(s.reached[6])} | ${pct(s.reached[8])} | ${fmt(s.depthMean, 1)} ± ${fmt(s.depthSd, 1)} | ${fmt(s.p95Roll)} | ${fmt(s.maxRoll)} | ${fmt(s.p95Hype)} | ${fmt(s.maxMult)} | ${fmt(s.roundsPerPub)} | ${s.topDeaths} |`);
  }
}
function printCombos(rows) {
  console.log('| Player | ' + COMBOS.join(' | ') + ' |');
  console.log('|---|' + COMBOS.map(() => '---').join('|') + '|');
  for (const s of rows) {
    console.log(`| ${s.name} | ` + COMBOS.map((c) => (s.comboRuns[c] > 0 ? `${pct(s.comboRuns[c])} (F${s.comboFirst[c]})` : '·')).join(' | ') + ' |');
  }
}

function runPolicy(name, opts = {}) {
  const policy = { ...POLICY_DEFS[name], ...(opts.policy ?? {}) };
  const n = opts.n ?? (policy.kind === 'smart' ? N_SMART : N);
  reseed((opts.seed ?? 43) + hash(name));
  const runs = Array.from({ length: n }, () => runGauntlet(policy, opts.run ?? {}));
  return summarise(opts.label ?? name, runs);
}
function hash(s) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 100000; }

// ── Modes ────────────────────────────────────────────────────────────────────
function modeSolo() {
  const solo = soloValues();
  console.log('\n## Solo value — each crew member alone on a 3-slot rail at Floor 4 (marker 9)');
  console.log('Net gain per roll, in max bets, over an empty rail (same dice). Rail crew that need neighbours read ~0 here by design.\n');
  console.log('| ID | Crew | Rarity | From | Solo value |');
  console.log('|---|---|---|---|---|');
  for (const t of [...TEMPLATES].sort((a, b) => solo[b.id] - solo[a.id])) console.log(`| ${t.id} | ${NAME[t.id]} | ${t.rarity} | F${t.minFloor ?? 1} | ${fmt(solo[t.id], 3)} |`);
}

function modeHeadline() {
  console.log(`\n## Headline — whole runs, all players (tuning: ${PRESET}; Buy Another Round ${ROUNDS.base}× max bet ×${ROUNDS.growth}/round, ≤${ROUNDS.maxPerPub}/pub)`);
  const names = ['classic-greedy', 'full-greedy', 'econ-mixed', 'econ-cash', 'classic-cash', 'classic-hype', 'chaos', ...Object.keys(PLANS)];
  const rows = names.map((k) => runPolicy(k));
  const base = rows[0];
  printHeadline(rows, base);
  console.log('\n### Combos — share of runs where the signature fired (median floor of the first fire)');
  printCombos(rows);
  console.log('\n### Where the big rolls happen — p95 of the best single roll ÷ that marker\'s target, by stage');
  console.log('| Player | Floors 1–3 | Floors 4–6 | Floors 7–9 |');
  console.log('|---|---|---|---|');
  for (const s of rows) console.log(`| ${s.name} | ${fmt(s.p95RollB[0])} | ${fmt(s.p95RollB[1])} | ${fmt(s.p95RollB[2])} |`);
  const fg = rows.find((r) => r.name === 'full-greedy');
  if (fg) {
    console.log('\n### The smart player\'s pick rate — hired ÷ offered (all 52; ≥ 30 offers)');
    console.log('| Crew | Rarity | Offered | Hired | Pick rate |');
    console.log('|---|---|---|---|---|');
    const list = TEMPLATES.filter((t) => (fg.offers[t.id] ?? 0) >= 30).map((t) => [t, fg.offers[t.id], fg.picks[t.id] ?? 0]).sort((a, b) => b[2] / b[1] - a[2] / a[1]);
    for (const [t, o, h] of list) console.log(`| ${t.id <= 30 ? '' : '**'}${NAME[t.id]}${t.id <= 30 ? '' : '**'} | ${t.rarity} | ${o} | ${h} | ${pct(h / o)} |`);
    console.log('\n### The smart player\'s rail at the end of runs that got 4+ crew deep — most common crew');
    const deep = fg.finalRails.filter((r) => r.length >= 4);
    const freq = {}; for (const r of deep) for (const id of r) freq[id] = (freq[id] ?? 0) + 1;
    console.log(Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([id, k]) => `${NAME[id]} ${pct(k / Math.max(1, deep.length))}`).join(' · '));
  }
  console.log('\n### Side facts');
  console.log('| Player | Loan Shark default rate | Martyr saves / run | Graduations / run | Cannibal meals / run | Max fires in one roll | Max runs of one ability in a roll | Round spend ÷ (rounds + hires) |');
  console.log('|---|---|---|---|---|---|---|---|');
  for (const s of rows) console.log(`| ${s.name} | ${pct(s.loanDefaultRate)} | ${fmt(s.martyr)} | ${fmt(s.grads)} | ${fmt(s.meals)} | ${s.maxFires} | ${s.maxSame} | ${pct(s.roundShare)} |`);
  return rows;
}

function modeEarly() {
  console.log('\n## Early game — Floors 1–3 from a new run (per-floor reach / boss clear)');
  console.log('| Player | Unlocks | Clear F1 boss | Clear F2 boss | Clear F3 boss | Δ F3 vs baseline |');
  console.log('|---|---|---|---|---|---|');
  const rows = [];
  for (const [name, unlock] of [['classic-greedy', 'classic'], ['full-greedy', 'all'], ['full-greedy', 'new'], ['feedback', 'all'], ['feedback', 'new'], ['bank', 'all'], ['chaos', 'all'], ['chaos', 'new']]) {
    const s = runPolicy(name, { run: { to: 8, unlock }, label: `${name} (${unlock})` });
    rows.push(s);
    const b = rows[0];
    console.log(`| ${name} | ${unlock} | ${pct(s.clearedF[0])} | ${pct(s.clearedF[1])} | ${pct(s.clearedF[2])} | ${rows.length === 1 ? '—' : ((s.clearedF[2] - b.clearedF[2]) * 100).toFixed(1)} |`);
  }
}

function withRounds(over, fn) { const saved = { ...ROUNDS }; Object.assign(ROUNDS, over); try { return fn(); } finally { Object.assign(ROUNDS, saved); } }
function withTuning(over, fn, preset = PRESET) {
  applyPreset(preset);
  for (const [k, v] of Object.entries(over)) Object.assign(RAIL_CREW_TUNING[k], v);
  try { return fn(); } finally { applyPreset(PRESET); }
}

function modeRounds() {
  console.log('\n## Buy Another Round — price curves (finish rate · rounds per pub · round spend share)');
  const curves = [
    { label: 'no rounds', over: { maxPerPub: 0 } },
    { label: '0.5× ×1.5', over: { base: 0.5, growth: 1.5 } },
    { label: '0.5× ×2', over: { base: 0.5, growth: 2 } },
    { label: '1× ×2 (design)', over: { base: 1, growth: 2 } },
    { label: '1× ×3', over: { base: 1, growth: 3 } },
    { label: '2× ×2', over: { base: 2, growth: 2 } },
    { label: '1× ×2, up to 8', over: { base: 1, growth: 2, maxPerPub: 8 } },
    { label: '1× ×2, not at the opening pub', over: { base: 1, growth: 2, atOpening: false } },
  ];
  const players = ['classic-greedy', 'full-greedy', 'feedback', 'circus', 'glutton'];
  console.log('| Price | ' + players.join(' | ') + ' |');
  console.log('|---|' + players.map(() => '---').join('|') + '|');
  for (const cv of curves) {
    const cells = players.map((p) => withRounds(cv.over, () => {
      const s = runPolicy(p, { n: POLICY_DEFS[p].kind === 'smart' ? Math.round(N_SMART * 0.75) : N });
      return `${pct(s.fin)} · ${fmt(s.roundsPerPub)} · ${pct(s.roundShare)}`;
    }));
    console.log(`| ${cv.label} | ${cells.join(' | ')} |`);
  }
}

function modeLoner() {
  console.log('\n## The Loner — rate and cap (lonewolf player; also the smart player with all 52)');
  console.log('| Loner | lonewolf finish | + dismissal finish | dismissal p95 best roll ÷ target | dismissal max ×Mult | full-greedy finish | full-greedy fired lonewolf |');
  console.log('|---|---|---|---|---|---|---|');
  for (const [label, t] of [['×1.5, no cap (design)', { perEmpty: 1.5, cap: null }], ['×1.5, cap ×3', { perEmpty: 1.5, cap: 3 }], ['×1.5, cap ×2.5', { perEmpty: 1.5, cap: 2.5 }],
    ['×1.35, no cap', { perEmpty: 1.35, cap: null }], ['×1.25, no cap', { perEmpty: 1.25, cap: null }], ['×2, no cap', { perEmpty: 2, cap: null }]]) {
    withTuning({ loner: t }, () => {
      const a = runPolicy('lonewolf');
      const d = runPolicy('lonewolf', { policy: { dismiss: true }, label: 'lonewolf+dismiss' });
      const b = runPolicy('full-greedy', { n: Math.round(N_SMART * 0.75) });
      console.log(`| ${label} | ${pct(a.fin)} | ${pct(d.fin)} | ${fmt(d.p95Roll)} | ${fmt(d.maxMult)} | ${pct(b.fin)} | ${pct(b.comboRuns.lonewolf)} |`);
    });
  }
}

function modeCircus() {
  console.log('\n## Ringleader + Collector (+ Roadie, Streaker) — the runaway check');
  console.log('| Tuning | circus finish | circus p95 best roll ÷ target | max ×Mult | median rolls per late marker | full-greedy finish |');
  console.log('|---|---|---|---|---|---|');
  for (const [label, t] of [
    ['design (Collector +0.01/fire, no cap)', {}],
    ['Collector +0.005/fire', { collector: { perFireHundredths: 0.5 } }],
    ['Collector cap ×2.0', { collector: { capHundredths: 100 } }],
    ['Collector cap ×1.5', { collector: { capHundredths: 50 } }],
    ['Collector +0.02/fire (stress)', { collector: { perFireHundredths: 2 } }],
    ['Streaker cap 10', { streaker: { capStreak: 10 } }],
  ]) {
    withTuning(t, () => {
      const a = runPolicy('circus');
      const b = runPolicy('full-greedy', { n: Math.round(N_SMART * 0.5) });
      console.log(`| ${label} | ${pct(a.fin)} | ${fmt(a.p95Roll)} | ${fmt(a.maxMult)} | ${a.medRollsLate} | ${pct(b.fin)} |`);
    });
  }
}

// Isolated marker: arrive with 1.1× the previous target and a fixed crew.
function isolated(m, crewIds, n = N) {
  let clears = 0, extra = { loanDefaults: 0, loanCollections: 0, insomniacClockOuts: 0, clockOuts: 0, martyr: 0, maxHype: [] };
  for (let i = 0; i < n; i++) {
    const st = { bankroll: Math.round(targetOf(m) * ARRIVAL), crew: [...crewIds.map((id) => (id ? fresh(id) : null))], slots: slotsFor(m), comps: compsFor(m), stats: newStats() };
    while (st.crew.length < 5) st.crew.push(null);
    const res = playMarker(m, st);
    if (res.cleared) clears++;
    extra.loanDefaults += st.stats.loanDefaults; extra.loanCollections += st.stats.loanCollections;
    extra.insomniacClockOuts += st.stats.insomniacClockOuts; extra.clockOuts += st.stats.clockOuts; extra.martyr += st.stats.martyrSaves;
    extra.maxHype.push(st.stats.maxHype);
  }
  return { clear: clears / n, ...extra };
}

function hypeSession(ids, rolls, m = 9) {
  let crew = ids.map((id) => (id ? fresh(id) : null)); while (crew.length < 5) crew.push(null);
  const maxBet = getMaxBet(m), target = targetOf(m), cashBase = getCrewCashBaseCents(m);
  let hype = 1, phase = 'COME_OUT', point = null, prev = null, sr = 0, bs = 0, streak = 0, peak = 1;
  const bets = { passLine: maxBet, odds: 0, hardways: { ...NO_HARD } };
  for (let k = 0; k < rolls; k++) {
    let ctx = resolveRoll([d6(), d6()], { phase, currentPoint: point, bets, hype, mechanicFreeze: null, previousRollTotal: prev,
      shooterRollCount: sr, pointPhaseBlankStreak: bs, markerTargetCents: target, crewCashBaseCents: cashBase, shooters: 5, unlockedSlots: 5 });
    const tick = ctx.rollResult === 'POINT_HIT' ? getBaseHypeTick(streak) : ctx.rollResult === 'NATURAL' ? 0.10 : ctx.rollResult === 'CRAPS_OUT' ? -0.05 : 0;
    if (tick !== 0) ctx = { ...ctx, hype: Math.max(1, Math.round((ctx.hype + tick) * 10_000) / 10_000) };
    const res = resolveCascade(crew, ctx, () => [d6(), d6()]);
    crew = res.updatedCrewSlots;
    const fc = res.finalContext, r = fc.rollResult;
    sr = r === 'SEVEN_OUT' ? 0 : sr + 1; prev = fc.diceTotal;
    if (r === 'POINT_SET') { phase = 'POINT_ACTIVE'; point = fc.diceTotal; bs = 0; hype = fc.hype; }
    else if (r === 'POINT_HIT') { phase = 'COME_OUT'; point = null; streak++; bs = 0; hype = fc.hype; }
    else if (r === 'SEVEN_OUT') { phase = 'COME_OUT'; point = null; streak = 0; bs = 0; hype = 1; }
    else if (r === 'NO_RESOLUTION') { bs = bs + 1 >= 5 ? 0 : bs + 1; hype = fc.hype; }
    else hype = fc.hype;
    peak = Math.max(peak, hype);
  }
  return peak;
}

function modeEdges() {
  console.log(`\n## Edge cases — isolated fights (arrive with ${ARRIVAL}× the target; a fixed rail)`);
  const rows = [
    ['Sarge', BOSS.SARGE, [8, 25, 24], [50, 25, 24], 'Insomniac replaces the Shark — the trap'],
    ['Sarge', BOSS.SARGE, [28, 29, 25], [50, 28, 29], 'Insomniac + Bookkeeper + Pressure Cooker in his room'],
    ['Mme. Le Prix', BOSS.PRIX, [8, 6, 25], [8, 52, 25], 'Scapegoat in the middle: the charm always lands on them'],
    ['Mme. Le Prix', BOSS.PRIX, [11, 31, 32], [11, 31, 32].map((x, i) => (i === 1 ? 35 : x)), 'Feedback core vs a Bodyguard in slot 2'],
    ['Mme. Le Prix', BOSS.PRIX, [11, 31, 32], [52, 31, 32], 'Feedback core with the Scapegoat taking Holly\'s seat'],
    ['The Emissary', BOSS.EMI, [8, 6, 25, 24, 23], [8, 35, 25, 24, 23], 'Bodyguard: slots 1 and 3 keep firing in the blackout'],
    ['The Commander', BOSS.CMDR, [11, 16, 19, 20], [11, 16, 19, 37], 'Hype build: the Fence cashes out before the bleed'],
    ['The Hierophant', BOSS.HIERO, [8, 6, 25, 24], [40, 6, 25, 24], 'Loan Shark into the escrow fight'],
    ['The Foreman', BOSS.FORE, [8, 25, 24], [40, 25, 24], 'Loan Shark in the payoff room (the clear is the Cut, not the bankroll)'],
    ['The Architect', BOSS.ARCH, [8, 6, 25, 24, 9], [8, 51, 25, 24, 9], 'Martyr: a save builds no room'],
  ];
  console.log('| Fight | Rail A | Rail B | What it tests | Clear A | Clear B | Δ | Notes (B) |');
  console.log('|---|---|---|---|---|---|---|---|');
  for (const [fight, m, a, b, what] of rows) {
    reseed(9000 + m); const A = isolated(m, a);
    reseed(9000 + m); const B = isolated(m, b);
    const notes = [
      B.loanCollections ? `Loan Shark defaulted ${pct(B.loanDefaults / B.loanCollections)} of collections` : '',
      B.insomniacClockOuts ? `${(B.insomniacClockOuts / N).toFixed(2)} Insomniac TIME'S UPs / fight` : '',
      B.martyr ? `${(B.martyr / N).toFixed(2)} Martyr saves / fight` : '',
    ].filter(Boolean).join('; ');
    console.log(`| ${fight} | ${a.map((x) => NAME[x]).join(' · ')} | ${b.map((x) => NAME[x]).join(' · ')} | ${what} | ${pct(A.clear)} | ${pct(B.clear)} | ${((B.clear - A.clear) * 100).toFixed(1)} | ${notes} |`);
  }

  console.log('\n### Hype run-away check — peak Hype over a 150-roll session (no bosses; 600 sessions)');
  console.log('| Rail | p50 peak Hype | p95 | max |');
  console.log('|---|---|---|---|');
  for (const [label, ids, t] of [
    ['4 Hype crew + Union Rep (0.05)', [46, 11, 16, 19, 20], {}],
    ['4 Hype crew + Union Rep (0.10)', [46, 11, 16, 19, 20], { unionRep: { hypePerMember: 0.1 } }],
    ['4 Hype crew + Drunk Uncle (no Union Rep)', [12, 11, 16, 19, 20], {}],
    ['Lookout · Wingman · Hype Man · Wingman · Hype Man', [16, 31, 32, 31, 32], {}],
    ['Lookout · Wingman · Hype Man · Wingman · Hype Man (0.4 / 0.35)', [16, 31, 32, 31, 32], { wingman: { cashMult: 0.4 }, hypeMan: { hype: 0.35 } }],
    ['Lookout · Momentum · Echo · Lucky Charm · Arsonist', [16, 19, 20, 15, 39], {}],
  ]) {
    withTuning(t, () => {
      reseed(31);
      const peaks = Array.from({ length: 600 }, () => hypeSession(ids, 150));
      console.log(`| ${label} | ${fmt(q(peaks, 0.5))} | ${fmt(q(peaks, 0.95))} | ${fmt(Math.max(...peaks))} |`);
    });
  }

  console.log('\n### The Scapegoat — hazard pay per benched roll (Le Prix fight, isolated)');
  console.log('| Hazard pay | Shark · Scapegoat · Grinder | Holly-less feedback (Scapegoat · Wingman · Hype Man) | vs Shark · Regular · Grinder |');
  console.log('|---|---|---|---|');
  reseed(9000 + BOSS.PRIX); const base = isolated(BOSS.PRIX, [8, 6, 25]);
  for (const h of [0.5, 0.25, 0.15, 0.1, 0]) {
    withTuning({ scapegoat: { hazardPayMult: h } }, () => {
      reseed(9000 + BOSS.PRIX); const a = isolated(BOSS.PRIX, [8, 52, 25]);
      reseed(9000 + BOSS.PRIX); const b = isolated(BOSS.PRIX, [52, 31, 32]);
      console.log(`| ${h}× max bet | ${pct(a.clear)} | ${pct(b.clear)} | ${pct(base.clear)} |`);
    });
  }

  console.log('\n### Rule checks over the headline players (from their runs)');
  console.log('Max runs of one ability in a single roll must never exceed 3 (the rail cap): see the "Max runs of one ability" column in Side facts.');

  console.log('\n### Palindrome — how often a random rail reads the same both ways');
  reseed(5);
  const cats = TEMPLATES.map((t) => t.abilityCategory);
  for (const k of [3, 4, 5]) {
    let hits = 0; const n = 20000;
    for (let i = 0; i < n; i++) {
      const r = Array.from({ length: k }, (_, j) => (j === Math.floor(k / 2) && k % 2 === 1 ? 'WILDCARD' : rand() < 0.15 ? 'EMPTY' : cats[randBelow(cats.length)]));
      if (r.every((x, j) => x === r[k - 1 - j])) hits++;
    }
    console.log(`- ${k} slots (Palindrome in the middle when odd): ${pct(hits / n)} of random rails`);
  }
}

// Each combo's finished rail vs strong classic rails, isolated at four fights.
const ARRIVAL = Number(process.env.SIM_ARRIVAL ?? 0.5);   // chained runs arrive with ~0.5× the target (economy sim)
function modeCombos() {
  console.log('\n## Combo power — each finished rail, isolated (arrive 1.1× the previous target), vs classic rails');
  console.log('Clear rate · median rolls to clear. Same dice per fight across rails.\n');
  const RAILS = {
    'classic all-stars': { 3: [8, 9, 11], 4: [8, 9, 11, 15], 5: [8, 9, 11, 15, 6] },
    'starter mixed': { 3: [24, 17, 26], 4: [24, 17, 26, 19], 5: [24, 17, 26, 19, 18] },
    feedback: { 3: [11, 31, 32], 4: [11, 31, 32, 31], 5: [11, 31, 32, 31, 33] },
    'feedback (no Roadie)': { 3: [11, 31, 32], 4: [11, 31, 32, 31], 5: [11, 31, 32, 31, 32] },
    bank: { 3: [11, 16, 37], 4: [11, 46, 16, 37], 5: [11, 16, 46, 19, 37] },
    burn: { 3: [11, 15, 39], 4: [11, 16, 15, 39], 5: [11, 16, 15, 39, 8] },
    lonewolf: { 3: [9, 45, null], 4: [9, 45, null, null], 5: [9, 45, null, null, null] },
    'lonewolf (Shark)': { 3: [8, 45, null], 4: [8, 45, null, null], 5: [8, 45, null, null, null] },
    graduate: { 3: [9, 9, 8], 4: [9, 9, 8, 11], 5: [9, 9, 8, 11, 15] },
    glutton: { 3: [{ id: 44, eaten: [8, 9] }, 11, 6], 4: [{ id: 44, eaten: [8, 9, 11] }, 6, 15, 24], 5: [{ id: 44, eaten: [8, 9, 11] }, 6, 15, 24, 16] },
    circus: { 3: [6, 49, 41], 4: [6, 24, 49, 41], 5: [6, 24, 49, 33, 41] },
    'circus, Collector already ×1.5': { 3: [6, 49, { id: 41, mem: { hundredths: 50 } }], 4: [6, 24, 49, { id: 41, mem: { hundredths: 50 } }], 5: [6, 24, 49, 33, { id: 41, mem: { hundredths: 50 } }] },
    longshift: { 3: [50, 28, 29], 4: [50, 28, 29, 43], 5: [50, 28, 29, 25, 43] },
    mirrorhall: { 3: [34, 9, 13], 4: [34, 9, 13, 8], 5: [34, 9, 13, 36, 8] },
    fullhouse: { 3: [25, 24, 47], 4: [25, 24, 8, 47], 5: [25, 24, 8, 6, 47] },
    palindrome: { 3: [8, 48, 9], 4: [11, 8, 9, 16], 5: [11, 8, 48, 9, 16] },
    loanshark: { 3: [40, 11, 16], 4: [40, 11, 16, 8], 5: [40, 11, 16, 8, 9] },
    'Wingman + Hype Man in a classic rail': { 3: [11, 31, 8], 4: [11, 31, 32, 8], 5: [11, 31, 32, 8, 9] },
  };
  const FIGHTS = [[9, 'F4 · $5k (3 slots)'], [15, 'F6 · $150k (4 slots)'], [24, 'F9 · $20M (5 slots)'], [26, 'The Architect (5 slots)']];
  console.log('| Rail | ' + FIGHTS.map(([, l]) => l).join(' | ') + ' |');
  console.log('|---|' + FIGHTS.map(() => '---').join('|') + '|');
  for (const [name, bySlots] of Object.entries(RAILS)) {
    const cells = FIGHTS.map(([m]) => {
      const spec = bySlots[slotsFor(m)];
      reseed(4242 + m);
      let clears = 0; const rolls = []; const n = Math.round(N / 2);
      for (let i = 0; i < n; i++) {
        const crew = spec.map((x) => (x === null ? null : typeof x === 'number' ? fresh(x) : fresh(x.id, x.mem ?? (x.eaten ? { eaten: x.eaten } : undefined))));
        while (crew.length < 5) crew.push(null);
        const st = { bankroll: Math.round(targetOf(m) * ARRIVAL), crew, slots: slotsFor(m), comps: compsFor(m), stats: newStats() };
        const res = playMarker(m, st);
        if (res.cleared) { clears++; rolls.push(res.rolls); }
      }
      return `${pct(clears / n)} · ${q(rolls, 0.5)}`;
    });
    console.log(`| ${name} | ${cells.join(' | ')} |`);
  }
}

// ── Tuning sweeps: a finished rail's power at the four checkpoint fights ──
const POWER_FIGHTS = [[9, 'F4'], [15, 'F6'], [24, 'F9'], [26, 'Arch']];
function power(bySlots, n = Math.round(N / 2)) {
  return POWER_FIGHTS.map(([m]) => {
    const spec = bySlots[slotsFor(m)];
    reseed(4242 + m);
    let clears = 0; const rolls = [];
    for (let i = 0; i < n; i++) {
      const crew = spec.map((x) => (x === null ? null : typeof x === 'number' ? fresh(x) : fresh(x.id, x.mem ?? (x.eaten ? { eaten: x.eaten } : undefined))));
      while (crew.length < 5) crew.push(null);
      const st = { bankroll: Math.round(targetOf(m) * ARRIVAL), crew, slots: slotsFor(m), comps: compsFor(m), stats: newStats() };
      const res = playMarker(m, st);
      if (res.cleared) { clears++; rolls.push(res.rolls); }
    }
    return { clear: clears / n, rolls: q(rolls, 0.5) };
  });
}
const powerCells = (pw) => pw.map((x) => `${pct(x.clear)} · ${x.rolls}`).join(' | ');
function sweep(title, rows) {
  console.log(`\n### ${title}`);
  console.log('| Setting | ' + POWER_FIGHTS.map(([, l]) => l).join(' | ') + ' |');
  console.log('|---|' + POWER_FIGHTS.map(() => '---').join('|') + '|');
  for (const [label, tuning, bySlots] of rows) withTuning(tuning, () => console.log(`| ${label} | ${powerCells(power(bySlots))} |`));
}
const PAR = { 3: [24, 17, 26], 4: [24, 17, 26, 19], 5: [24, 17, 26, 19, 18] };
function modeTune() {
  console.log(`\n## Tuning sweeps — finished rails, isolated (arrive ${ARRIVAL}× the target); clear · median rolls`);
  sweep('Par — the starter mixed rail (the bar)', [['starter mixed', {}, PAR]]);

  const fb = (a) => ({ 3: [a, 31, 32], 4: [a, 31, 32, 31], 5: [a, 31, 32, 31, 33] });
  const fbRows = [];
  for (const [an, anName] of [[16, 'Lookout'], [19, 'Momentum'], [11, 'Holly']]) {
    for (const w of [0.3, 0.6, 0.9, 1.2]) for (const h of [0.2, 0.35, 0.5]) {
      fbRows.push([`${anName} anchor · Wingman ${w} · Hype Man ${h}`, { wingman: { cashMult: w }, hypeMan: { hype: h } }, fb(an)]);
    }
  }
  sweep('The Feedback Loop — anchor × Wingman cash × Hype Man Hype', fbRows);

  sweep('The Loan Shark — loan × interest (rail: Loan Shark + Holly + Lookout …)', [
    ...[1.5, 1.0, 0.75, 0.5].flatMap((l) => [1.5, 2.0].map((i) => [`loan ${l}× · repay ${i}×`, { loanShark: { loanMult: l, interest: i } },
      { 3: [40, 11, 16], 4: [40, 11, 16, 8], 5: [40, 11, 16, 8, 9] }])),
    ['loan 1.0× · repay 2.0× in a starter rail', { loanShark: { loanMult: 1.0, interest: 2.0 } }, { 3: [40, 17, 26], 4: [40, 17, 26, 19], 5: [40, 17, 26, 19, 18] }],
  ]);

  const circus = (stored) => ({ 3: [6, 49, { id: 41, mem: { hundredths: stored } }], 4: [6, 24, 49, { id: 41, mem: { hundredths: stored } }], 5: [6, 24, 49, 33, { id: 41, mem: { hundredths: stored } }] });
  const circusStarters = (stored) => ({ 3: [24, 49, { id: 41, mem: { hundredths: stored } }], 4: [24, 17, 49, { id: 41, mem: { hundredths: stored } }], 5: [24, 17, 49, 18, { id: 41, mem: { hundredths: stored } }] });
  sweep('The Circus — the Collector already stored (a late run) × forced crew', [
    ...[0, 50, 100, 200, 400].map((h) => [`Regular · Doorman · Ringleader · (Roadie) · Collector ×${(1 + h / 100).toFixed(2)}`, {}, circus(h)]),
    ...[0, 100, 200].map((h) => [`Doorman · Ace · Ringleader · (Close Call) · Collector ×${(1 + h / 100).toFixed(2)}`, {}, circusStarters(h)]),
  ]);

  sweep('The Full House — the Anchor bonus', [1, 2, 3, 4].map((b) => [`Anchor +${b}× the roll's crew cash`, { anchor: { bonus: b } },
    { 3: [25, 24, 47], 4: [25, 24, 17, 47], 5: [25, 24, 17, 18, 47] }]));

  sweep('The Lone Wolf — the Loner rate (one strong crew member + Loner, rest empty)', [1.5, 1.75, 2.0, 2.5].flatMap((r) => [
    [`×${r} per empty · Doorman`, { loner: { perEmpty: r } }, { 3: [24, 45, null], 4: [24, 45, null, null], 5: [24, 45, null, null, null] }],
    [`×${r} per empty · Shark`, { loner: { perEmpty: r } }, { 3: [8, 45, null], 4: [8, 45, null, null], 5: [8, 45, null, null, null] }],
  ]));

  sweep('The Mirror Hall — which crew member gets mirrored', [[8, 'Shark'], [24, 'Doorman'], [17, 'Ace'], [9, 'Whale'], [26, 'Handicapper']].map(([x, nm]) =>
    [`Understudy · ${nm} · Mimic (· Middle Child · Ace)`, {}, { 3: [34, x, 13], 4: [34, x, 13, 17], 5: [34, x, 13, 36, 17] }]));

  sweep('The Bank — the Union Rep / Fence', [
    ...[0.05, 0.1].flatMap((u) => [1.75, 2.0, 2.5].map((c) => [`Union ${u} · Fence ceiling ${c}×`, { unionRep: { hypePerMember: u }, fence: { ceiling: c } },
      { 3: [11, 16, 37], 4: [11, 46, 16, 37], 5: [11, 16, 46, 19, 37] }])),
  ]);

  sweep('Rail crew dropped into a starter rail (does one piece help on its own?)', [
    ['par: Doorman · Ace · Handicapper (· Momentum · Close Call)', {}, PAR],
    ...[[31, 'Wingman'], [32, 'Hype Man'], [46, 'Union Rep'], [37, 'Fence'], [39, 'Arsonist'], [40, 'Loan Shark'], [43, 'Streaker'], [41, 'Collector'], [45, 'Loner'], [48, 'Palindrome'], [38, 'Alchemist'], [49, 'Ringleader'], [51, 'Martyr'], [50, 'Insomniac']]
      .map(([id, nm]) => [`+ ${nm} (replaces the last seat)`, {}, { 3: [24, 17, id], 4: [24, 17, 26, id], 5: [24, 17, 26, 19, id] }]),
  ]);
}

function modeTune2() {
  console.log(`\n## Tuning sweeps II — rule fixes and whole-run checks (isolated rails arrive ${ARRIVAL}× the target)`);
  sweep('Par — the starter mixed rail', [['starter mixed', {}, PAR]]);
  const alch = { 3: [24, 17, 38], 4: [24, 17, 26, 38], 5: [24, 17, 26, 19, 38] };
  const alchCash = { 3: [8, 6, 38], 4: [8, 6, 25, 38], 5: [8, 6, 25, 24, 38] };
  sweep('The Alchemist — wins only × multiplier per max bet converted', [
    ['as designed (every roll, ×0.1)', {}, alch],
    ...[0.5, 1.0, 1.5, 2.0].map((k) => [`wins only, ×${k} — starter rail`, { alchemist: { winsOnly: true, multPerMaxBet: k } }, alch]),
    ...[1.0, 1.5].map((k) => [`wins only, ×${k} — Shark · Regular · Grinder (· Doorman)`, { alchemist: { winsOnly: true, multPerMaxBet: k } }, alchCash]),
  ]);
  const fh = { 3: [25, 24, 47], 4: [25, 24, 17, 47], 5: [25, 24, 17, 18, 47] };
  sweep('The Anchor — per other crew member who fired', [
    ['as designed (all fired, ×2)', {}, fh],
    ...[0.25, 0.5, 0.75].map((f) => [`each: +${f}× per other fire`, { anchor: { mode: 'each', perFire: f } }, fh]),
  ]);
  sweep('The Feedback Loop at Wingman 0.4 / Hype Man 0.35 (proposed)', [
    ...[[16, 'Lookout'], [19, 'Momentum'], [11, 'Holly'], [26, 'Handicapper']].map(([a, nm]) => [`${nm} anchor`, { wingman: { cashMult: 0.4 }, hypeMan: { hype: 0.35 } },
      { 3: [a, 31, 32], 4: [a, 31, 32, 31], 5: [a, 31, 32, 31, 33] }]),
    ['Wingman alone in a starter rail', { wingman: { cashMult: 0.4 }, hypeMan: { hype: 0.35 } }, { 3: [26, 31, 17], 4: [24, 26, 31, 17], 5: [24, 26, 31, 17, 18] }],
  ]);

  console.log('\n### Whole runs — the Loan Shark (loanshark player and the smart player)');
  console.log('| Loan / repay | loanshark finish | default rate | full-greedy finish | full-greedy Loan Shark pick rate |');
  console.log('|---|---|---|---|---|');
  for (const [l, i] of [[1.5, 1.5], [1.5, 2.0], [1.0, 2.0], [0.75, 2.0], [1.0, 1.5]]) {
    withTuning({ loanShark: { loanMult: l, interest: i } }, () => {
      const a = runPolicy('loanshark');
      const b = runPolicy('full-greedy', { n: Math.round(N_SMART / 2) });
      console.log(`| ${l}× / ${i}× | ${pct(a.fin)} | ${pct(a.loanDefaultRate)} | ${pct(b.fin)} | ${pct((b.picks[40] ?? 0) / Math.max(1, b.offers[40] ?? 0))} |`);
    });
  }
  console.log('\nBaseline (classic-greedy) for comparison:', pct(runPolicy('classic-greedy', { n: Math.round(N_SMART / 2) }).fin));

  console.log('\n### Whole runs — the Collector over a run (circus player)');
  console.log('| Collector | circus finish | p50 peak stored × (runs that had one) | p95 | max |');
  console.log('|---|---|---|---|---|');
  for (const [label, t] of [['+0.01 / fire, no cap (design)', {}], ['+0.02 / fire', { collector: { perFireHundredths: 2 } }], ['+0.02 / fire, cap ×3', { collector: { perFireHundredths: 2, capHundredths: 200 } }], ['+0.01 / fire, cap ×2', { collector: { capHundredths: 100 } }]]) {
    withTuning(t, () => { const a = runPolicy('circus'); console.log(`| ${label} | ${pct(a.fin)} | ${fmt(a.p50CollectorDeep)} | ${fmt(a.p95Collector)} | ${fmt(a.maxCollector)} |`); });
  }

  console.log('\n### Whole runs — the Lone Wolf, with and without dismissing crew at the pub (a possible feature)');
  console.log('| Loner | no dismissal | with dismissal | dismissals / run |');
  console.log('|---|---|---|---|');
  for (const r of [1.5, 1.75, 2.0]) {
    withTuning({ loner: { perEmpty: r } }, () => {
      const a = runPolicy('lonewolf');
      const b = runPolicy('lonewolf', { policy: { dismiss: true }, label: 'lonewolf+dismiss' });
      console.log(`| ×${r} | ${pct(a.fin)} | ${pct(b.fin)} | ${fmt(b.dismissals)} |`);
    });
  }
}

// The headline comparison at a large sample, with a 95% interval.
function modeConfirm() {
  const n = Number(process.env.SIM_N_CONFIRM ?? 1200);
  console.log(`
## Confirm — the smart players at n = ${n} (95% interval)`);
  console.log('| Rounds | classic-greedy | full-greedy | Δ |');
  console.log('|---|---|---|---|');
  const ci = (p) => 1.96 * Math.sqrt(p * (1 - p) / n);
  for (const [label, over] of [['no rounds', { maxPerPub: 0 }], ['0.5× ×2, not at the opening pub', { base: 0.5, growth: 2, atOpening: false }], ['1× ×2, not at the opening pub', { base: 1, growth: 2, atOpening: false }]]) {
    withRounds(over, () => {
      const a = runPolicy('classic-greedy', { n }), b = runPolicy('full-greedy', { n });
      console.log(`| ${label} | ${pct(a.fin)} ± ${(100 * ci(a.fin)).toFixed(1)} | ${pct(b.fin)} ± ${(100 * ci(b.fin)).toFixed(1)} | ${((b.fin - a.fin) * 100).toFixed(1)} |`);
    });
  }
}

function modeLate() {
  const nSmart = Number(process.env.SIM_N_LATE_SMART ?? 600);
  console.log(`\n## Late buffs — each on top of the shipped numbers (synergy card ${PUB.synergyCard ? 'on' : 'off'}, dismissal ${PUB.dismissal ? 'on' : 'off'}; rounds 0.5× ×2)`);
  console.log(`Smart players n = ${nSmart}; chasers n = ${N}. "Finish | pulled it off" = the finish rate of runs where the combo's signature fired (n in brackets).\n`);
  const chasers = ['circus', 'glutton', 'lonewolf', 'mirrorhall', 'palindrome', 'longshift'];
  const KEY = { circus: 'circus', glutton: 'glutton', lonewolf: 'lonewolf', mirrorhall: 'mirrorhall', palindrome: null, longshift: 'longshift' };
  console.log('| Preset | classic-greedy | full-greedy | Δ | full-greedy p95 late roll | ' + chasers.map((c) => `${c} finish (finish | pulled it off)`).join(' | ') + ' |');
  console.log('|---|---|---|---|---|' + chasers.map(() => '---').join('|') + '|');
  let baseClassic = null;
  for (const preset of ['shipped', ...Object.keys(LATE_BUFFS).map((k) => `late-${k}`), 'late-all']) {
    applyPreset(preset);
    if (baseClassic === null) baseClassic = runPolicy('classic-greedy', { n: nSmart });
    const fg = runPolicy('full-greedy', { n: nSmart });
    const cells = chasers.map((c) => {
      const r = runPolicy(c);
      const k = KEY[c];
      const cf = k ? r.comboFinish[k] : null;
      return `${pct(r.fin)}${cf && cf.n ? ` (${pct(cf.fin)} | n ${cf.n})` : ''}`;
    });
    console.log(`| ${preset} | ${pct(baseClassic.fin)} | ${pct(fg.fin)} | ${((fg.fin - baseClassic.fin) * 100).toFixed(1)} | ${fmt(fg.p95RollB[2])} | ${cells.join(' | ')} |`);
    if (preset === 'shipped' || preset === 'late-all') {
      console.log(`\n<details><summary>${preset}: the smart player's combos, pick rates of the late pieces</summary>\n`);
      console.log('Combos fired (share of runs · finish when fired): ' + COMBOS.map((c) => `${c} ${pct(fg.comboRuns[c])}${fg.comboFinish[c].n ? ` · ${pct(fg.comboFinish[c].fin)}` : ''}`).join(' · '));
      console.log('\nPick rates: ' + [41, 44, 49, 45, 48, 43, 34, 33, 31, 32, 46, 47, 40].map((id) => `${NAME[id]} ${pct((fg.picks[id] ?? 0) / Math.max(1, fg.offers[id] ?? 0))} (of ${fg.offers[id] ?? 0})`).join(' · '));
      console.log(`\nSynergy cards per pub: ${fmt(fg.synergyPerPub)} · dismissals per run: ${fmt(fg.dismissals)}\n</details>\n`);
    }
  }
  applyPreset(PRESET);
}

function modeFeatures() {
  // The two pub features on / off, shipped numbers: how much each moves discovery and finish.
  const nSmart = Number(process.env.SIM_N_LATE_SMART ?? 600);
  console.log(`\n## The pub features — synergy card and dismissal, on / off (shipped numbers; smart n = ${nSmart}, chasers n = ${N})`);
  console.log('| Synergy card | Dismissal | classic-greedy | full-greedy | Δ | full-greedy: any combo fired | feedback chaser: Feedback fired | graduate: Graduate fired | lonewolf finish |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  for (const [syn, dis] of [[false, false], [true, false], [false, true], [true, true]]) {
    Object.assign(PUB, { synergyCard: syn, dismissal: dis });
    const a = runPolicy('classic-greedy', { n: nSmart }), b = runPolicy('full-greedy', { n: nSmart });
    const fb = runPolicy('feedback'), gr = runPolicy('graduate'), lw = runPolicy('lonewolf');
    const anyCombo = COMBOS.reduce((m, c) => Math.max(m, b.comboRuns[c]), 0);
    console.log(`| ${syn ? 'on' : 'off'} | ${dis ? 'on' : 'off'} | ${pct(a.fin)} | ${pct(b.fin)} | ${((b.fin - a.fin) * 100).toFixed(1)} | ${pct(anyCombo)} (top) | ${pct(fb.comboRuns.feedback)} | ${pct(gr.comboRuns.graduate)} | ${pct(lw.fin)} |`);
  }
  Object.assign(PUB, { synergyCard: process.env.SIM_SYNERGY !== '0', dismissal: process.env.SIM_DISMISS !== '0' });
}

// The late-game breakers: availability levers (and power) — do late combos come together, and do they break?
const LATE_COMBOS = ['circus', 'glutton', 'lonewolf', 'mirrorhall', 'burn', 'bank', 'graduate', 'fullhouse', 'feedback'];
function modeBreakers() {
  const nSmart = Number(process.env.SIM_N_LATE_SMART ?? 600);
  const SETS = [
    ['shipped', {}, 'shipped'],
    ['A · late synergy card (Epic / Legendary rail crew from Floor 5)', { synergyLate: true }, 'shipped'],
    ['B · earlier gates (Epic after 9, Legendary after 15)', { epicAfter: 9, legendaryAfter: 15 }, 'shipped'],
    ['C · cheaper late rail crew (Epic 5×, Legendary 6×)', { railEpicMult: 5, railLegendaryMult: 6 }, 'shipped'],
    ['A + B + C', { synergyLate: true, epicAfter: 9, legendaryAfter: 15, railEpicMult: 5, railLegendaryMult: 6 }, 'shipped'],
    ['A + B + C + Loner ×2', { synergyLate: true, epicAfter: 9, legendaryAfter: 15, railEpicMult: 5, railLegendaryMult: 6 }, 'late-loner'],
    ['A + B + C + every late buff', { synergyLate: true, epicAfter: 9, legendaryAfter: 15, railEpicMult: 5, railLegendaryMult: 6 }, 'late-all'],
    ['C + every late buff (recommended)', { railEpicMult: 5, railLegendaryMult: 6 }, 'late-all'],
  ].filter(([label]) => !process.env.SIM_BREAKERS_ONLY || process.env.SIM_BREAKERS_ONLY.split('|').some((k) => label.startsWith(k)));
  console.log(`\n## Late-game breakers — availability (and power); synergy card + dismissal on; smart n = ${nSmart}, chasers n = ${N}`);
  console.log('"Late combos" = Circus, Glutton, Lone Wolf, Mirror Hall. **Lift** = finish rate of runs where the combo fired minus the finish rate of all runs that reached the same marker (removes the "you had to get deep to fire it" bias).\n');
  console.log('| Levers | classic smart | all-52 smart | Δ | smart: a late combo fired | smart: lift when a late combo fired | smart p95 late roll ÷ target | late pick rates (Ringleader · Cannibal · Collector · Loner · Understudy) | circus chaser | glutton chaser | mirrorhall chaser | lonewolf chaser |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
  const saved = { ...AVAIL };
  const details = [];
  for (const [label, avail, preset] of SETS) {
    Object.assign(AVAIL, saved, avail);
    applyPreset(preset);
    const a = runPolicy('classic-greedy', { n: nSmart }), b = runPolicy('full-greedy', { n: nSmart });
    const lateFired = (r) => ['circus', 'glutton', 'lonewolf', 'mirrorhall'].some((c) => r.comboRuns[c] > 0) ? Math.max(...['circus', 'glutton', 'lonewolf', 'mirrorhall'].map((c) => r.comboRuns[c])) : 0;
    const lifts = ['circus', 'glutton', 'lonewolf', 'mirrorhall'].map((c) => b.comboLift[c]).filter(Boolean);
    const liftN = lifts.reduce((x, l) => x + l.n, 0);
    const lift = liftN ? lifts.reduce((x, l) => x + l.lift * l.n, 0) / liftN : null;
    const pr = (id) => pct((b.picks[id] ?? 0) / Math.max(1, b.offers[id] ?? 0));
    const ch = Object.fromEntries(['circus', 'glutton', 'mirrorhall', 'lonewolf'].map((c) => [c, runPolicy(c)]));
    const chCell = (c, key) => { const r = ch[c]; const l = r.comboLift[key]; return `${pct(r.fin)}${l ? ` (fired ${pct(r.comboRuns[key])}, lift ${l.lift >= 0 ? '+' : ''}${(100 * l.lift).toFixed(0)})` : ''}`; };
    console.log(`| ${label} | ${pct(a.fin)} | ${pct(b.fin)} | ${((b.fin - a.fin) * 100).toFixed(1)} | ${pct(lateFired(b))} (top) | ${lift === null ? '—' : `${lift >= 0 ? '+' : ''}${(100 * lift).toFixed(0)} pts (n ${liftN})`} | ${fmt(b.p95RollB[2])} | ${[49, 44, 41, 45, 34].map(pr).join(' · ')} | ${chCell('circus', 'circus')} | ${chCell('glutton', 'glutton')} | ${chCell('mirrorhall', 'mirrorhall')} | ${chCell('lonewolf', 'lonewolf')} |`);
    details.push([label, b]);
  }
  console.log('\n### Every combo the smart player fired — share of runs · lift (actual − expected finish)');
  console.log('| Levers | ' + LATE_COMBOS.join(' | ') + ' |');
  console.log('|---|' + LATE_COMBOS.map(() => '---').join('|') + '|');
  for (const [label, b] of details) {
    console.log(`| ${label} | ` + LATE_COMBOS.map((c) => { const l = b.comboLift[c]; return l ? `${pct(b.comboRuns[c])} · ${l.lift >= 0 ? '+' : ''}${(100 * l.lift).toFixed(0)}` : '·'; }).join(' | ') + ' |');
  }
  Object.assign(AVAIL, saved);
  applyPreset(PRESET);
}

function modeSurvival() {
  const nSmart = Number(process.env.SIM_N_LATE_SMART ?? 800);
  const SURV = ['getaway', 'bail', 'fixed', 'ringsave', 'devour'];
  console.log(`\n## Survival Legendaries — whole runs (shipped numbers, synergy card + dismissal on; smart n = ${nSmart}, chasers n = ${N}; the smart player values a shooter at ${SHOOTER_VALUE} max bets)`);
  console.log('**Lift** = finish rate of runs where the combo fired − the finish rate of all runs that reached the same marker. **×** = actual ÷ expected (the target is ≈ ×2 for an assembled combo).\n');
  console.log('| Player | Finish | Δ vs classic smart | Combo fired (share of runs · median first floor) | Lift · × | Shooters lost / run | Escapes / run | Bails / run | Main losses |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  const base = runPolicy('classic-greedy', { n: nSmart });
  const rows = [['classic-greedy', base, null], ['full-greedy', runPolicy('full-greedy', { n: nSmart }), null],
    ...[['getaway', 'getaway'], ['escape', 'getaway'], ['bail', 'bail'], ['fixer', 'fixed'], ['ringsaves', 'ringsave'], ['devour', 'devour']].map(([pl, combo]) => [pl, runPolicy(pl), combo])];
  for (const [name, r, combo] of rows) {
    const combos = combo ? [combo] : SURV;
    const fired = combos.map((c) => (r.comboRuns[c] > 0 ? `${c} ${pct(r.comboRuns[c])} · F${r.comboFirst[c]}` : null)).filter(Boolean).join(', ') || '·';
    const lifts = combos.map((c) => r.comboLift[c] ? `${c} ${r.comboLift[c].lift >= 0 ? '+' : ''}${(100 * r.comboLift[c].lift).toFixed(0)} · ×${(r.comboLift[c].actual / Math.max(0.01, r.comboLift[c].expected)).toFixed(1)} (n ${r.comboLift[c].n})` : null).filter(Boolean).join(', ') || '·';
    console.log(`| ${name} | ${pct(r.fin)} | ${name === 'classic-greedy' ? '—' : ((r.fin - base.fin) * 100).toFixed(1)} | ${fired} | ${lifts} | ${fmt(r.shootersLost)} | ${fmt(r.escapes)} | ${fmt(r.bails)} | ${r.topDeaths} |`);
  }
  const fg = rows[1][1];
  console.log('\nThe smart player (all 55) — pick rates: ' + [53, 54, 55, 49, 44].map((id) => `${NAME[id]} ${pct((fg.picks[id] ?? 0) / Math.max(1, fg.offers[id] ?? 0))} (of ${fg.offers[id] ?? 0})`).join(' · '));

  // A1 — alone ≈ par: each Legendary dropped into a starter rail.
  console.log('\n### A1 — each one alone in a starter rail (isolated fights, arrive 0.5× the target; clear · median rolls)');
  console.log('| Rail | F7 · $1M (4 slots) | F9 · $20M (5 slots) | The Architect |');
  console.log('|---|---|---|---|');
  const FIGHTS = [18, 24, 26];
  const pw = (bySlots) => FIGHTS.map((m) => {
    const spec = bySlots[slotsFor(m)]; reseed(4242 + m);
    let clears = 0; const rolls = []; const n = Math.round(N / 2);
    for (let i = 0; i < n; i++) {
      const crew = spec.map((x) => (x === null ? null : fresh(x))); while (crew.length < 5) crew.push(null);
      const st = { bankroll: Math.round(targetOf(m) * ARRIVAL), crew, slots: slotsFor(m), comps: compsFor(m), stats: newStats() };
      const res = playMarker(m, st); if (res.cleared) { clears++; rolls.push(res.rolls); }
    }
    return `${pct(clears / n)} · ${q(rolls, 0.5)}`;
  }).join(' | ');
  console.log(`| par (Doorman · Ace · Handicapper · Momentum · Close Call) | ${pw({ 4: [24, 17, 26, 19], 5: [24, 17, 26, 19, 18] })} |`);
  for (const [id, nm] of [[53, 'Getaway Driver'], [54, 'Bail Bondsman'], [55, 'Fixer'], [49, 'Ringleader'], [44, 'Cannibal (unfed)']]) {
    console.log(`| + ${nm} (last seat) | ${pw({ 4: [24, 17, 26, id], 5: [24, 17, 26, 19, id] })} |`);
  }
  console.log('\n### Assembled — the combo rails in the same fights');
  for (const [label, bySlots] of [
    ['Getaway: Mirror · Lucky Charm · Floor Walker · (Arsonist) · Getaway', { 4: [27, 15, 5, 53], 5: [27, 15, 39, 5, 53] }],
    ['Escape Artist: Mirror · Lucky Charm · (Floor Walker) · Ringleader · Getaway', { 4: [27, 15, 49, 53], 5: [27, 15, 5, 49, 53] }],
    ['Bail: starter rail + Bail Bondsman', { 4: [24, 17, 26, 54], 5: [24, 17, 26, 19, 54] }],
    ['Fix: starter crew · Fixer · Roadie', { 4: [24, 17, 55, 33], 5: [24, 17, 26, 55, 33] }],
    ['Ringleader saves: Lefty · (Mimic) · Ringleader · Lucky Charm · Floor Walker', { 4: [1, 15, 49, 5], 5: [1, 13, 49, 15, 5] }],
  ]) console.log(`| ${label} | ${pw(bySlots)} |`);

  // A5 — the Fixer at each boss.
  console.log('\n### A5 — the Fixer at each boss (isolated, arrive 0.5×; rail: Doorman · Ace · [Close Call → Fixer] · Roadie …)');
  console.log('| Boss | without (… Close Call · Momentum) | with (… Fixer · Roadie) | Δ |');
  console.log('|---|---|---|---|');
  for (const [b, nm] of Object.entries(BOSS)) {
    const m = BOSS[b]; const k = slotsFor(m);
    // Same rail; the Fixer's seat vs a seat that never fires (the Mechanic needs a player's freeze).
    const without = k === 3 ? [24, 3, 33] : k === 4 ? [24, 17, 3, 33] : [24, 17, 26, 3, 33];
    const withF = k === 3 ? [24, 55, 33] : k === 4 ? [24, 17, 55, 33] : [24, 17, 26, 55, 33];
    reseed(9000 + m); const A = isolated(m, without);
    reseed(9000 + m); const B = isolated(m, withF);
    console.log(`| ${GAUNTLET[m].boss.name} | ${pct(A.clear)} | ${pct(B.clear)} | ${((B.clear - A.clear) * 100).toFixed(1)} |`);
  }

  // A6 — how often a 7-out is survived with each save set (a long session, no bosses).
  console.log('\n### A6 — share of 7-outs that cost no shooter (300-roll sessions × 400, no bosses, marker 21)');
  console.log('| Rail | 7-outs survived |');
  console.log('|---|---|');
  for (const [label, ids] of [
    ['Lefty alone', [1]], ['Lefty · Ringleader', [1, 49]], ['Lefty · Mimic · Ringleader · Lucky Charm · Floor Walker', [1, 13, 49, 15, 5]],
    ['Mirror · Lucky Charm · Floor Walker · Getaway', [27, 15, 5, 53]], ['Mirror · Lucky Charm · Floor Walker · Ringleader · Getaway', [27, 15, 5, 49, 53]],
    ['Cannibal (ate Lefty) · Ringleader', [{ id: 44, eaten: [1] }, 49]],
  ]) {
    reseed(77);
    let sevens = 0, kept = 0;
    for (let k = 0; k < 400; k++) {
      let crew = ids.map((x) => (typeof x === 'number' ? fresh(x) : fresh(x.id, { eaten: x.eaten }))); while (crew.length < 5) crew.push(null);
      let phase = 'COME_OUT', point = null, sr = 0, prev = null;
      const bets = { passLine: getMaxBet(21), odds: 0, hardways: { ...NO_HARD } };
      for (let t = 0; t < 300; t++) {
        const ctx = resolveRoll([d6(), d6()], { phase, currentPoint: point, bets, hype: 1.5, mechanicFreeze: null, previousRollTotal: prev,
          shooterRollCount: sr, pointPhaseBlankStreak: 0, markerTargetCents: targetOf(21), crewCashBaseCents: getCrewCashBaseCents(21), shooters: 5, unlockedSlots: 5 });
        const res = resolveCascade(crew, ctx, () => [d6(), d6()]);
        crew = res.updatedCrewSlots; const fc = res.finalContext;
        if (ctx.rollResult === 'SEVEN_OUT') {
          sevens++;
          const keptNow = fc.rollResult !== 'SEVEN_OUT' || fc.flags.escaped === true;
          if (keptNow) kept++;
          else { crew = crew.map((x) => (x && x.cooldownType === 'per_shooter' ? { ...x, cooldownState: 0 } : x)); sr = -1; }
        }
        const r = fc.rollResult; sr++; prev = fc.diceTotal;
        if (r === 'POINT_SET') { phase = 'POINT_ACTIVE'; point = fc.diceTotal; }
        else if (r === 'POINT_HIT' || r === 'SEVEN_OUT') { phase = 'COME_OUT'; point = null; }
      }
    }
    console.log(`| ${label} | ${pct(kept / Math.max(1, sevens))} |`);
  }
}

// One round of tuning for the survival Legendaries: what reaches the ×2 target once assembled?
function modeSurvivalTune() {
  console.log(`\n## Survival Legendaries — tuning (isolated fights, arrive ${ARRIVAL}× the target; clear · median rolls)`);
  const FIGHTS = [[18, 'F7 · $1M'], [24, 'F9 · $20M'], [26, 'The Architect']];
  const pw = (bySlots) => FIGHTS.map(([m]) => {
    const spec = bySlots[slotsFor(m)]; reseed(4242 + m);
    let clears = 0; const rolls = []; const n = Math.round(N / 2);
    for (let i = 0; i < n; i++) {
      const crew = spec.map((x) => (x === null ? null : fresh(x))); while (crew.length < 5) crew.push(null);
      const st = { bankroll: Math.round(targetOf(m) * ARRIVAL), crew, slots: slotsFor(m), comps: compsFor(m), stats: newStats() };
      const res = playMarker(m, st); if (res.cleared) { clears++; rolls.push(res.rolls); }
    }
    return `${pct(clears / n)} · ${q(rolls, 0.5)}`;
  }).join(' | ');
  const head = () => { console.log('| Setting | ' + FIGHTS.map(([, l]) => l).join(' | ') + ' |'); console.log('|---|' + FIGHTS.map(() => '---').join('|') + '|'); };
  const PAR = { 4: [24, 17, 26, 19], 5: [24, 17, 26, 19, 18] };
  console.log('\n### Par'); head(); console.log(`| starter mixed | ${pw(PAR)} |`);

  const GET2 = { 4: [27, 15, 24, 53], 5: [27, 15, 24, 17, 53] };      // two 7-firers + earners + the Driver
  const GET3 = { 4: [27, 15, 5, 53], 5: [27, 15, 5, 17, 53] };
  const ESC  = { 4: [27, 15, 49, 53], 5: [27, 15, 24, 49, 53] };
  console.log('\n### The Getaway Driver — fires needed × blocks the Architect\'s room'); head();
  for (const [nf, br] of [[3, false], [3, true], [2, false], [2, true]]) {
    withTuning({ getaway: { needFires: nf, blocksRoom: br } }, () => {
      console.log(`| needs ${nf}, ${br ? 'blocks the room' : 'builds the room'} · Mirror · Lucky Charm · ${nf === 2 ? 'Doorman' : 'Floor Walker'} (· Ace) · Getaway | ${pw(nf === 2 ? GET2 : GET3)} |`);
      console.log(`| needs ${nf}, ${br ? 'blocks the room' : 'builds the room'} · Escape Artist (Mirror · Lucky Charm · (Doorman) · Ringleader · Getaway) | ${pw(ESC)} |`);
    });
  }
  console.log('\n### The Fixer — boss rolls off per fire'); head();
  const FIX = { 4: [24, 17, 55, 33], 5: [24, 17, 26, 55, 33] };
  for (const r of [1, 3, 5]) withTuning({ fixer: { rollsPerFire: r } }, () => console.log(`| ${r} per fire · Doorman · Ace · (Handicapper) · Fixer · Roadie | ${pw(FIX)} |`));
  console.log('\n### The Fixer at each boss — 3 per fire (same rail vs a dead seat, before a Roadie)');
  console.log('| Boss | dead seat | Fixer | Δ |'); console.log('|---|---|---|---|');
  withTuning({ fixer: { rollsPerFire: 3 } }, () => {
    for (const m of Object.values(BOSS)) {
      const k = slotsFor(m);
      const without = k === 3 ? [24, 3, 33] : k === 4 ? [24, 17, 3, 33] : [24, 17, 26, 3, 33];
      const withF = k === 3 ? [24, 55, 33] : k === 4 ? [24, 17, 55, 33] : [24, 17, 26, 55, 33];
      reseed(9000 + m); const A = isolated(m, without);
      reseed(9000 + m); const B = isolated(m, withF);
      console.log(`| ${GAUNTLET[m].boss.name} | ${pct(A.clear)} | ${pct(B.clear)} | ${((B.clear - A.clear) * 100).toFixed(1)} |`);
    }
  });
  console.log('\n### The Bail Bondsman — the price'); head();
  const BAIL = { 4: [24, 17, 26, 54], 5: [24, 17, 26, 19, 54] };
  for (const [mult, g] of [[1, 2], [0.5, 1.5], [0.25, 1], [0.1, 1]]) withTuning({ bailBondsman: { bailMult: mult, growth: g } }, () => console.log(`| ${mult}× max bet, ×${g} a bail · starter rail + Bondsman | ${pw(BAIL)} |`));
  console.log('\n### Ringleader saves (no knobs) — the reference'); head();
  console.log(`| Lefty · (Mimic) · Ringleader · Lucky Charm · Floor Walker | ${pw({ 4: [1, 15, 49, 5], 5: [1, 13, 49, 15, 5] })} |`);
  console.log(`| Lefty · Doorman · Ringleader · Ace (· Close Call) — two pieces in an earning rail | ${pw({ 4: [1, 24, 49, 17], 5: [1, 24, 49, 17, 18] })} |`);
}

// Plant a finished combo at the start of Floor 7 and play the rest of the run.
function modeFromF7() {
  const n = Number(process.env.SIM_N_F7 ?? 3000);
  console.log(`\n## Planted at Floor 7 — finish the gauntlet from marker 18 with a fixed rail (arrive 1.1× the previous target, comps as earned; n = ${n})`);
  console.log('The target was: an assembled survival combo roughly **doubles** the chance of finishing from where it fires.\n');
  const RAILS = [
    ['par — starter mixed (Doorman · Ace · Handicapper · Momentum)', [24, 17, 26, 19], {}],
    ['classic all-stars (Shark · Whale · Holly · Lucky Charm)', [8, 9, 11, 15], {}],
    ['Ringleader + Lefty in an earning rail (Lefty · Doorman · Ringleader · Ace)', [1, 24, 49, 17], {}],
    ['Ringleader saves (Lefty · Lucky Charm · Ringleader · Floor Walker)', [1, 15, 49, 5], {}],
    ['Cannibal (ate Lefty) + Ringleader (… · Doorman · Ringleader · Ace)', [{ id: 44, memory: { eaten: [1] } }, 24, 49, 17], {}],
    ['Getaway — as designed (needs 3, builds the room): Mirror · Lucky Charm · Floor Walker · Getaway', [27, 15, 5, 53], {}],
    ['Getaway — needs 2, blocks the room: Mirror · Lucky Charm · Doorman · Getaway', [27, 15, 24, 53], { getaway: { needFires: 2, blocksRoom: true } }],
    ['Escape Artist — as designed: Mirror · Lucky Charm · Ringleader · Getaway', [27, 15, 49, 53], {}],
    ['Escape Artist — needs 2, blocks the room', [27, 15, 49, 53], { getaway: { needFires: 2, blocksRoom: true } }],
    ['Fixer — as designed (1 per fire): Doorman · Ace · Fixer · Roadie', [24, 17, 55, 33], {}],
    ['Fixer — 3 per fire', [24, 17, 55, 33], { fixer: { rollsPerFire: 3 } }],
    ['Bail — as designed (1× ×2): Doorman · Ace · Handicapper · Bondsman', [24, 17, 26, 54], {}],
    ['Bail — 0.25× flat', [24, 17, 26, 54], { bailBondsman: { bailMult: 0.25, growth: 1 } }],
    // ── Redesign variants: survival that doesn't cost earning seats ──
    ['V · Getaway on Hype ≥ 3.0 — Lookout · Momentum · Echo · Getaway', [16, 19, 20, 53], { getaway: { mode: 'hype', hypeAt: 3.0 } }],
    ['V · Getaway on Hype ≥ 2.5 — Lookout · Momentum · Echo · Getaway', [16, 19, 20, 53], { getaway: { mode: 'hype', hypeAt: 2.5 } }],
    ['V · Getaway on Hype ≥ 2.5 — in the par rail (Doorman · Ace · Handicapper · Getaway)', [24, 17, 26, 53], { getaway: { mode: 'hype', hypeAt: 2.5 } }],
    ['  (hype reference: Lookout · Momentum · Echo · Odd Couple)', [16, 19, 20, 22], {}],
    ['V · Fixer, rest of the shooter — Doorman · Ace · Handicapper · Fixer', [24, 17, 26, 55], { fixer: { restOfShooter: true } }],
    ['V · Fixer, rest of the shooter — with a Roadie (Doorman · Ace · Fixer · Roadie)', [24, 17, 55, 33], { fixer: { restOfShooter: true } }],
    ['V · Bail, last shooter only (1×, once a marker)', [24, 17, 26, 54], { bailBondsman: { lastShooterOnly: true } }],
    ['V · Bail, last shooter only (2×, once a marker)', [24, 17, 26, 54], { bailBondsman: { lastShooterOnly: true, bailMult: 2 } }],
  ];
  console.log('| Rail | Finish from Floor 7 | × par | Clear The Architect (given reached) | Shooters lost / run | Escapes / run | Bails / run | Main losses |');
  console.log('|---|---|---|---|---|---|---|---|');
  let parFin = null;
  for (const [label, ids, tune] of RAILS) {
    withTuning(tune, () => {
      reseed(1818);
      const runs = Array.from({ length: n }, () => runGauntlet(POLICY_DEFS.hold, { from: 18, startCrew: [...ids, null] }));
      const s = summarise(label, runs, 18);
      if (parFin === null) parFin = s.fin;
      const reachedArch = runs.filter((r) => r.markers.some((k) => k.m === 26));
      const archClear = reachedArch.length ? reachedArch.filter((r) => r.finished).length / reachedArch.length : 0;
      console.log(`| ${label} | ${pct(s.fin)} | ×${(s.fin / Math.max(0.001, parFin)).toFixed(2)} | ${pct(archClear)} | ${fmt(s.shootersLost)} | ${fmt(s.escapes)} | ${fmt(s.bails)} | ${s.topDeaths} |`);
    });
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────
applyPreset(PRESET);
console.log(`# FB-043 crew synergy sim — mode ${MODE}, tuning ${PRESET}, N = ${N} (smart players ${N_SMART}), seed ${process.env.SIM_SEED ?? 43}`);
console.log('Tuning (on top of the shipped numbers):', JSON.stringify(TUNING_PRESETS[PRESET]), '· pub:', JSON.stringify(PUB), '· rounds:', JSON.stringify(ROUNDS));
console.log(`Engine: shared dist, 52 crew. Draft: 3 cards through marker 2 then 2; Starter-only pubs 0–1; rarity gate by marker cleared (Rare ≥6, Epic ≥12, Legendary ≥18); minFloor. Pass line at max, no odds / hardways.`);
const t0 = Date.now();
// ── UAT D-5 (2026-10-23): does Grinder · Hype Man · Wingman play itself early? ──
// The Grinder pays on nearly every blank point-phase roll, so the Hype Man
// (+Hype when the crew to their left adds cash) fires on nearly every blank,
// which fires the Wingman (+cash when their left adds Hype). Measured three ways,
// against classic Starter rails, for the shipped Hype Man and the fix options.
const HYPE_MAN_VARIANTS = [
  ['+0.35 (shipped)', { hypeMan: { hype: 0.35 } }, false],
  ['+0.25', { hypeMan: { hype: 0.25 } }, false],
  ['+0.2 (designed)', { hypeMan: { hype: 0.2 } }, false],
  ['+0.15', { hypeMan: { hype: 0.15 } }, false],
  ['+0.35, only a win\'s cash', { hypeMan: { hype: 0.35 } }, true],
  ['+0.2, only a win\'s cash', { hypeMan: { hype: 0.2 } }, true],
];
/** Runs fn with the Hype Man tuned (and, winOnly, set off only by cash on a winning roll). */
function withHypeMan(tuning, winOnly, fn) {
  const tpl = T(32);
  const orig = tpl.trigger;
  if (winOnly) {
    tpl.trigger = function (ctx, rail) {
      return (ctx.basePassLinePayout > 0 || ctx.baseOddsPayout > 0 || ctx.baseHardwaysPayout > 0) && orig.call(this, ctx, rail);
    };
  }
  try { return withTuning(tuning, fn); } finally { tpl.trigger = orig; }
}
function modeGrinderLoop() {
  const EARLY = [[1, 'F1 · $100'], [2, 'Foreman'], [3, 'F2 · $300'], [4, 'F2 · $500'], [5, 'Sarge'], [6, 'F3 · $1.5k'], [7, 'F3 · $2k'], [8, 'Le Prix'], [9, 'F4 · $5k']];
  const RAILS = {
    'Grinder · Hype Man · Wingman': [25, 32, 31],
    'Lookout · Wingman · Hype Man (Feedback core)': [16, 31, 32],
    'Starter mixed — Doorman · Ace · Handicapper': [24, 17, 26],
    'Starter cash — Grinder · Doorman · Bookkeeper': [25, 24, 28],
    'Starter hype — Lookout · Momentum · Echo': [16, 19, 20],
    'Grinder · Hype Man (no Wingman)': [25, 32, null],
  };
  const cell = (m, spec) => {
    reseed(4242 + m);
    let clears = 0; const rolls = []; const n = Math.round(N / 2);
    for (let i = 0; i < n; i++) {
      const crew = spec.map((x) => (x === null ? null : fresh(x)));
      while (crew.length < 5) crew.push(null);
      const st = { bankroll: Math.round(targetOf(m) * ARRIVAL), crew, slots: slotsFor(m), comps: compsFor(m), stats: newStats() };
      const res = playMarker(m, st);
      if (res.cleared) { clears++; rolls.push(res.rolls); }
    }
    return `${pct(clears / n)} · ${q(rolls, 0.5)}`;
  };

  console.log(`\n## D-5 · 1. The rail, marker by marker (arrive ${ARRIVAL}× the target; same dice per marker) — clear · median rolls`);
  console.log('| Rail | ' + EARLY.map(([, l]) => l).join(' | ') + ' |');
  console.log('|---|' + EARLY.map(() => '---').join('|') + '|');
  for (const [name, spec] of Object.entries(RAILS)) console.log(`| ${name} | ${EARLY.map(([m]) => cell(m, spec)).join(' | ')} |`);

  console.log('\n## D-5 · 2. Grinder · Hype Man · Wingman with each Hype Man option — clear · median rolls');
  console.log('| Hype Man | ' + EARLY.map(([, l]) => l).join(' | ') + ' |');
  console.log('|---|' + EARLY.map(() => '---').join('|') + '|');
  for (const [label, tuning, winOnly] of HYPE_MAN_VARIANTS) {
    withHypeMan(tuning, winOnly, () => console.log(`| ${label} | ${EARLY.map(([m]) => cell(m, RAILS['Grinder · Hype Man · Wingman'])).join(' | ')} |`));
  }
  console.log(`| *(par: Starter mixed)* | ${EARLY.map(([m]) => cell(m, RAILS['Starter mixed — Doorman · Ace · Handicapper'])).join(' | ')} |`);

  console.log('\n## D-5 · 3. Whole runs — the trio-builder vs the smart players, per Hype Man option');
  console.log('Clear F1 / F2 / F3 boss · reach F4 · finish (the trio-builder takes Grinder · Hype Man · Wingman as soon as the pub offers them).\n');
  console.log('| Hype Man | Player | Runs | Clear F1 boss | Clear F2 boss | Clear F3 boss | Reach F4 | Finish |');
  console.log('|---|---|---|---|---|---|---|---|');
  const row = (label, s) => console.log(`| ${label} | ${s.name} | ${s.n} | ${pct(s.clearedF[0])} | ${pct(s.clearedF[1])} | ${pct(s.clearedF[2])} | ${pct(s.reached[3])} | ${pct(s.fin)} |`);
  row('—', runPolicy('classic-greedy', { label: 'classic-greedy (no rail crew)' }));
  for (const [label, tuning, winOnly] of HYPE_MAN_VARIANTS) {
    withHypeMan(tuning, winOnly, () => {
      row(label, runPolicy('grinderloop', { label: 'trio-builder' }));
      row(label, runPolicy('full-greedy', { label: 'full-greedy (all 52)' }));
    });
  }
}

// ── D-5 round 2: the three candidate fixes ─────────────────────────────────
// Patches a crew template for the sim only (crew are built from templates, so
// patch before building them), and restores it.
function withPatch(patches, tuning, fn) {
  const saved = patches.map(([id]) => {
    const tpl = T(id);
    return { tpl, trigger: tpl.trigger, apply: tpl.apply, tally: tpl.tally, hadTally: Object.prototype.hasOwnProperty.call(tpl, 'tally') };
  });
  patches.forEach(([id, patch], i) => { const tpl = T(id); patch(tpl, saved[i]); });
  try { return withTuning(tuning, fn); } finally {
    for (const s of saved) {
      s.tpl.trigger = s.trigger; s.tpl.apply = s.apply;
      if (s.hadTally) s.tpl.tally = s.tally; else delete s.tpl.tally;
    }
  }
}
const isBlank = (ctx) => ctx.rollResult === 'NO_RESOLUTION';
const memPt = (m) => (m && typeof m.pt === 'number' ? m.pt : 0);
/** Candidate 2: the Hype Man fires at most once per point (blanks); a resolution / come-out resets it. */
const hypeManOncePerPoint = (tpl, orig) => {
  tpl.trigger = function (ctx, rail) { return !(isBlank(ctx) && memPt(this.memory) === 1) && orig.trigger.call(this, ctx, rail); };
  tpl.apply = function (ctx, rd, rail) {
    const r = orig.apply.call(this, ctx, rd, rail);
    return r.context === ctx ? r : { ...r, memory: { ...(this.memory ?? {}), pt: isBlank(ctx) ? 1 : 0 } };
  };
  tpl.tally = (memory, roll) => (!isBlank(roll.context) && memPt(memory) === 1 ? { memory: { ...memory, pt: 0 } } : {});
};
/** Candidate 3: the Wingman ignores blank rolls (come-outs and resolutions only). */
const wingmanNoBlanks = (tpl, orig) => {
  tpl.trigger = function (ctx, rail) { return !isBlank(ctx) && orig.trigger.call(this, ctx, rail); };
};
const D5_CANDIDATES = [
  ['shipped (Hype Man +0.35, Wingman 0.4)', [], {}],
  ['1a · Wingman 0.3', [], { wingman: { cashMult: 0.3 } }],
  ['1b · Wingman 0.2', [], { wingman: { cashMult: 0.2 } }],
  ['2 · Hype Man once per point', [[32, hypeManOncePerPoint]], {}],
  ['3 · Wingman ignores blanks', [[31, wingmanNoBlanks]], {}],
  ['2 + 3 together', [[32, hypeManOncePerPoint], [31, wingmanNoBlanks]], {}],
];
function modeGrinderFix() {
  const EARLY = [[1, 'F1 · $100'], [2, 'Foreman'], [3, 'F2 · $300'], [4, 'F2 · $500'], [5, 'Sarge'], [6, 'F3 · $1.5k'], [7, 'F3 · $2k'], [8, 'Le Prix'], [9, 'F4 · $5k']];
  const cell = (m, spec) => {
    reseed(4242 + m);
    let clears = 0; const rolls = []; const n = Math.round(N / 2);
    for (let i = 0; i < n; i++) {
      const crew = spec.map((x) => (x === null ? null : fresh(x)));
      while (crew.length < 5) crew.push(null);
      const st = { bankroll: Math.round(targetOf(m) * ARRIVAL), crew, slots: slotsFor(m), comps: compsFor(m), stats: newStats() };
      const res = playMarker(m, st);
      if (res.cleared) { clears++; rolls.push(res.rolls); }
    }
    return `${pct(clears / n)} · ${q(rolls, 0.5)}`;
  };
  const header = () => { console.log('| Candidate | ' + EARLY.map(([, l]) => l).join(' | ') + ' |'); console.log('|---|' + EARLY.map(() => '---').join('|') + '|'); };

  console.log(`\n## D-5 round 2 · 1. Grinder · Hype Man · Wingman, per candidate (arrive ${ARRIVAL}× the target) — clear · median rolls`);
  header();
  for (const [label, patches, tuning] of D5_CANDIDATES) withPatch(patches, tuning, () => console.log(`| ${label} | ${EARLY.map(([m]) => cell(m, [25, 32, 31])).join(' | ')} |`));
  console.log(`| *(par: Starter mixed — Doorman · Ace · Handicapper)* | ${EARLY.map(([m]) => cell(m, [24, 17, 26])).join(' | ')} |`);

  console.log('\n## D-5 round 2 · 2. Collateral — the Feedback core (Lookout · Wingman · Hype Man), per candidate');
  header();
  for (const [label, patches, tuning] of D5_CANDIDATES) withPatch(patches, tuning, () => console.log(`| ${label} | ${EARLY.map(([m]) => cell(m, [16, 31, 32])).join(' | ')} |`));

  console.log('\n## D-5 round 2 · 3. Whole runs, per candidate');
  console.log('| Candidate | Player | Runs | Clear F1 boss | Clear F2 boss | Clear F3 boss | Reach F4 | Finish |');
  console.log('|---|---|---|---|---|---|---|---|');
  const row = (label, s) => console.log(`| ${label} | ${s.name} | ${s.n} | ${pct(s.clearedF[0])} | ${pct(s.clearedF[1])} | ${pct(s.clearedF[2])} | ${pct(s.reached[3])} | ${pct(s.fin)} |`);
  row('—', runPolicy('classic-greedy', { label: 'classic-greedy (no rail crew)' }));
  for (const [label, patches, tuning] of D5_CANDIDATES) {
    withPatch(patches, tuning, () => {
      row(label, runPolicy('grinderloop', { label: 'trio-builder' }));
      row(label, runPolicy('feedback', { label: 'feedback-builder' }));
      row(label, runPolicy('full-greedy', { label: 'full-greedy (all 52)' }));
    });
  }
}

if (MODE === 'grinderloop') modeGrinderLoop();
if (MODE === 'grinderfix') modeGrinderFix();
if (MODE === 'solo' || MODE === 'all') modeSolo();
if (MODE === 'headline' || MODE === 'all') modeHeadline();
if (MODE === 'combos' || MODE === 'all') modeCombos();
if (MODE === 'tune' || MODE === 'all') modeTune();
if (MODE === 'tune2' || MODE === 'all') modeTune2();
if (MODE === 'early' || MODE === 'all') modeEarly();
if (MODE === 'rounds' || MODE === 'all') modeRounds();
if (MODE === 'loner' || MODE === 'all') modeLoner();
if (MODE === 'circus' || MODE === 'all') modeCircus();
if (MODE === 'edges' || MODE === 'all') modeEdges();
if (MODE === 'confirm') modeConfirm();
if (MODE === 'late') modeLate();
if (MODE === 'breakers') modeBreakers();
if (MODE === 'survival') modeSurvival();
if (MODE === 'survivalTune') modeSurvivalTune();
if (MODE === 'fromF7') modeFromF7();
if (MODE === 'features') modeFeatures();
console.log(`\n_${((Date.now() - t0) / 1000).toFixed(0)} s_`);
