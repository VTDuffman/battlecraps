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
export type { CascadeEvent, CascadeResult } from './cascade.js';
export { resolveCascade } from './cascade.js';

// The rail (FB-043) — the trigger / apply split + what a crew member sees of the rail
export { runCrew, SOLO_RAIL, buildRailView } from './crew/rail.js';

// Floor progression, narrative config, and transition framework
export type { TransitionType, CelebrationSnapshot, FloorConfig, FloorAtmosphere, FloorId } from './floors.js';
export { FLOORS, getFloorById, getFloorByMarkerIndex } from './floors.js';

// All 30 crew + server-side sentinel IDs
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
} from './crew/index.js';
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
