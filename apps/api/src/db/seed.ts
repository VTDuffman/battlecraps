// =============================================================================
// BATTLECRAPS — DATABASE SEED
// apps/api/src/db/seed.ts
//
// Populates the `crew_definitions` table with all 52 crew members (FB-043
// added 31–52; the parked survival Legendaries 53–55 are never seeded).
// Run once after the initial Drizzle migration:
//
//   cd apps/api && npx tsx --env-file=.env src/db/seed.ts
//
// Safe to re-run — uses INSERT ... ON CONFLICT DO UPDATE so it is idempotent.
// If a crew member's metadata changes in the shared package, re-running the
// seed will update the DB to match without needing a manual migration.
// =============================================================================

import {
  lefty,
  physicsProfessor,
  mechanic,
  mathlete,
  floorWalker,
  regular,
  bigSpender,
  shark,
  whale,
  nervousIntern,
  hypeTrainHolly,
  drunkUncle,
  mimic,
  oldPro,
  luckyCharm,
  lookout,
  aceMcgee,
  closeCall,
  momentum,
  echo,
  silverLining,
  oddCouple,
  evenKeel,
  doorman,
  grinder,
  handicapper,
  mirror,
  bookkeeper,
  pressureCooker,
  contrarian,
  // FB-043 rail crew — first wave (IDs 31–40), second wave (41–52)
  wingman, hypeMan, roadie, understudy, bodyguard, middleChild,
  fence, alchemist, arsonist, loanShark,
  collector, apprentice, streaker, cannibal, loner, unionRep,
  anchor, palindrome, ringleader, insomniac, martyr, scapegoat,
} from '@battlecraps/shared';
import type { CrewMember } from '@battlecraps/shared';
import { db, pgClient } from './client.js';
import { crewDefinitions } from './schema.js';
import { sql } from 'drizzle-orm';

// ---------------------------------------------------------------------------
// Rarity — authoritative tier for each crew member
// ---------------------------------------------------------------------------

const RARITY: Record<number, string> = {
  1: 'Epic', 2: 'Rare', 3: 'Legendary',
  4: 'Rare', 5: 'Uncommon', 6: 'Uncommon',
  7: 'Uncommon', 8: 'Rare', 9: 'Legendary',
  10: 'Common', 11: 'Uncommon', 12: 'Rare',
  13: 'Epic', 14: 'Epic', 15: 'Rare',
  16: 'Starter', 17: 'Starter', 18: 'Starter',
  19: 'Starter', 20: 'Starter', 21: 'Starter', 22: 'Starter',
  23: 'Starter', 24: 'Starter', 25: 'Starter',
  26: 'Starter', 27: 'Starter',
  28: 'Starter', 29: 'Starter', 30: 'Starter',
};

// ---------------------------------------------------------------------------
// Brief descriptions — one sentence shown on crew cards and hover tooltips.
// Canonical copy — mirrored in docs/frameworks/crew_framework.md.
// ---------------------------------------------------------------------------

