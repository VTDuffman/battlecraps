// =============================================================================
// CREW INDEX — Barrel export for all 52 crew implementations (31–52: FB-043)
// packages/shared/src/crew/index.ts
// =============================================================================

// DICE crew
export { lefty }              from './lefty.js';
export { physicsProfessor }   from './physicsProfessor.js';
export { mechanic }           from './mechanic.js';

// TABLE crew
export { mathlete }           from './mathlete.js';
export { floorWalker }        from './floorWalker.js';
export { regular }            from './regular.js';

// PAYOUT crew
export { bigSpender }         from './bigSpender.js';
export { shark }              from './shark.js';
export { whale }              from './whale.js';

// HYPE crew
export { nervousIntern }      from './nervousIntern.js';
export { hypeTrainHolly }     from './hypeTrainHolly.js';
export { drunkUncle }         from './drunkUncle.js';

// WILDCARD crew + The Lucky Charm (HYPE) — exported sentinel IDs for
// server-side special handling
export { mimic,       MIMIC_ID }         from './mimic.js';
export { oldPro,      OLD_PRO_ID }       from './oldPro.js';
export { luckyCharm,  LUCKY_CHARM_ID }   from './luckyCharm.js';

// DICE Starter crew (IDs 16–18)
export { lookout }          from './lookout.js';
export { aceMcgee }         from './aceMcgee.js';
export { closeCall }        from './closeCall.js';

// HYPE Starter crew (IDs 19–22)
export { momentum }         from './momentum.js';
export { echo }             from './echo.js';
export { silverLining }     from './silverLining.js';
export { oddCouple }        from './oddCouple.js';

// TABLE Starter crew (IDs 23–25)
export { evenKeel }         from './evenKeel.js';
export { doorman }          from './doorman.js';
export { grinder }          from './grinder.js';

// HYPE Starter crew, formerly PAYOUT (IDs 26–27)
export { handicapper }      from './handicapper.js';
export { mirror }           from './mirror.js';

// WILDCARD Starter crew (IDs 28–30)
export { bookkeeper }       from './bookkeeper.js';
export { pressureCooker }   from './pressureCooker.js';
export { contrarian }       from './contrarian.js';

// ── FB-043: the rail crew (IDs 31–52) ───────────────────────────────────────
// Neighbours
export { wingman }          from './wingman.js';
export { hypeMan }          from './hypeMan.js';
export { roadie }           from './roadie.js';
export { understudy }       from './understudy.js';
export { bodyguard }        from './bodyguard.js';
export { middleChild }      from './middleChild.js';
// Converters
export { fence }            from './fence.js';
export { alchemist }        from './alchemist.js';
export { arsonist }         from './arsonist.js';
export { loanShark, collectLoanSharkDebts } from './loanShark.js';
export type { LoanSharkCollection } from './loanShark.js';
// Scaling
export { collector }        from './collector.js';
export { apprentice } from './apprentice.js';
export { streaker }         from './streaker.js';
export { cannibal, feedCannibal, isEdible } from './cannibal.js';
// Rail shape
export { loner }            from './loner.js';
export { unionRep, unionMembers } from './unionRep.js';
export { anchor }           from './anchor.js';
export { palindrome, isPalindromeRail } from './palindrome.js';
// Rule-breakers
export { ringleader }       from './ringleader.js';
export { insomniac }        from './insomniac.js';
export { martyr }           from './martyr.js';
export { scapegoat }        from './scapegoat.js';
// Survival Legendaries (2026-10-19)
export { getawayDriver }    from './getawayDriver.js';
export { bailBondsman, postBail } from './bailBondsman.js';
export { fixer, fixRollsGranted } from './fixer.js';
