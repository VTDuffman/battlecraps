// =============================================================================
// BATTLECRAPS — DEVELOPER MODE PRESET SCENARIOS (FB-028)
// packages/shared/src/devScenarios.ts
//
// One-click starting points for the Scenario Builder. Add a preset whenever a
// setup gets rebuilt by hand more than once; "Copy as scenario" in the dev panel
// (Phase 4) produces JSON in this shape. Presets also serve as test fixtures.
//
// Crew uses Starter roster ids (16–30) so presets work on any account.
// =============================================================================

import { MARKER_TARGETS, COMP_PERK_IDS, getMaxBet, getMinBet } from './config.js';
import type { DevScenario } from './devScenario.js';

// Marker indices of each boss fight (every third marker).
const FOREMAN    = 2;
const SARGE      = 5;
const LE_PRIX    = 8;
const EXECUTIVE  = 11;
const HIEROPHANT = 14;
const ATLANTIS_1 = 15;   // first marker after the Hierophant — The Covenant is held

// Floor-6 comps WITHOUT The Covenant, so High Tide's wave isn't turned back.
const NO_COVENANT = [COMP_PERK_IDS.THE_VIG, COMP_PERK_IDS.MEMBER_JACKET, COMP_PERK_IDS.SEA_LEGS];
const SOVEREIGN  = 17;
const COMMANDER  = 20;
const EMISSARY   = 23;
const ARCHITECT  = 26;

// Lookout, Ace McGee, Close Call, Momentum, Echo — a generic starter lineup.
const STARTER_CREW = [16, 17, 18, 19, 20];

const target = (i: number): number => MARKER_TARGETS[i] ?? 0;

const FINAL_PASS_LINE = getMaxBet(ARCHITECT);