const BRIEF_DESCRIPTIONS: Record<number, string> = {
  1:  'Re-rolls a Seven Out once per shooter.',
  2:  'On a paired roll in the point phase, nudges both dice one pip toward the point — sometimes right onto it.',
  3:  'Once per shooter: lock a die to any face for up to 4 rolls.',
  4:  'Active Hardway bets survive a soft-number hit — and earn a floor-scaled bonus when they do.',
  5:  'On Seven Out, refunds your Pass Line bet — except on the final shooter.',
  6:  'Adds a floor-scaled bonus to every Natural.',
  7:  'Adds a floor-scaled cash bonus to every Hardway win.',
  8:  'Adds a floor-scaled cash bonus to every Point Hit.',
  9:  'Multiplies all winning payouts by 1.2×.',
  10: 'Adds +0.45× Hype on every Natural.',
  11: 'Adds +0.25× Hype on every Point Hit.',
  12: '33% chance per roll: +0.75× Hype or −0.25× Hype.',
  13: 'Copies the ability of the last crew member that fired.',
  14: 'Raises the table bet ceiling from 10% to 15% of the Marker target.',
  15: 'On the first Seven Out per shooter, injects +1.0 Hype before the reset.',
  16: 'Adds Hype whenever a 6 appears on either die.',
  17: 'Adds a flat bonus whenever a 1 appears on either die.',
  18: 'Pays out whenever the dice show consecutive face values.',
  19: 'Adds Hype whenever this roll\'s total is higher than the last.',
  20: 'Pops Hype when the dice repeat the same total as the last roll.',
  21: 'Converts a Craps Out into a Hype bump.',
  22: 'Adds Hype whenever both dice show odd faces.',
  23: 'Pays a flat bonus whenever both dice show even faces.',
  24: 'Pays a small bonus on every come-out roll regardless of outcome.',
  25: 'Earns a steady bonus on every in-between point-phase roll.',
  26: 'Adds Hype when a point is set — more for harder points.',
  27: 'Adds Hype on any roll totalling 7, regardless of phase.',
  28: 'Pays out on every 3rd roll of the current shooter, like clockwork.',
  29: 'Releases a big payout after 5 consecutive blank point-phase rolls.',
  30: 'Pays cash whenever this roll\'s total is lower than the last.',
  // ── FB-043 rail crew — first wave ──
  31: 'When the crew member to their left adds Hype, adds a floor-scaled cash bonus.',
  32: 'When the crew member to their left adds cash, +0.35 Hype.',
  33: 'Fires the crew member to their left again.',
  34: 'Copies the crew member to their right — and goes first.',
  35: 'Their neighbours can\'t be charmed, and keep firing through a blackout.',
  36: 'With a neighbour on each side, adds half of each one\'s effect.',
  37: 'Cashes out Hype above 2.0× into crew cash.',
  38: 'On a win, turns the crew cash before them into a multiplier.',
  39: 'A Seven Out burns your Hype into a multiplier for your next win.',
  40: 'Lends you crew cash every come-out. Repaid with 50% interest when the marker clears.',
  // ── FB-043 rail crew — second wave ──
  41: 'Every other crew member\'s fire adds +0.01× for good — on every win.',
  42: 'Studies the crew member to their left. After 15 of their fires, becomes them.',
  43: '+0.1× on wins for every roll in a row that 3+ different crew fired.',
  44: 'At the pub, eats the crew member to their right — and carries their ability at ×1.5.',
  45: '×1.5 on wins for every empty seat on your rail.',
  46: '+0.05 Hype every roll for each crew member who shares a type with another.',
  47: 'In the last seat: +50% of the roll\'s crew cash for each other crew member who fired.',
  48: 'If your rail\'s types read the same both ways, ×2 on wins.',
  49: 'On a Point Hit, every crew member fires. On a Seven Out, every save fires — even a spent one.',
  50: 'Every blank roll counts twice — for your counters, and for Sarge\'s clock.',
  51: 'Stops a Seven Out by leaving the crew. Their neighbours fire 25% stronger for good.',
  52: 'Mme. Le Prix\'s charm always lands on them — and they\'re paid while charmed or blacked out.',
};

// ---------------------------------------------------------------------------
// Detailed descriptions — 2–3 sentences shown in the expanded help view.
// Canonical copy — mirrored in docs/frameworks/crew_framework.md.
// ---------------------------------------------------------------------------

