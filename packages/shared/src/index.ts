// =============================================================================
// BATTLECRAPS SHARED — Public API
// packages/shared/src/index.ts
// =============================================================================

// Shared game configuration (gauntlet, boss rules, marker targets, etc.)
export {
  GAUNTLET,
  MARKER_TARGETS,
  COMP_PERK_IDS,
  getMaxBet,
  getMinBet,
  isBossMarker,
  getBossEntryCounter,
  getSlotsAfterBossComp,
  getBossPayoffCents,
  pickEntryCharmSlot,
  guardedSlots,
  charmCandidates,
  blankTicksForSlots,
  getBossMinBet,
  getBaseHypeTick,
  STREAK_BASE_TICK,
  STREAK_INCREMENT,
  STREAK_CAP,
  RARITY_COST_MULTIPLIERS,
  getCrewHireCost,
  TUTORIAL_BANKROLL_CENTS,
  OPENING_BANKROLL_CENTS,
  isOpeningPub,
  isStarterOnlyPub,
  getRoundPriceCents,
  MAX_ROUNDS_PER_PUB,
  CREW_CASH_SCALE_BY_FLOOR,
  getCrewCashBaseCents,
} from './config.js';

export type {
  BossRuleType,
  BossRuleParams,
  CompRewardType,
  BossConfig,
  MarkerConfig,
} from './config.js';

// Boss rule hook registry + types
export { BOSS_RULE_HOOKS } from './bossRules/index.js';
export { getTideStage } from './bossRules/tidalSurge.js';
export type { TideStage, TideEffect } from './bossRules/tidalSurge.js';
export type { BossRuleHooks, BossRuleState } from './bossRules/index.js';

// All TypeScript interfaces and type aliases
export type {
  GamePhase,
  RunStatus,
  RollResult,
  AbilityCategory,
  CrewRarity,
  CooldownType,
  HardwayBets,
  Bets,
  TurnContextFlags,
  TurnContext,
  RollDiceFn,
  RailView,
  RailSlotView,
  RailFireView,
  FireGains,
  CopyOptions,
  CrewMemory,
  SlotEffect,
  RollTally,
  TallyResult,
  ExecuteResult,
  CrewMember,
  GameState,
  RollReceiptLineKind,
  RollReceiptLine,
  RollReceipt,
  LeaderboardEntry,
  GlobalLeaderboardResponse,
  PersonalLeaderboardResponse,
  LeaderboardResponse,
} from './types.js';

// Core craps resolution engine
export {
  classifyDiceOutcome,
  calculateBasePayouts,
  resolveRoll,
  settleTurn,
  validateOddsBet,
  buildRollReceipt,
} from './crapsEngine.js';

// Clockwise Cascade sequencing engine
export type { CascadeEvent, CascadeResult, CascadeOptions } from './cascade.js';
export { resolveCascade } from './cascade.js';

// The rail (FB-043) — the trigger / apply split + what a crew member sees of the rail
export {
  runCrew, SOLO_RAIL, buildRailView, applySlotEffects,
  crewCash, hasWin, gainsBetween, scaleGains, memNum, memList, blankTicks, onRail, leftFires, cashSoFar,
  MAX_FIRES_PER_ROLL, MAX_COPY_DEPTH,
} from './crew/rail.js';
export type { StoredSlotLike } from './crew/rail.js';
export * from './crew/ids.js';
export { getCrewTemplate, allCrewTemplates, isDraftableOnFloor } from './crew/registry.js';
export { RAIL_CREW_TUNING, DEFAULT_RAIL_CREW_TUNING, resetRailCrewTuning } from './crew/tuning.js';
export { worksWith, worksWithSeated, pickSynergyCard, seatHint, HYPE_GAINER_IDS, CASH_GAINER_IDS, COUNTER_IDS } from './crew/synergy.js';
export type { SeatHint } from './crew/synergy.js';
export { COMBOS, COMBO_COUNT, getCombo, detectCombos, pairKey, pairingsFired } from './crew/combos.js';
export type { ComboId, ComboDef, ComboRollInput, ComboRollResult, FiredPairing } from './crew/combos.js';
export type { RailCrewTuning } from './crew/tuning.js';
export { describeChain, CHAIN_BARK_THIN_AT, FLASH_MS } from './crew/chain.js';
export type { ChainStep, ChainLinkKind, ChainEventLike, DescribeChainOptions } from './crew/chain.js';

// Floor progression, narrative config, and transition framework
export type { TransitionType, CelebrationSnapshot, FloorConfig, FloorAtmosphere, FloorId } from './floors.js';
export { FLOORS, getFloorById, getFloorByMarkerIndex } from './floors.js';

// All 52 crew (the classic 30 + the FB-043 rail crew 31–52) + server-side sentinel IDs
export {
  // Original 15 (IDs 1–15) — require unlock
  lefty, physicsProfessor, mechanic,
  mathlete, floorWalker, regular,
  bigSpender, shark, whale,
  nervousIntern, hypeTrainHolly, drunkUncle,
  mimic,     MIMIC_ID,
  oldPro,    OLD_PRO_ID,
  luckyCharm, LUCKY_CHARM_ID,
  // Starter 15 (IDs 16–30) — always available
  lookout, aceMcgee, closeCall,
  momentum, echo, silverLining, oddCouple,
  evenKeel, doorman, grinder,
  handicapper, mirror,
  bookkeeper, pressureCooker, contrarian,
  // FB-043 rail crew (IDs 31–52) — engine only until they're seeded
  wingman, hypeMan, roadie, understudy, bodyguard, middleChild,
  fence, alchemist, arsonist, loanShark, collectLoanSharkDebts,
  collector, apprentice, streaker, cannibal, feedCannibal, isEdible,
  loner, unionRep, unionMembers, anchor, palindrome, isPalindromeRail,
  ringleader, insomniac, martyr, scapegoat,
  getawayDriver, bailBondsman, postBail, fixer, fixRollsGranted,
} from './crew/index.js';
export type { LoanSharkCollection } from './crew/index.js';
// Developer Mode (FB-028) — scenario model + presets
export type { DevScenario, DevRunState, DevScenarioPoint } from './devScenario.js';
export {
  EMPTY_DEV_BETS,
  clampMarkerIndex,
  getBossCounterRange,
  getRealisticDefaults,
  buildDevRunState,
  buildTransitionEntryState,
} from './devScenario.js';
export { DEV_SCENARIOS } from './devScenarios.js';

// Boss barks (FB-032)
export type { BossBarkTrigger, BossDefeatCinematicId, BossVictoryCinematicId } from './config.js';
export type { BossBarkInput, BossBark } from './bossBarks.js';
export { BARK_CHANCE, EVENT_BARK_CHANCE, BIG_OFFERING_SHARE, deriveBossBarkEvents, selectBossBarkTrigger, pickBossBark } from './bossBarks.js';

// FB-040: The Architect's Convergence — rooms rebuilt from the bosses you've beaten.
export {
  CONVERGENCE_ROOM_MARKERS,
  MAX_CONVERGENCE_ROOMS,
  EMPTY_CONVERGENCE_STATE,
  isConvergenceMarker,
  shuffleConvergenceRooms,
  getRoomsInForce,
  getRoomRule,
  getRoomParams,
  getRoomCounter,
  withRoomCounter,
  getRoomEntryCounter,
  enterRoom,
  advanceRuleCounter,
  getConvergenceTide,
} from './convergence.js';
export type { ConvergenceState } from './convergence.js';