export const DEV_SCENARIOS: readonly DevScenario[] = [
  {
    name:          'Loading Dock — fresh start',
    markerIndex:   0,
    bankrollCents: 3000,
    crew:          [],
  },
  {
    name:          'Foreman — fresh fight',
    markerIndex:   FOREMAN,
    crew:          STARTER_CREW,
    bankrollCents: 10_000, // a typical arrival after clearing the $100 marker
  },
  {
    // Any win at the $20 max bet skims ≥ $2 → crosses the $25 Payoff → PAID IN FULL.
    name:              'Foreman — one win from the Payoff',
    markerIndex:       FOREMAN,
    crew:              STARTER_CREW,
    bankrollCents:     10_000,
    bossProgressCents: 2_300,
  },
  {
    // Last shooter, point on, short of the Payoff: a seven-out slams the dock door.
    name:              'Foreman — last shooter, short of the Payoff',
    markerIndex:       FOREMAN,
    crew:              STARTER_CREW,
    bankrollCents:     10_000,
    shooters:          1,
    point:             6,
    bossProgressCents: 1_800,
  },
  {
    name:        'Sarge — fresh fight',
    markerIndex: SARGE,
    crew:        STARTER_CREW,
  },
  {
    // Point on, 1 roll left on the Double Time clock (counter 5 of 6 used):
    // hit the point → beat the clock; a blank → TIME'S UP.
    name:        'Sarge — last roll on the clock',
    markerIndex: SARGE,
    crew:        STARTER_CREW,
    point:       6,
    bossCounter: 5,
  },
  {
    // Last shooter, 3 rolls left: run the clock out (or seven-out) and Sarge
    // ends the run → DISHONORABLE DISCHARGE (+ the TIME'S UP whistle).
    name:        'Sarge — last shooter, clock running',
    markerIndex: SARGE,
    crew:        STARTER_CREW,
    shooters:    1,
    point:       6,
    bossCounter: 3,
  },
  {
    // The entry charm: the heart flies from her glass to a crew member, who sinks under it.
    name:        'Le Prix — fresh fight',
    markerIndex: LE_PRIX,
    crew:        STARTER_CREW,
  },
  {
    // The Doorman (+$ on every come-out) in slot 0, charmed: the first come-out
    // plays the charm heartbeat + her charmFired bark, then the heart flies on.
    name:        'Le Prix — charm on the Doorman',
    markerIndex: LE_PRIX,
    crew:        [24, 16, 17, 18, 19],
    bossCounter: 0,
  },
  {
    // Point on, one min-bet win short of her target: hit the point → THE ROSE.
    name:          'Le Prix — one win from the rose',
    markerIndex:   LE_PRIX,
    crew:          STARTER_CREW,
    bankrollCents: target(LE_PRIX) - getMinBet(LE_PRIX),
    point:         6,
  },
  {
    // Last shooter, point on: a seven-out → SHE TAKES THE CREW.
    name:        'Le Prix — last shooter, point on',
    markerIndex: LE_PRIX,
    crew:        STARTER_CREW,
    shooters:    1,
    point:       6,
  },
  {
    // Action Required (red alarm meter): a bad roll → TERMINATED, PIP memo.
    name:        'Executive — one bad roll from PIP',
    markerIndex: EXECUTIVE,
    crew:        STARTER_CREW,
    bossCounter: 0, // Action Required
  },
  {
    // Very Strong: a natural or point hit → promoted bark + office ding.
    name:        'Executive — one step from Exceptional',
    markerIndex: EXECUTIVE,
    crew:        STARTER_CREW,
    bossCounter: 3, // Very Strong
  },
  {
    // Exceptional (gold meter): every win pops "+15% · $X".
    name:        'Executive — Exceptional streak',
    markerIndex: EXECUTIVE,
    crew:        STARTER_CREW,
    bossCounter: 4, // Exceptional (+15%)
  },
  {
    // Point on, one min-bet win short of his target: hit the point → THE NAMEPLATE SWAP.
    name:          'Executive — one win from the corner office',
    markerIndex:   EXECUTIVE,
    crew:          STARTER_CREW,
    bankrollCents: target(EXECUTIVE) - getMinBet(EXECUTIVE),
    point:         6,
  },
  {
    // Last shooter, point on, rating Strong: a seven-out → TERMINATED, Position Eliminated memo.
    name:        'Executive — last shooter, point on',
    markerIndex: EXECUTIVE,
    crew:        STARTER_CREW,
    shooters:    1,
    point:       6,
  },
  {
    // A full offering bowl, point on: hit it → a big release × Hype; seven-out
    // → a big TRIBUTE (bell + choir).
    name:                 'Hierophant — big escrow, point on',
    markerIndex:          HIEROPHANT,
    crew:                 STARTER_CREW,
    point:                6,
    pendingAdditiveCents: Math.round(target(HIEROPHANT) * 0.2 / 100) * 100,
  },
  {
    // Point on, one min-bet win short of his target: hit the point → THE EYE CLOSES.
    name:          'Hierophant — one win from the eye',
    markerIndex:   HIEROPHANT,
    crew:          STARTER_CREW,
    bankrollCents: target(HIEROPHANT) - getMinBet(HIEROPHANT),
    point:         6,
  },
  {
    // Last shooter, point on: a seven-out → THE ORDER COLLECTS.
    name:        'Hierophant — last shooter, point on',
    markerIndex: HIEROPHANT,
    crew:        STARTER_CREW,
    shooters:    1,
    point:       6,
  },
  {
    // Floor 6 with The Covenant (earned from the Hierophant), last shooter,
    // point on: a seven-out → THE ORDER PROTECTS, and the run goes on.
    name:        'Covenant — Floor 6, last shooter, point on',
    markerIndex: ATLANTIS_1,
    crew:        STARTER_CREW,
    shooters:    1,
    point:       6,
  },
  // The Sovereign's tide (FB-037): boss counter LOW 0 · EBB 1 · HIGH 2 · FLOW 3.
  {
    // Dead Calm: the Odds square is waterlogged; no odds bets.
    name:        'Sovereign — Dead Calm, point on',
    markerIndex: SOVEREIGN,
    crew:        STARTER_CREW,
    point:       6,
    bossCounter: 0,
  },
  {
    // The Undertow: a seven-out → the sea fills, drains, drags 35% of the bankroll.
    name:        'Sovereign — Undertow, point on',
    markerIndex: SOVEREIGN,
    crew:        STARTER_CREW,
    point:       6,
    bossCounter: 1,
  },
  {
    // High Tide, no Covenant: a seven-out → the wave drowns two shooters.
    name:        'Sovereign — High Tide, point on (no Covenant)',
    markerIndex: SOVEREIGN,
    crew:        STARTER_CREW,
    point:       6,
    bossCounter: 2,
    compPerkIds: NO_COVENANT,
  },
  {
    // High Tide on the last two shooters, no Covenant: a seven-out → THE WAVE.
    name:        'Sovereign — High Tide, last two shooters',
    markerIndex: SOVEREIGN,
    crew:        STARTER_CREW,
    shooters:    2,
    point:       6,
    bossCounter: 2,
    compPerkIds: NO_COVENANT,
  },
  {
    // Point on, one min-bet win short of his target: hit the point → THE CROWN SINKS.
    name:          'Sovereign — one win from the crown',
    markerIndex:   SOVEREIGN,
    crew:          STARTER_CREW,
    bankrollCents: target(SOVEREIGN) - getMinBet(SOVEREIGN),
    point:         6,
  },
  {
    // On Fire in orbit: every roll the bleed takes 20% of the height above 1.0×;
    // guttering flames, the muffled crowd, a high fast-decaying orbit.
    name:        'Commander — On Fire, point on',
    markerIndex: COMMANDER,
    crew:        STARTER_CREW,
    hype:        3.0,
    point:       6,
  },
  {
    // Point on, one min-bet win short of his target: hit the point → ESCAPE VELOCITY.
    name:          'Commander — one win from escape',
    markerIndex:   COMMANDER,
    crew:          STARTER_CREW,
    bankrollCents: target(COMMANDER) - getMinBet(COMMANDER),
    point:         6,
  },
  {
    // Last shooter, high orbit, point on: a seven-out → "we have a problem" →
    // LOSS OF SIGNAL. (The Covenant is held at Floor 7, so it's left out here.)
    name:        'Commander — last shooter, point on',
    markerIndex: COMMANDER,
    crew:        STARTER_CREW,
    shooters:    1,
    hype:        2.0,
    point:       6,
    compPerkIds: [COMP_PERK_IDS.THE_VIG, COMP_PERK_IDS.MEMBER_JACKET, COMP_PERK_IDS.SEA_LEGS, COMP_PERK_IDS.POSEIDONS_FAVOR],
  },
  {
    // Point on, crew cash + Hype in transit: the next roll lands it ("RECEIVED")
    // and this roll's effects go back into transit on the transmission line.
    name:               'Emissary — signal in transit, point on',
    markerIndex:        EMISSARY,
    crew:               STARTER_CREW,
    hype:               1.5,
    point:              6,
    signalTransitCents: 500_000,
    signalTransitHype:  0.3,
  },
  {
    // Blacked out: the crew rail is dark, NO SIGNAL · 3 counts down, then
    // CONTACT RESTORED.
    name:            'Emissary — blackout (3 rolls left)',
    markerIndex:     EMISSARY,
    crew:            STARTER_CREW,
    signalDarkRolls: 3,
  },
  {
    // Point on, one min-bet win short of his target: hit the point → MESSAGE RECEIVED.
    name:          'Emissary — one win from contact',
    markerIndex:   EMISSARY,
    crew:          STARTER_CREW,
    bankrollCents: target(EMISSARY) - getMinBet(EMISSARY),
    point:         6,
  },
  {
    // Last shooter, point on, something in transit: a seven-out → SIGNAL LOST →
    // TRANSLATED. (The Covenant is held at Floor 8, so it's left out here.)
    name:               'Emissary — last shooter, point on',
    markerIndex:        EMISSARY,
    crew:               STARTER_CREW,
    shooters:           1,
    point:              6,
    signalTransitCents: 500_000,
    compPerkIds:        [COMP_PERK_IDS.THE_VIG, COMP_PERK_IDS.MEMBER_JACKET, COMP_PERK_IDS.SEA_LEGS, COMP_PERK_IDS.POSEIDONS_FAVOR],
  },
  {
    // FB-040: three rooms stacked — Sarge's clock, the Executive's review and the
    // Emissary's signal lag are all in force (a 7-out builds a random fourth).
    name:             'Architect — three rooms stacked',
    markerIndex:      ARCHITECT,
    crew:             STARTER_CREW,
    bossCounter:      2,
    convergenceRooms: [5, 11, 23],
  },
  {
    // FB-040: a fresh fight — his entry cinematic, then the first room is drawn
    // in (the blueprint rebuild) and he names it.
    name:        'Architect — first room',
    markerIndex: ARCHITECT,
    crew:        STARTER_CREW,
  },
  {
    // Three rooms stacked (Sarge, the Executive, the Emissary), point on, one win
    // short of $60M: hit the point → THE PATTERN BREAKS, the three rooms flashing past.
    name:             'Architect — one win from the end',
    markerIndex:      ARCHITECT,
    crew:             STARTER_CREW,
    bossCounter:      2,
    convergenceRooms: [5, 11, 23],
    point:            6,
    bets:             { passLine: FINAL_PASS_LINE, odds: 0, hardways: { hard4: 0, hard6: 0, hard8: 0, hard10: 0 } },
    bankrollCents:    target(ARCHITECT) - FINAL_PASS_LINE,
  },
  {
    // Last shooter, three rooms stacked (the Hierophant, the Commander, the
    // Foreman), point on: a seven-out → ARCHIVED. (The Covenant is left out so the
    // run can end.)
    name:             'Architect — last shooter, rooms stacked',
    markerIndex:      ARCHITECT,
    crew:             STARTER_CREW,
    shooters:         1,
    bossCounter:      2,
    convergenceRooms: [14, 20, 2],
    point:            6,
    compPerkIds:      [COMP_PERK_IDS.THE_VIG, COMP_PERK_IDS.MEMBER_JACKET, COMP_PERK_IDS.SEA_LEGS, COMP_PERK_IDS.POSEIDONS_FAVOR, COMP_PERK_IDS.THE_FREQUENCY],
  },
  {
    name:          'Final marker — hit the point to win',
    markerIndex:   ARCHITECT,
    crew:          STARTER_CREW,
    point:         6,
    bets:          { passLine: FINAL_PASS_LINE, odds: 0, hardways: { hard4: 0, hard6: 0, hard8: 0, hard10: 0 } },
    // Pass line pays 1:1 on the point, so this lands at target + pass line.
    bankrollCents: target(ARCHITECT) - FINAL_PASS_LINE,
  },

  // ── FB-043 crew synergies — the first wave (IDs 31–40) ────────────────────
  {
    // The Feedback Loop's core on Floor 2: the Lookout adds Hype → the Wingman
    // pays → the Hype Man adds Hype. Roll a 6 on either die to see the chain.
    name:          'Rail — Feedback core (Lookout · Wingman · Hype Man)',
    markerIndex:   3,
    crew:          [16, 31, 32],
    bankrollCents: 20_000,
  },
  {
    // ADVANCE → the pub: the Lookout and Ace are seated, so a synergy card
    // (Wingman / Hype Man) leads the draft. $300+ to buy rounds ($15 · $30 · $60).
    name:          'Pub — synergy card + Buy Another Round',
    markerIndex:   4,
    entry:         'transition',
    crew:          [16, 17, 18],
  },
  {
    // The Loan Shark lends 1.5× max bet on every come-out; clear the marker to
    // see them collect (debt + 50%). Fire them at the pub and they collect too.
    name:          'Rail — Loan Shark (borrowed cash)',
    markerIndex:   4,
    crew:          [40, 17, 18],
    ignoreUnlocks: true,
  },
  {
    // The Fence cashes Hype above 2.0× into crew cash every roll; the Arsonist
    // burns it on a 7-out into a multiplier for the next win.
    name:          'Rail — Fence + Arsonist (converters)',
    markerIndex:   13,
    crew:          [16, 19, 37, 39],
    ignoreUnlocks: true,
  },
  {
    // Copiers, on a Point Hit: the Understudy copies the Shark first (cyan spark,
    // the Shark's face); the Middle Child takes half of the Shark and half of
    // Holly (two cyan sparks, both faces); the Roadie fires Holly again (violet,
    // Holly's seat rings twice). Holly sits between them so neither runs out of
    // its 3 runs a roll.
    name:          'Rail — Understudy · Shark · Middle Child · Holly · Roadie',
    markerIndex:   13,
    point:         6,   // the Shark fires on a Point Hit: 🎲 DEV 3+3
    crew:          [34, 8, 36, 11, 33],
    unlockedSlots: 5,
    ignoreUnlocks: true,
  },
  // ── FB-043 Phase 5 — the chain on the rail ────────────────────────────────
  {
    // The Feedback Loop: roll a 6 (🎲 DEV) — the Lookout's Hype sets off the
    // Wingman, whose cash sets off the Hype Man, whose Hype sets off the second
    // Wingman. Three gold sparks, a rising run of notes, CHAIN ×3 / ×4, and only
    // the first and last links bark.
    name:          'Rail — The Feedback Loop (Lookout · Wingman · Hype Man · Wingman)',
    markerIndex:   3,
    crew:          [16, 31, 32, 31],
    unlockedSlots: 4,   // marker 3 defaults to 3 seats — the second Wingman needs the 4th
    bankrollCents: 20_000,
  },
  {
    // The Bank: Hype starts at 3.0× — any roll, the Fence cashes everything
    // above 2.0× (a green spark from the last Hype fire). Holly / the Momentum
    // keep feeding it; the Arsonist's stored burn shows as a badge after a 7-out.
    name:          'Rail — The Bank (Holly · Momentum · Fence · Arsonist)',
    markerIndex:   13,
    crew:          [11, 19, 37, 39],
    hype:          3,
    ignoreUnlocks: true,
  },
  // ── FB-043 Phase 6 — the second wave (IDs 41–52) ──────────────────────────
  {
    // The Collector starts at ×1.40 (badge) and keeps +0.01× for every other
    // fire — watch the badge tick up roll by roll.
    name:          'Rail — Collector (×1.40 and growing)',
    markerIndex:   13,
    crew:          [24, 25, 41, 19],
    unlockedSlots: 4,
    crewMemory:    [null, null, { hundredths: 40 }],
    ignoreUnlocks: true,
  },
  {
    // The Apprentice has watched the Shark fire 14 times (badge 14/15). Hit the
    // point (🎲 DEV 3+3): the Shark fires, and the Apprentice graduates — "I'm you now."
    name:          'Rail — Apprentice (one fire from graduating)',
    markerIndex:   13,
    point:         6,
    crew:          [8, 42],
    crewMemory:    [null, { of: 8, count: 14 }],
    ignoreUnlocks: true,
  },
  {
    // The Streaker is 4 busy rolls in (badge 4🔥). The Union Rep fires every
    // roll (shares Hype with Holly); keep 3+ crew firing or the streak goes cold.
    name:          'Rail — Streaker (4 busy rolls in)',
    markerIndex:   13,
    crew:          [46, 24, 11, 43],
    unlockedSlots: 4,
    crewMemory:    [null, null, null, { streak: 4 }],
    ignoreUnlocks: true,
  },
  {
    // ADVANCE → the pub: FEED THE CANNIBAL · SHARK (tap twice). One meal a visit;
    // Buy Another Round doesn't give another.
    name:          'Pub — feed the Cannibal',
    markerIndex:   16,
    entry:         'transition',
    crew:          [44, 8, 11],
    ignoreUnlocks: true,
  },
  {
    // A Cannibal who has eaten the Shark and Holly (badge 🍖2): on a Point Hit
    // both meals fire from the Cannibal's seat at ×1.5.
    name:          'Rail — Cannibal carrying the Shark + Holly',
    markerIndex:   16,
    point:         6,
    crew:          [44],
    crewMemory:    [{ eaten: [8, 11] }],
    ignoreUnlocks: true,
  },
  {
    // Three empty seats: the Loner pays ×3.38 on every win.
    name:          'Rail — Loner + Whale (three empty seats)',
    markerIndex:   13,
    crew:          [45, 9],
    unlockedSlots: 5,
    ignoreUnlocks: true,
  },
  {
    // Four Hype crew share a type: the Union Rep adds +0.20 Hype every roll.
    name:          'Rail — Union Rep (four Hype crew)',
    markerIndex:   3,
    crew:          [46, 19, 20, 22],
    unlockedSlots: 4,
  },
  {
    // The Anchor in the last seat: +50% of the roll's crew cash per other fire.
    name:          'Rail — Anchor (last seat)',
    markerIndex:   13,
    crew:          [24, 25, 23, 47],
    unlockedSlots: 4,
    ignoreUnlocks: true,
  },
  {
    // Hype · Payout · Palindrome · Payout · Hype — reads the same both ways: ×2 on wins.
    // Drag any two crew out of order and it stops.
    name:          'Rail — Palindrome (Hype · Payout · ◆ · Payout · Hype)',
    markerIndex:   13,
    crew:          [11, 8, 48, 9, 12],
    unlockedSlots: 5,
    ignoreUnlocks: true,
  },
  {
    // Point 6 is up. Hit it with 🎲 DEV 3+3: the Doorman (come-outs only) and the
    // Even Keel (both dice even) fire anyway — red sparks from the Ringleader.
    // Seven out instead: the Floor Walker refunds even once it's spent this shooter.
    name:          'Rail — Ringleader (EVERYBODY UP)',
    markerIndex:   15,
    point:         6,
    crew:          [49, 24, 23, 30, 5],
    unlockedSlots: 5,
    ignoreUnlocks: true,
  },
  {
    // Every blank counts twice: the Bookkeeper and the Pressure Cooker tick at
    // double speed (roll blanks with point 6 up).
    name:          'Rail — Insomniac + Bookkeeper + Pressure Cooker',
    markerIndex:   3,
    point:         6,
    crew:          [50, 28, 29],
    ignoreUnlocks: true,
  },
  {
    // Point 6 is up. Seven out (🎲 DEV 3+4): the Martyr leaves to save the shooter —
    // "Go on without me." — and the Shark and Holly get +25% for good.
    name:          'Rail — Martyr (seven out to see the save)',
    markerIndex:   3,
    point:         6,
    crew:          [8, 51, 11],
    ignoreUnlocks: true,
  },
  // ── FB-043 Phase 6 — boss interplay ───────────────────────────────────────
  {
    // Mme. Le Prix's charm always lands on the Scapegoat; they're paid hazard
    // pay (0.1× max bet) every roll under the glass. The Shark and Holly run free.
    name:          'Boss — Le Prix vs the Scapegoat',
    markerIndex:   8,
    crew:          [8, 52, 11],
    ignoreUnlocks: true,
  },
  {
    // The Bodyguard guards both neighbours: the charm can only land on the
    // Bodyguard themself, every come-out.
    name:          'Boss — Le Prix vs the Bodyguard',
    markerIndex:   8,
    crew:          [8, 35, 11],
    ignoreUnlocks: true,
  },
  {
    // The Emissary's blackout (4 rolls): the dark rail sits out — except Ace and
    // Holly, either side of the Bodyguard, who keep firing (a roll late). The
    // Scapegoat, dark, is paid hazard pay.
    name:          'Boss — Emissary blackout vs Bodyguard + Scapegoat',
    markerIndex:   23,
    crew:          [17, 35, 11, 52],
    unlockedSlots: 4,
    signalDarkRolls: 4,
    ignoreUnlocks: true,
  },
  {
    // Sarge's clock has 4 of 6 rolls used, point 6 up. One blank with the
    // Insomniac counts twice — TIME'S UP. The trap, on purpose.
    name:          "Boss — Sarge's clock vs the Insomniac (the trap)",
    markerIndex:   5,
    point:         6,
    bossCounter:   4,
    crew:          [50, 28],
    ignoreUnlocks: true,
  },
  // ── FB-043 Phase 7 — the Combo Book: one preset per combo the others miss ──
  // (Found elsewhere: the Feedback Loop, the Bank, the Fall Guy — Le Prix vs the
  // Scapegoat, 3 rolls — the Long Shift — Insomniac + counters, 3 blanks — the
  // Graduate, the Mirror Hall — the copier rail, a Point Hit — the Lone Wolf,
  // the Glutton.) Dev runs show COMBO DISCOVERED but never record it.
  {
    // The Arsonist has ×2.00 stored (badge): win any roll and it lands.
    name:          'Combo — Burn It Down (×2.00 stored)',
    markerIndex:   13,
    crew:          [11, 39],
    crewMemory:    [null, { burn: 200 }],
    ignoreUnlocks: true,
  },
  {
    // Hit point 6 with 🎲 DEV 3+3: the Doorman, Even Keel, Contrarian and
    // Grinder all miss their own triggers — the Ringleader forces all four.
    name:          'Combo — The Circus (Ringleader + four)',
    markerIndex:   15,
    point:         6,
    crew:          [49, 24, 23, 30, 25],
    unlockedSlots: 5,
    ignoreUnlocks: true,
  },
  {
    // Five crew, the Anchor last: hit the point and the Anchor pays for everyone.
    name:          'Combo — Full House (five crew, Anchor last)',
    markerIndex:   13,
    point:         6,
    crew:          [11, 8, 9, 6, 47],
    unlockedSlots: 5,
    ignoreUnlocks: true,
  },
  {
    // Secret: the Apprentice is one Whale fire from becoming a second Whale.
    // Hit the point (🎲 DEV 3+3).
    name:          'Combo — secret: Two Whales',
    markerIndex:   13,
    point:         6,
    crew:          [9, 42],
    crewMemory:    [null, { of: 9, count: 14 }],
    ignoreUnlocks: true,
  },
  {
    // Secret: Lookout · Palindrome · Ace — Dice · ◆ · Dice, all Starters. Any win.
    name:          'Combo — secret: Home-Grown',
    markerIndex:   13,
    crew:          [16, 48, 17],
    unlockedSlots: 3,
    ignoreUnlocks: true,
  },
  {
    // Secret: the Foreman's room, your last shooter, point 6 up. Seven out
    // (🎲 DEV 3+4): the Martyr saves the last one.
    name:          'Combo — secret: Last Rites',
    markerIndex:   2,
    point:         6,
    shooters:      1,
    crew:          [8, 51, 11],
    ignoreUnlocks: true,
  },
];