const DETAILED_DESCRIPTIONS: Record<number, string> = {
  1:  'When the shooter rolls a Seven Out, Lefty steps in with a second chance. The dice are re-rolled — if the new roll isn\'t a 7, the shooter lives and play continues. Any Hype or bonuses already built up in the cascade carry through. One use per shooter.',
  2:  'During the point phase, whenever both dice show the same face, the Physics Prof shifts each die one pip toward the point. When the point is exactly one step away — a pair of 3s with the point on 8, say — that turns a near-miss into a Point Hit, and because the dice stay paired, a matching Hardway bet pays too. Does nothing on the come-out or when you\'ve already hit the point; no cooldown.',
  3:  'Tap the Mechanic to choose a die face (1–6). That value is held on one die for the next 4 rolls or until the shooter sevens out. The lock is applied before any other crew fires, so the rest of your crew sees it. One use per shooter.',
  4:  'When a roll hits a hardway total (4, 6, 8, or 10) with unmatched dice — a soft result that would normally wipe your Hardway bet — the Mathlete cancels that loss and keeps the bet alive. When the save fires, a floor-scaled bonus is also added to the payout pool — the Mathlete rewards the near-miss. Doesn\'t protect against a Seven Out, and doesn\'t interfere with hardway wins. Fires every qualifying roll; no cooldown.',
  5:  'When any shooter except the last sevens out, the Floor Walker gets your Pass Line stake back instead of losing it. Your Odds bet is not covered. Protection is used once per shooter and resets when a new shooter takes the table.',
  6:  'Every time the come-out roll is a Natural (7 or 11), the Regular adds a floor-scaled bonus to the payout pool — amplified by Hype and any active multipliers just like every other additive crew. No longer tied to your Pass Line bet size, so the bonus stays meaningful at every floor. Fires on every Natural; no cooldown.',
  7:  'Whenever a Hardway bet pays out, the Big Spender throws in a floor-scaled cash bonus. That bonus enters the payout pool before Hype is applied, so it scales up with your multiplier stack. Fires on every Hardway win; no cooldown.',
  8:  'Every time the shooter hits their point, the Shark adds a floor-scaled bonus to the payout pool. The bonus is applied before Hype and multipliers, so it gets amplified along with everything else. Fires on every Point Hit regardless of bet size; no cooldown.',
  9:  'On any roll that produces a winning payout, the Whale applies a 1.2× multiplier to the final result. Multiple multipliers from different crew stack by product — pair the Whale with the Mimic for a 1.44× combined boost. Does not fire on rolls where nothing wins.',
  10: 'Each come-out Natural (7 or 11) pumps global Hype up by 0.45×. Hype persists across rolls and amplifies every payout, so a steady stream of Naturals quietly compounds into a serious multiplier. No cooldown; fires on every Natural.',
  11: 'Every time the shooter hits their point, Holly adds 0.25× to global Hype. A run of consecutive Point Hits can stack Hype fast, turning every subsequent win into a bigger payout. No cooldown; fires on every Point Hit.',
  12: 'Each roll, the Drunk Uncle secretly rolls his own dice. He fires roughly one roll in three — when he does, an odd second die means +0.75× Hype; an even second die means −0.25× Hype. The upside is big, the downside is real, and he\'s unpredictable.',
  13: 'The Mimic repeats the exact action of whichever crew member fired immediately before it in the cascade. Place it after your most valuable crew to double that effect. In slot 0 the Mimic does nothing — there\'s no prior crew to copy. Slot 4 is the sweet spot. Copying a once-per-shooter save (Floor Walker, Lefty, Lucky Charm) uses the Mimic up until the next shooter, like the original.',
  14: 'The Old Pro raises your table bet ceiling from 10% to 15% of the Marker target — every roll, for the entire run. Bigger bets mean bigger payouts, and bigger payouts mean bigger records on the High Roller\'s Club leaderboard. No cooldown; the ceiling lift is always active while he\'s in your crew.',
  15: 'The first time each shooter sevens out, the Lucky Charm fires a +1.0 Hype boost before the reset kicks in. The server captures that delta, so the next shooter always starts with a Hype advantage. Once per shooter — the Charm resets when a new shooter takes the table. Stack with The Keepsake for an even softer landing.',
  16: 'The Lookout watches for the big number — any roll where at least one die lands on 6 generates +0.30 Hype. Fires on roughly 1 in 3 rolls, making it one of the most consistently active crew members. No conditions beyond the die face; no cooldown.',
  17: 'Snake eyes feel lucky now. Any roll where at least one die shows a 1 adds a floor-scaled bonus to your payout pool. Fires on roughly 1 in 3 rolls regardless of game phase or outcome. Pairs with The Lookout to cover more than half of all rolls between them.',
  18: 'When dice land on adjacent values — [1,2], [2,3], [3,4], [4,5], or [5,6] in either order — the Close Call adds a floor-scaled bonus to the payout pool. So close to a pair. Fires on roughly 1 in 4 rolls regardless of outcome or phase.',
  19: 'When the dice climb — any roll whose total beats the previous roll\'s total — the Momentum adds +0.3 Hype. The table reads the dice like a scoreboard. Fires on roughly 45% of rolls after the first of a shooter. Partners with The Echo and The Contrarian to cover nearly every roll with distinct rewards.',
  20: 'When the total matches the previous roll exactly, the Echo fires a +0.6 Hype burst — bigger than most Hype crew because repetition is rarer. Fires roughly 17% of rolls. Works alongside Momentum and Contrarian to cover almost every roll of a shooter with different rewards.',
  21: 'When the come-out craps out (2, 3, or 12), the Silver Lining adds +0.6 Hype as consolation. The worst come-out result now builds toward something — turning grief into momentum for the next roll. Fires on every Craps Out; no cooldown.',
  22: 'When both dice land on odd values (1, 3, or 5), the Odd Couple adds +0.3 Hype. Fires on 25% of all rolls regardless of phase or outcome. Pairs with The Even Keel to cover 50% of rolls between them — Hype on odd rolls, cash on even ones.',
  23: 'When both dice land on even values (2, 4, or 6), the Even Keel adds a floor-scaled bonus to the payout pool. Smooth and steady — fires on 25% of rolls. Partners with The Odd Couple to cover half of all rolls: Even Keel provides cash income while Odd Couple builds Hype.',
  24: 'Every time a come-out roll happens — Natural, Craps Out, or Point Set — the Doorman adds a floor-scaled bonus to the payout pool. The Doorman means every new come-out earns something, making the transition between shooters feel productive.',
  25: 'Every point-phase roll that doesn\'t resolve — no Point Hit, no Seven Out — the Grinder adds a floor-scaled bonus to the payout pool. Most point-phase rolls are blanks, so the Grinder turns the longest stretches of waiting into steady income.',
  26: 'Every time the come-out establishes a point, the Handicapper adds Hype scaled to difficulty: Point 6 or 8 gives +0.15 Hype, Point 5 or 9 gives +0.3, and Points 4 or 10 give +0.45. The Handicapper makes hard points feel like an opportunity instead of a threat.',
  27: 'Opposite faces of a real die always sum to 7. When the dice show that balance — Natural on come-out or Seven Out in point phase — the Mirror banks +0.3 Hype regardless. Seven Outs are still costly, but you carry Hype into the next shooter. Naturals get an extra Hype bump on top of the win.',
  28: 'Every third roll — regardless of outcome, phase, or dice values — the Bookkeeper adds a floor-scaled bonus to the payout pool. You can count it out loud: "One, two, THREE." The count resets when a new shooter steps up.',
  29: 'Every fifth blank roll in a row during the point phase — no Point Hit, no Seven Out — triggers a release: +0.75 Hype and a floor-scaled cash bonus. Each blank roll builds pressure; every five it releases, so long point phases become something to root for. The count resets whenever the point resolves.',
  30: 'When the dice fall — any roll whose total is below the previous roll\'s total — the Contrarian adds a floor-scaled bonus to the payout pool. Going down? Bank some cash. Different reward from The Momentum (Hype on ascent) and The Echo (big Hype on repeat) — together the three cover nearly every roll of a shooter with distinct rewards.',
  // ── FB-043 rail crew — first wave ──
  31: 'The Wingman watches their left. Whenever the crew member in the seat to their left adds Hype on a roll, the Wingman adds a floor-scaled cash bonus (0.4× max bet) to the payout pool — amplified by Hype like any crew cash. An empty seat on their left means no partner. Put them right of a Hype crew member; put a Hype Man to their right and the chain keeps going.',
  32: 'The Hype Man watches their left. Whenever the crew member in the seat to their left adds cash on a roll, the Hype Man adds +0.35 Hype. An empty seat on their left means no partner. The mirror of the Wingman — alternate the two and one roll can run the whole rail.',
  33: 'If the crew member to their left fired this roll, the Roadie runs their ability a second time. Never a Dice crew member (a second re-roll could undo a save) and never another Roadie. One crew member\'s ability runs at most 3 times in a roll, however it\'s copied.',
  34: 'Before the crew member to their right takes their turn, the Understudy checks whether that crew member\'s ability would fire — from the Understudy\'s seat — and, if it would, uses it first. The Mimic copies whoever fired before it; the Understudy copies the one coming next. A copy can copy a copy, three deep at most.',
  35: 'The Bodyguard never fires. Instead, the crew members on either side of them are protected: Mme. Le Prix can\'t charm them (she picks someone else — the Bodyguard is fair game), and they keep firing through The Emissary\'s blackout (still a roll late). Seat them between your two most important crew.',
  36: 'The Middle Child only works between two crew members. On a roll where either neighbour\'s ability would fire, the Middle Child adds half of it — Hype, crew cash and multipliers only (half a re-roll isn\'t a thing). Two strong neighbours, two half-copies.',
  37: 'Every roll your Hype is above 2.0×, the Fence cashes out the excess as crew cash — 0.2× max bet for every 0.1× of Hype — and Hype drops to 2.0×. That roll pays at 2.0×, but the cash is banked: it can\'t bleed away (The Commander) or reset on a Seven Out.',
  38: 'On a winning roll, the Alchemist takes all the crew cash added before them that roll and turns it into a multiplier: ×(1 + 0.5 for every max bet taken). A multiplier scales the whole payout — your bets\' winnings included — so the Alchemist pays off when the base win is big. Seat them after your cash crew.',
  39: 'On a Seven Out, the Arsonist burns the Hype the reset is about to take: half of everything above 1.0× becomes a one-shot multiplier on your next win (at 3.0× Hype, that\'s ×2.0). A bigger burn replaces a smaller one; the next win spends it.',
  40: 'On every come-out roll the Loan Shark lends you crew cash — 1.5× max bet, amplified by Hype like any crew cash. It\'s all borrowed: when the marker clears, the debt is repaid with 50% interest from your bankroll. Can\'t cover it? They take what\'s there and leave. Firing them collects what you owe, too.',
  // ── FB-043 rail crew — second wave ──
  41: 'Every time another crew member fires, the Collector keeps +0.01× for good, and applies all of it to every winning payout: ×(1 + what they\'ve collected). Copies and re-fires count. It never resets while they stay on the rail — a Collector hired early and kept is worth far more than one hired late.',
  42: 'The Apprentice watches the crew member to their left and counts their fires. At 15 they graduate — they permanently become a copy of that crew member, in their own seat. Change who sits on their left and the count starts again. They can learn anyone but another Apprentice.',
  43: 'On every roll where 3 or more different crew members fire, the Streaker\'s streak grows by one; a quieter roll resets it. On a win they apply ×(1 + 0.1 per roll in the streak). Pairs with crew who fire every roll — a copier counts as one of the three; a re-fire of the same crew member doesn\'t.',
  44: 'At a pub you can feed the Cannibal the crew member to their right: that crew member is gone for good, and the Cannibal carries their ability from then on — at ×1.5 Hype, crew cash and multipliers, from the Cannibal\'s seat. They can eat again at later pubs and keep everything. Saves (Lefty, the Floor Walker, the Lucky Charm, the Martyr) are edible too, at full strength, once per shooter. Dice crew, copiers and crew whose power is their memory are not.',
  45: 'On a win the Loner applies ×1.5 for every empty seat on your active rail — the seats Board Seat and Cargo Hold add count too. The Loner with one partner and three empty seats is ×3.38; alone with four, ×5.06. Spending a pub on nobody is a strategy.',
  46: 'Every roll, the Union Rep adds +0.05 Hype for each crew member on the rail who shares a type (Dice, Table, Payout, Hype, Wildcard) with someone else there — a pair is +0.10, three of a kind +0.15, the Union Rep included. Small, but it never misses a roll.',
  47: 'The Anchor only works in your last active seat. After everyone else has fired, they add 50% of this roll\'s crew cash for each other crew member who fired — four others fired, they triple it. Build a rail that fires together and put the Anchor at the end.',
  48: 'Read your rail\'s types left to right, then right to left (an empty seat counts as its own type). If they match — Hype · Payout · Palindrome · Payout · Hype, or empty · Dice · Palindrome · Dice · empty — the Palindrome applies ×2 to every winning payout. Order is everything.',
  49: 'On a Point Hit every crew member fires, whether their trigger holds or not. On a Seven Out every save on the rail fires — even one already spent this shooter: Lefty re-rolls again, the Floor Walker refunds again. Dice crew, copiers and rail-shape crew aren\'t forced. The loudest seat on the rail.',
  50: 'The Insomniac never fires. Instead every blank roll counts twice for anything that counts rolls: the Bookkeeper, the Pressure Cooker, the Streaker — and Sarge\'s clock, which runs out twice as fast. Pairs with your counters; a trap in Sarge\'s room.',
  51: 'On a Seven Out the Martyr leaves the crew to save the shooter: the roll becomes a blank, every bet stays up, and the shooter lives. The crew members on either side of them fire 25% stronger from then on, for as long as they stay on the rail. Can\'t stop Sarge\'s TIME\'S UP — no save can.',
  52: 'Anything that picks a crew member picks the Scapegoat: Mme. Le Prix\'s charm lands on them every time, leaving the rest of your rail free. While they\'re charmed or blacked out (The Emissary), they\'re paid hazard pay — 0.1× max bet a roll. Pairs with the Bodyguard: a guarded rail, and the goat takes the hit.',
};

