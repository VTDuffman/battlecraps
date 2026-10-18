// =============================================================================
// CREW: THE MARTYR (FB-043 — Rule-breakers)
// packages/shared/src/crew/martyr.ts
//
// Category:  TABLE · Rare · Floor 2+
// Ability:   Stops a 7-out by leaving the crew: the roll becomes a blank (every
//            bet stays up) and the shooter lives. Their neighbours permanently
//            fire 25% stronger. "Go on without me."
// Cooldown:  none (they're gone after)
//
// Can't stop Sarge's TIME'S UP — the clock turns a blank into a 7-out after the
// cascade, like the other saves. Never copied or forced (`UNCOPYABLE_IDS`,
// `UNFORCED_IDS`): a copy would save the shooter with nobody leaving.
// =============================================================================

import type { CrewMember, ExecuteResult, RailView, RollDiceFn, SlotEffect, TurnContext } from '../types.js';
import { runCrew } from './rail.js';
import { calculateBasePayouts } from '../crapsEngine.js';
import { MARTYR_ID } from './ids.js';

/** The neighbours' permanent boost, in percent (FB-043 starting value — sim). */
const NEIGHBOUR_BOOST_PCT = 25;

export const martyr: CrewMember = {
  id:               MARTYR_ID,
  name:             'The Martyr',
  abilityCategory:  'TABLE',
  cooldownType:     'none',
  cooldownState:    0,
  visualId:         'martyr',
  rarity:           'Rare',
  minFloor:         2,

  trigger(ctx: TurnContext): boolean {
    return ctx.rollResult === 'SEVEN_OUT' && ctx.activePoint !== null;
  },

  apply(ctx: TurnContext, _rollDice: RollDiceFn, rail: RailView): ExecuteResult {
    if (ctx.activePoint === null) return { context: ctx, newCooldown: 0 };
    // The seven stands on the dice but counts as a blank: nothing pays, nothing
    // is lost (a 7 isn't a hardway number, so every bet stays up).
    const payouts = calculateBasePayouts(ctx.dice, 'NO_RESOLUTION', ctx.activePoint, ctx.bets);
    const seat = rail.slotIndex;
    const effects: SlotEffect[] = [{ slot: seat, becomes: null }];
    if (rail.left !== null)  effects.push({ slot: seat - 1, boostPct: NEIGHBOUR_BOOST_PCT });
    if (rail.right !== null) effects.push({ slot: seat + 1, boostPct: NEIGHBOUR_BOOST_PCT });
    return {
      context: {
        ...ctx,
        rollResult:         'NO_RESOLUTION',
        basePassLinePayout: payouts.passLine,
        baseOddsPayout:     payouts.odds,
        baseHardwaysPayout: payouts.hardways,
        baseStakeReturned:  payouts.stakeReturned,
        resolvedBets:       payouts.resolvedBets,
        flags:              { ...ctx.flags, martyrSaved: true },
      },
      newCooldown: 0,
      signal:      'SACRIFICE',
      slotEffects: effects,
    };
  },

  execute(ctx: TurnContext, rollDice: RollDiceFn): ExecuteResult {
    return runCrew(this, ctx, rollDice);
  },
};