// ---------------------------------------------------------------------------
// Unlock quotes — IDs 1–15 only; shown in the cinematic unlock modal.
// First-person voice of the crew member describing what attracted them to
// the player's play. Leave as empty string '' until authored — the modal
// skips the section when the string is empty.
// ---------------------------------------------------------------------------

const UNLOCK_QUOTES: Record<number, string> = {
  1:  'Impressive, kid. I thought you were done for sure. But, you\'ve got something special. I can show you a special trick of mine to take care of that pesky seven out.',
  2:  'Only a master of time and space could pull off a trick like that! I\'ve got some tricks of my own that could be of use to you.',
  3:  'You have to be doing something to those dice to get them to land like that! If you show me yours, I\`ll show you mine.',
  4:  'I\'ve got a special system that can prevent losing precious hardway bets to soft rolls. It\'s a bit of a gamble, but it could be worth it.',
  5:  'Seven outs are a pain, I know how to soften that blow a bit.',
  6:  'Is there anything better than a couple of naturals? I\'d pay to see those.',
  7:  'If you like hardways, I have enough puns to last all night!',
  8:  'You look like you\'re out for blood. I could smell it from miles away.',
  9:  'Scared money don\'t make money. Let\'s make some money!',
  10: 'Wait, sevens are good? I thought they were bad? I don\'t get this game, but I love watching you play!',
  11: 'Let\'s go shooter! If you bring the points, I\'ll bring the hype!',
  12: 'Listen...hersh the thingaboutcrapz. It all schtarted when I...forgot...are we in a casino?',
  13: 'The best part about this game is the power of freindship! We all win together!',
  14: 'I know a pro when I see one. Well done, I\'ll see you out there next time.',
  15: 'Why do I only get lucky when there\'s no one else around to see it? Shenanigans!',
  // ── FB-043 rail crew (Phase 8) — the unlockable 19 (the Wingman, Hype Man and Union Rep are Starters) ──
  33: 'That loop you just ran? I can play it twice. Put me on the end of the line.',
  34: 'I\'ve watched that Mimic work for weeks. Copying the last act is easy — I copy the next one.',
  35: 'She went for your crew and missed every time. I can make that permanent.',
  36: 'Everybody always forgets the one in the middle. Sit me between two of your best and see who gets forgotten.',
  37: 'Four times the Hype and nowhere to spend it? I know a guy. I AM the guy.',
  38: 'All that loose change on one roll. Give it to me and I\'ll make it something that multiplies.',
  39: 'You were on fire when it went out. Next time, let me keep the flame.',
  40: 'Down to your last few chips and you still cleared it. I like a client who pays back.',
  41: 'A hundred fires in one night. I kept every one of them. I keep everything.',
  42: 'You kept the same one in that seat for a whole floor. Loyal. Let me sit next to them and learn.',
  43: 'Five rolls in a row and nobody sat still. Don\'t stop now.',
  44: 'You watched an apprentice become the master. I take a more… direct approach to learning.',
  45: 'You beat a boss with almost nobody behind you. Some of us work better alone.',
  47: 'Every seat fired at once — three times. Put me in the last one and I\'ll pull for all of them.',
  48: 'Your rail read the same both ways. So do I.',
  49: 'Five acts discovered. Now let me put on the whole show.',
  50: 'Twelve rolls and that shooter never blinked. Neither do I.',
  51: 'Lefty keeps pulling them back from the edge. Someday someone has to stay there instead.',
  52: 'She kept picking the same one. Next time, let her pick me. I\'m used to it.',
};

// ---------------------------------------------------------------------------
// Unlock descriptions — IDs 1–15 only; Starter crew have no unlock condition.
// Canonical copy — mirrored in docs/frameworks/crew_framework.md.
// ---------------------------------------------------------------------------

const UNLOCK_DESCRIPTIONS: Record<number, string> = {
  1:  'Lose 3 or more shooters to Seven Out within a single marker segment and still clear it.',
  2:  'Roll 3 doubles in a row — three consecutive paired rolls within a single run.',
  3:  'Roll the exact same dice combination 3 times in a row.',
  4:  'Win a Hardway bet on 3 different numbers in a single run.',
  5:  'Lose a shooter to Seven Out on 8 separate occasions across all runs (cumulative).',
  6:  'Hit 3 Naturals in a single run.',
  7:  'Win 3 Hardway bets in a single run.',
  8:  'Accumulate 40 total Point Hits across all runs.',
  9:  'Reach a bankroll of $20,000 in a single run.',
  10: 'Roll a Natural (7 or 11) while on the first or second marker of a run.',
  11: 'Hit the point 3 consecutive times within a single shooter\'s run.',
  12: 'See Hype reach 3.0× in any single run.',
  13: 'Have 4 or more distinct crew bonuses activate in a single cascade.',
  14: 'Clear all 27 Gauntlet markers and defeat The Architect in a single run (win the game once).',
  15: 'Clear all 3 markers of any Gauntlet floor with only 1 crew member in your slots each time you clear.',
  // ── FB-043 rail crew — first wave ──
  33: 'Discover the Feedback Loop.',
  34: 'Have The Mimic fire 25 times.',
  35: 'Clear Mme. Le Prix without her charm landing on the same crew member twice.',
  36: 'Have both neighbours of your centre seat fire on the same roll, 10 times in one run.',
  37: 'Reach 4.0× Hype.',
  38: 'Earn 5× the max bet in crew cash on one roll.',
  39: 'Seven Out at 3.0× Hype or more.',
  40: 'Clear a marker after dropping below 10% of its target.',
  // ── FB-043 rail crew — second wave ──
  41: 'Have your crew fire 100 times in one run.',
  42: 'Keep one crew member in the same seat for a whole floor.',
  43: 'Have 3 or more crew fire on 5 rolls in a row.',
  44: 'Discover the Graduate.',
  45: 'Clear a boss with 2 or fewer crew.',
  47: 'Have every seat fire on one roll (5 crew or more), 3 times.',
  48: 'Clear a marker with a rail whose types read the same both ways.',
  49: 'Discover 5 combos.',
  50: 'Survive 12 rolls with one shooter.',
  51: 'Have Lefty save 10 shooters.',
  52: 'Have Mme. Le Prix charm the same crew member 3 times in one fight.',
};

// ---------------------------------------------------------------------------
// Build seed rows from canonical shared package definitions
// ---------------------------------------------------------------------------

const ALL_CREW: CrewMember[] = [
  // Original 15 (IDs 1–15) — require unlock
  lefty, physicsProfessor, mechanic,
  mathlete, floorWalker, regular,
  bigSpender, shark, whale,
  nervousIntern, hypeTrainHolly, drunkUncle,
  mimic, oldPro, luckyCharm,
  // Starter 15 (IDs 16–30) — always available
  lookout, aceMcgee, closeCall,
  momentum, echo, silverLining, oddCouple,
  evenKeel, doorman, grinder,
  handicapper, mirror,
  bookkeeper, pressureCooker, contrarian,
  // FB-043 rail crew — first wave (IDs 31–40), second wave (41–52). The three
  // parked survival Legendaries (53–55) are never seeded.
  wingman, hypeMan, roadie, understudy, bodyguard, middleChild,
  fence, alchemist, arsonist, loanShark,
  collector, apprentice, streaker, cannibal, loner, unionRep,
  anchor, palindrome, ringleader, insomniac, martyr, scapegoat,
];

async function seed(): Promise<void> {
  console.log('🎲 BattleCraps seed starting…');

  // Verify no duplicate IDs — this would indicate a bug in the shared package.
  const ids = ALL_CREW.map((c) => c.id);
  const uniqueIds = new Set(ids);
  if (uniqueIds.size !== ALL_CREW.length) {
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    throw new Error(`Duplicate crew IDs detected: [${dupes.join(', ')}]. Fix shared package before seeding.`);
  }

  const rows = ALL_CREW.map((crew) => ({
    id:                  crew.id,
    name:                crew.name,
    abilityCategory:     crew.abilityCategory,
    cooldownType:        crew.cooldownType,
    visualId:            crew.visualId,
    description:         BRIEF_DESCRIPTIONS[crew.id] ?? null,
    rarity:              RARITY[crew.id] ?? crew.rarity,
    briefDescription:    BRIEF_DESCRIPTIONS[crew.id] ?? null,
    detailedDescription: DETAILED_DESCRIPTIONS[crew.id] ?? null,
    unlockDescription:   UNLOCK_DESCRIPTIONS[crew.id] ?? '',
    unlockQuote:         UNLOCK_QUOTES[crew.id] ?? null,
    isStarterRoster:     ((RARITY[crew.id] ?? crew.rarity) === 'Starter'),
  }));

  // Upsert: safe to re-run. Updates all fields if they've changed.
  await db
    .insert(crewDefinitions)
    .values(rows)
    .onConflictDoUpdate({
      target: crewDefinitions.id,
      set: {
        name:                sql`excluded.name`,
        abilityCategory:     sql`excluded.ability_category`,
        cooldownType:        sql`excluded.cooldown_type`,
        visualId:            sql`excluded.visual_id`,
        description:         sql`excluded.description`,
        rarity:              sql`excluded.rarity`,
        briefDescription:    sql`excluded.brief_description`,
        detailedDescription: sql`excluded.detailed_description`,
        unlockDescription:   sql`excluded.unlock_description`,
        unlockQuote:         sql`excluded.unlock_quote`,
        isStarterRoster:     sql`excluded.is_starter_roster`,
      },
    });

  console.log(`✅ Seeded ${rows.length} crew members into crew_definitions.`);
  console.log('   IDs:', rows.map((r) => `${r.id} (${r.name})`).join('\n        '));

  await pgClient.end();
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
