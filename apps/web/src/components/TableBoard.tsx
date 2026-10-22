// =============================================================================
// BATTLECRAPS — TABLE BOARD
// apps/web/src/components/TableBoard.tsx
//
// Top-down casino table layout. Bands stacked vertically (far end → player):
//
//   ┌─────────────────────────────────────┐
//   │  TITLE + GAME STATUS (back wall)    │  ← bankroll / shooters / hype / marker
//   ├─────────────────────────────────────┤
//   │  BETTING GRID (Pass, Odds, Hardways)│  ← table felt
//   ├─────────────────────────────────────┤
//   │  DICE ZONE (roll btn)               │  ← toss arc / landing zone
//   ├─────────────────────────────────────┤
//   │  RAIL — 5× CrewPortrait slots       │  ← crew behind the player
//   └─────────────────────────────────────┘
//
// The cascade animation state is threaded through from the Zustand store.
// Each CrewPortrait receives an `isTriggering` prop that is true only when it
// is the HEAD of the cascadeQueue. When the flash animation ends, the portrait
// calls `dequeueEvent()` to advance to the next crew in the sequence.
// =============================================================================

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { GAUNTLET, MARKER_TARGETS, getMaxBet, isBossMarker, getBossPayoffCents, getCrewTemplate } from '@battlecraps/shared';
import { BossTableWell, hasTableTracker } from './BossTableWell.js';
import { HowToPlayScreen } from './tutorial/HowToPlayScreen.js';
import { FeedbackModal }   from './FeedbackModal.js';
import { DevRunBadge }     from './DevRunBadge.js';
import {
  useGameStore,
  selectActiveSlot,
  selectActiveBark,
  selectHypeDisplay,
  selectDisplayMarkerIndex,
  selectIsCascading,
  type GameState,
} from '../store/useGameStore.js';
import { BettingGrid, ChipSelector } from './BettingGrid.js';
import { BossRoomHeader }  from './BossRoomHeader.js';
import { DefeatCinematicHost } from './defeat/DefeatCinematicHost.js';
import { VictoryCinematicHost } from './victory/VictoryCinematicHost.js';
import { RoomRebuild } from './RoomRebuild.js';
import { CharmFlight } from './CharmFlight.js';
import { CovenantFlash } from './CovenantFlash.js';
import { TideWater } from './TideWater.js';
import { DiceZone }      from './DiceZone.js';
import { CrewPortrait }  from './CrewPortrait.js';
import { ChainSparks }   from './ChainSparks.js';
import { RailMoments }   from './RailMoments.js';
import { ComboStamp }    from './ComboStamp.js';
import { RollLog }       from './RollLog.js';
import { useCrowdAudio }       from '../hooks/useCrowdAudio.js';
import { useFloorMusic }       from '../hooks/useFloorMusic.js';
import { useAnimatedCounter }  from '../hooks/useAnimatedCounter.js';
import { useFloorTheme }       from '../hooks/useFloorTheme.js';
import { ChipRain }            from './ChipRain.js';
import { CompCardFan }         from './CompCardFan.js';
import { HypeFlash }           from './HypeFlash.js';
import { FloorEmblem }         from './FloorEmblem.js';
import { useTutorialContext }  from '../contexts/TutorialContext.js';
import { getFloorIndex }        from '../lib/floorThemes.js';
import { isRuleOn, selectTableMarkerIndex } from '../lib/bossRules.js';

const selectFlash    = (s: GameState) => ({ flashType: s.flashType, _flashKey: s._flashKey });
const selectWallFlash = (s: GameState) => ({ wallFlash: s.wallFlash, _wallFlashKey: s._wallFlashKey });

export const TableBoard: React.FC<{ onNewRun?: () => void; onReturnToTitle?: () => void }> = ({ onNewRun, onReturnToTitle }) => {
  const crewSlots    = useGameStore((s) => s.crewSlots);
  const activeSlot   = useGameStore(selectActiveSlot);
  const activeBark   = useGameStore(selectActiveBark);
  const dequeueEvent = useGameStore((s) => s.dequeueEvent);
  // FB-043: the fire now flashing — its chain pacing and a copy's faces.
  const headEvent    = useGameStore((s) => s.cascadeQueue[0] ?? null);
  const isRolling        = useGameStore((s) => s.isRolling);
  const isAutoCollecting = useGameStore((s) => s.isAutoCollecting);
  const fireCrew         = useGameStore((s) => s.fireCrew);
  const mechanicFreeze   = useGameStore((s) => s.mechanicFreeze);
  const setMechanicFreeze = useGameStore((s) => s.setMechanicFreeze);
  // Charm animation — Mme. Le Prix (DISABLE_CREW boss)
  const charmingSlot      = useGameStore((s) => s.charmingSlot);
  const clearCharmingSlot = useGameStore((s) => s.clearCharmingSlot);
  const charmedCrewSlot   = useGameStore((s) => s.charmedCrewSlot);
  // FB-039: The Emissary's blackout — the crew are out of contact.
  const crewDark          = useGameStore((s) => s.signalDarkRolls > 0 && isRuleOn(s, 'TRANSMISSION_DELAY'));
  // True while cascade portrait animations are running (NOT including charm — charm
  // waits for cascade to finish before starting its own portrait expansion).
  const cascadeRunning    = useGameStore((s) => s.cascadeQueue.length > 0);

  // FB-034 safety net: the charm heartbeat settles via its portrait's
  // animationend — if that portrait isn't on screen, settle it anyway so
  // rolling never stays locked.
  useEffect(() => {
    if (charmingSlot === null || cascadeRunning) return;
    const id = window.setTimeout(clearCharmingSlot, 2500);
    return () => window.clearTimeout(id);
  }, [charmingSlot, cascadeRunning, clearCharmingSlot]);

  const { flashType, _flashKey }           = useGameStore(selectFlash);
  const { wallFlash, _wallFlashKey }       = useGameStore(selectWallFlash);
  const reorderCrew   = useGameStore((s) => s.reorderCrew);
  const slotIds       = useGameStore((s) => s.slotIds);
  const unlockedSlots = useGameStore((s) => s.unlockedSlots);
  const isCascading        = useGameStore(selectIsCascading);
  const displayMarkerIndex = useGameStore(selectDisplayMarkerIndex);
  const isBossRoom         = isBossMarker(displayMarkerIndex);
  const { muted, toggleMute, sfxVolume, setSfxVolume } = useCrowdAudio();
  // Floor 1–9: Math.ceil((markerIndex+1)/3), clamped.  Floor 9 enforces silence.
  // FB-040: in The Architect's fight each room brings its floor's music.
  const tableMarkerIndex = useGameStore(selectTableMarkerIndex);
  const currentFloor = Math.max(1, Math.min(9, Math.ceil((tableMarkerIndex + 1) / 3)));
  const { isMusicMuted, toggleMusic, musicVolume, setMusicVolume } = useFloorMusic(currentFloor);
  const theme = useFloorTheme();

  const snapshotForFeedback = useGameStore((s) => s.snapshotForFeedback);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [abandonConfirm, setAbandonConfirm] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [returnConfirm, setReturnConfirm] = useState(false);

  // Auto-dismiss the abandon confirmation after 5 s to prevent stale prompts.
  useEffect(() => {
    if (!abandonConfirm) return;
    const id = setTimeout(() => setAbandonConfirm(false), 5000);
    return () => clearTimeout(id);
  }, [abandonConfirm]);

  // Table shake — triggered by ChipRain when a TORRENT payout lands
  const [isShaking, setIsShaking] = useState(false);
  const handleTorrent = useCallback(() => {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 420);
  }, []);

  const triggerChipRainComplete = useGameStore((s) => s.triggerChipRainComplete);
  const hypeFlash      = useGameStore((s) => s.hypeFlash);
  const _hypeFlashKey  = useGameStore((s) => s._hypeFlashKey);
  const clearHypeFlash = useGameStore((s) => s.clearHypeFlash);

  useEffect(() => {
    if (!hypeFlash) return;
    const id = setTimeout(() => clearHypeFlash(), 1600);
    return () => clearTimeout(id);
  }, [hypeFlash, clearHypeFlash]);

  // Stable callback passed to every portrait. The portrait that is currently
  // animating will call this; portraits that are not triggering never fire it.
  const handleAnimationEnd = useCallback(() => {
    dequeueEvent();
  }, [dequeueEvent]);

  // DnD sensors — 150 ms activation delay prevents accidental drags from taps.
  // Both sensors are emptied while rolling or cascading so the rail is locked.
  const pointerSensor = useSensor(PointerSensor, { activationConstraint: { delay: 150, tolerance: 5 } });
  const touchSensor   = useSensor(TouchSensor,   { activationConstraint: { delay: 150, tolerance: 5 } });
  const sensors = useSensors(...(isRolling || isAutoCollecting || isCascading ? [] : [pointerSensor, touchSensor]));

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = slotIds.indexOf(active.id as string);
    const newIndex = slotIds.indexOf(over.id   as string);
    // FB-042: Le Prix's charm is held by slot index — a move that would shift
    // the trapped slot (it lies between the two ends) is refused.
    const trapped = useGameStore.getState().charmedCrewSlot;
    if (trapped !== null && trapped >= Math.min(oldIndex, newIndex) && trapped <= Math.max(oldIndex, newIndex)) return;
    void reorderCrew(oldIndex, newIndex);
  }, [slotIds, reorderCrew]);

  return (
    <div
      data-table-root=""
      className={[
        'relative w-full max-w-lg mx-auto',
        'h-[100dvh] flex flex-col overflow-hidden',
        'border-x-4',
        'overflow-x-hidden',
        isShaking ? 'animate-table-shake' : '',
      ].join(' ')}
      style={{
        backgroundColor:   theme.feltPrimary,
        backgroundImage:   theme.feltTexture,
        borderColor:       theme.borderHigh,
        '--flash-win-color':    theme.flashWin,
        '--flash-lose-color':   theme.flashLose,
      } as React.CSSProperties}
    >
      {/* ── Chip Rain particle system ─────────────────────────────────────── */}
      <ChipRain onTorrent={handleTorrent} onComplete={triggerChipRainComplete} />

      {/* ── Hype particle flow — spark from source to hype meter ─────────── */}
      <HypeFlow />

      {/* ── Combined header bar — left controls + right icon tray ──────── */}
      <div className="relative flex justify-between items-center w-full p-2 z-20 bg-black/60 border-b border-white/10">

        {/* Left — Title Screen + New Run */}
        <div className="flex items-center gap-1">

          {/* Back to Title flow */}
          {onReturnToTitle && (
            returnConfirm ? (
              <>
                <span className="font-pixel text-r-7 text-red-400/70 whitespace-nowrap">RETURN TO TITLE SCREEN?</span>
                <button
                  type="button"
                  onClick={() => { setReturnConfirm(false); onReturnToTitle(); }}
                  className="px-2 h-7 flex items-center rounded font-pixel text-r-8 bg-red-900/70 text-red-300 border border-red-700/50 hover:bg-red-800/90 transition-colors"
                  aria-label="Confirm return to title"
                >
                  YES
                </button>
                <button
                  type="button"
                  onClick={() => setReturnConfirm(false)}
                  className="px-2 h-7 flex items-center rounded font-pixel text-r-8 bg-black/80 text-gold border border-white/10 hover:text-gold-bright transition-colors shadow-md"
                  aria-label="Cancel"
                >
                  NO
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setReturnConfirm(true)}
                className="flex items-center gap-1 px-1.5 h-7 rounded bg-black/80 text-gold hover:text-gold-bright transition-colors shadow-md whitespace-nowrap"
                aria-label="Return to title"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="19" y1="12" x2="5" y2="12" />
                  <polyline points="12 19 5 12 12 5" />
                </svg>
                <span className="font-pixel text-r-8 tracking-widest">TITLE SCREEN</span>
              </button>
            )
          )}

          {/* New Run button — abandon current run and start fresh */}
          {onNewRun && (
            abandonConfirm ? (
              <>
                <span className="font-pixel text-r-7 text-red-400/70">END?</span>
                <button
                  type="button"
                  onClick={() => { setAbandonConfirm(false); onNewRun(); }}
                  className="px-2 h-7 flex items-center rounded font-pixel text-r-8 bg-red-900/70 text-red-300 border border-red-700/50 hover:bg-red-800/90 transition-colors"
                  aria-label="Confirm new run"
                >
                  YES
                </button>
                <button
                  type="button"
                  onClick={() => setAbandonConfirm(false)}
                  className="px-2 h-7 flex items-center rounded font-pixel text-r-8 bg-black/80 text-gold border border-white/10 hover:text-gold-bright transition-colors shadow-md"
                  aria-label="Cancel"
                >
                  NO
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setAbandonConfirm(true)}
                disabled={isRolling}
                className="px-1.5 h-7 flex items-center rounded font-pixel text-r-8 bg-black/80 text-gold hover:text-gold-bright disabled:opacity-20 transition-colors tracking-widest shadow-md"
                aria-label="Start a new run"
              >
                NEW RUN
              </button>
            )
          )}

        </div>

        {/* Right — Feedback, Volume, Help */}
        <div className="flex items-center gap-1">

          {/* Feedback */}
          <div className="relative group">
            <button
              type="button"
              onClick={() => { snapshotForFeedback(); setFeedbackOpen(true); }}
              className="w-7 h-7 rounded flex items-center justify-center bg-black/80 text-gold hover:text-gold-bright transition-colors shadow-md"
              aria-label="Send feedback"
            >
              <span className="text-base leading-none">✉</span>
            </button>
            <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 px-1.5 py-0.5 rounded bg-black/90 border border-white/10 font-pixel text-r-7 text-gold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
              SUBMIT FEEDBACK
            </div>
          </div>

          {/* SFX mute toggle + volume slider */}
          <AudioVolumeButton
            label="SFX"
            volume={sfxVolume}
            onVolumeChange={setSfxVolume}
            onToggle={toggleMute}
          >
            <span className="text-base leading-none">{muted ? '🔇' : '🔊'}</span>
          </AudioVolumeButton>

          {/* Music mute toggle + volume slider */}
          <AudioVolumeButton
            label="MUSIC"
            volume={musicVolume}
            onVolumeChange={setMusicVolume}
            onToggle={toggleMusic}
            dimmed={isMusicMuted}
          >
            {/* Eighth-note icon with optional mute slash */}
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <line x1="9.5" y1="1.5" x2="9.5" y2="9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M9.5 1.5 C11.5 0.5 13.5 2.5 11 5.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <ellipse cx="7.5" cy="10.2" rx="2.8" ry="1.9" transform="rotate(-18 7.5 10.2)" fill="currentColor" />
              {isMusicMuted && (
                <line x1="1.5" y1="12.5" x2="12.5" y2="1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              )}
            </svg>
          </AudioVolumeButton>

          {/* How To Play */}
          <div className="relative group">
            <button
              type="button"
              onClick={() => setShowHowToPlay(true)}
              className="w-7 h-7 rounded flex items-center justify-center bg-black/80 text-gold hover:text-gold-bright transition-colors shadow-md"
              aria-label="How To Play"
            >
              <span className="font-pixel text-r-13 leading-none">?</span>
            </button>
            <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 px-1.5 py-0.5 rounded bg-black/90 border border-white/10 font-pixel text-r-7 text-gold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
              HELP
            </div>
          </div>

        </div>

      </div>

      {/* ── Boss Room Header — self-hides when not in a boss marker ──────── */}
      <BossRoomHeader />

      {/* ── GAME STATUS (back wall / far end) ────────────────────────────── */}
      <section
        id="wall-divider"
        aria-label="Game Status"
        className="z-10 flex-none px-4 border-b-2"
        style={{
          borderColor: theme.borderLow,
          // FB-042: boss trackers live on the table now, so the boss room no
          // longer squeezes this section.
          paddingTop:    'clamp(4px,0.7dvh,16px)',
          paddingBottom: 'clamp(3px,0.5dvh,12px)',
          // isolation: isolate prevents GPU compositing cascade from dice
          // animation affecting background-clip:text on the CRAPS heading
          isolation: 'isolate',
        }}
      >
        <GameStatus />
      </section>

      {/* ── GREEN SPACE — dice animation travel zone ─────────────────────── */}
      {/* FB-042: in a boss room the boss's tracker replaces the floor logo, under glass */}
      <div className="relative flex-1 overflow-hidden">
        {isBossRoom && hasTableTracker(displayMarkerIndex) ? <BossTableWell /> : <FloorEmblem />}
      </div>

      {/* ── BETTING GRID ─────────────────────────────────────────────────── */}
      <section
        aria-label="Betting Grid"
        className="flex-none px-4 border-b-2"
        style={{
          borderColor: theme.borderLow,
          paddingTop: 'clamp(6px,0.8dvh,12px)',
          paddingBottom: 'clamp(6px,0.8dvh,12px)',
        }}
      >
        <BettingGrid />
      </section>

      {/* ── DICE ZONE + CHIP RAIL — grouped for tutorial spotlight ─────── */}
      <div data-tutorial-zone="dice-zone">
        <section
          aria-label="Dice Zone"
          className="flex-none border-b-2"
          style={{ borderColor: theme.borderLow }}
        >
          <DiceZone />
        </section>

        {/* ── CHIP RAIL (player's denomination rail) ───────────────────────── */}
        <ChipRail />
      </div>

      {/* ── CREW RAIL ────────────────────────────────────────────────────── */}
      <section
        aria-label="Crew Rail"
        data-tutorial-zone="crew-rail"
        className="flex-none px-4 border-t-4"
        style={{
          backgroundColor: theme.feltRail,
          borderColor:     theme.borderHigh,
          paddingTop:    'clamp(6px,0.8dvh,20px)',
          paddingBottom: 'clamp(3px,0.4dvh,12px)',
        }}
      >
        {/* Rail header */}
        <div className="flex items-center gap-2" style={{ marginBottom: 'clamp(4px,0.5dvh,12px)' }}>
          <div className="h-px flex-1" style={{ backgroundColor: theme.borderLow }} />
          <span className="font-pixel text-r-11 tracking-widest" style={{ color: theme.accentPrimary }}>
            CREW
          </span>
          <div className="h-px flex-1" style={{ backgroundColor: theme.borderLow }} />
        </div>

        {/* Active portrait slots (unlockedSlots count — 3, 4, or 5) */}
        <div className="relative">
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <SortableContext items={slotIds} strategy={horizontalListSortingStrategy}>
            <div className="flex justify-around items-end gap-1" style={crewDark ? { filter: 'grayscale(1) brightness(0.5)', transition: 'filter 400ms' } : { transition: 'filter 400ms' }}>
              {crewSlots.slice(0, unlockedSlots).map((slot, i) => {
                // FB-034 charm heartbeat — the charmed crew (the ❤️ still shows
                // the old slot) tried to fire. Waits for the cascade to finish;
                // clearCharmingSlot() then settles / flies the heart to charmingSlot.
                const isCharmHeld = charmingSlot !== null && !cascadeRunning
                  && (charmedCrewSlot ?? charmingSlot) === i;
                return (
                <div key={slotIds[i] ?? `slot-${i}`} data-slot-index={i}>
                  <CrewPortrait
                    sortableId={slotIds[i] ?? `slot-${i}`}
                    slotIndex={i}
                    crewId={slot?.crewId ?? null}
                    crewName={crewNameFromId(slot?.crewId ?? null)}
                    visualId={crewVisualIdFromId(slot?.crewId ?? null)}
                    cooldownState={slot?.cooldownState ?? 0}
                    isTriggering={activeSlot === i}
                    barkSeq={activeSlot === i ? (activeBark?.seq ?? null) : null}
                    barkCrewId={activeSlot === i ? (activeBark?.barkCrewId ?? null) : null}
                    leftName={i > 0 ? shortCrewName(crewSlots[i - 1]?.crewId) : null}
                    rightName={i + 1 < unlockedSlots ? shortCrewName(crewSlots[i + 1]?.crewId) : null}
                    {...(activeSlot === i && headEvent?.chain !== undefined ? { flashMs: headEvent.chain.flashMs } : {})}
                    {...(activeSlot === i && headEvent?.chain?.kind === 'copy'
                      ? { copiedCrewIds: headEvent.chain.from.map((s) => crewSlots[s]?.crewId).filter((id): id is number => id !== undefined) }
                      : {})}
                    {...(slot?.memory !== undefined ? { memory: slot.memory } : {})}
                    charmHeld={isCharmHeld}
                    onAnimationEnd={isCharmHeld ? clearCharmingSlot : handleAnimationEnd}
                    onFire={!isRolling && !isAutoCollecting && slot !== null ? () => { void fireCrew(i); } : undefined}
                    onSetFreeze={
                      slot?.crewId === 3 && !isRolling && !isAutoCollecting && slot.cooldownState === 0 && !mechanicFreeze
                        ? (v) => { void setMechanicFreeze(v); }
                        : undefined
                    }
                    freezeState={slot?.crewId === 3 ? mechanicFreeze : null}
                  />
                </div>
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
        {/* FB-043: the chain — a spark from the seat that set this fire off */}
        <ChainSparks />
        {/* FB-043: the rail's moments — the Martyr leaving, a graduation, a collection */}
        <RailMoments />
        {/* FB-043 Phase 7: COMBO DISCOVERED / a known combo's name */}
        <ComboStamp />
        {/* FB-039: static over the dark rail */}
        {crewDark && (
          <div className="animate-signal-static pointer-events-none absolute inset-0 flex items-center justify-center rounded" style={{
            backgroundImage: 'repeating-linear-gradient(0deg, rgba(244,63,94,0.10) 0 1px, transparent 1px 3px)',
          }}>
            <span className="font-pixel text-r-9 font-bold tracking-widest" style={{ color: '#f43f5e', textShadow: '0 0 8px #f43f5e' }}>NO SIGNAL</span>
          </div>
        )}
        </div>
      </section>

      {/* ── QA TRANSACTION LOG — tab sits in-flow below crew rail ──────────── */}
      <RollLog />

      {/* ── Back-wall flash (dice hit the far wall at the top) ───────────── */}
      {wallFlash && (
        <div
          key={_wallFlashKey}
          className="absolute top-0 inset-x-0 h-24 pointer-events-none z-40 animate-wall-flash mix-blend-screen"
          style={{ background: `radial-gradient(ellipse at top, ${theme.accentBright}66 0%, transparent 70%)` }}
        />
      )}

      {/* ── Hype flash overlay ───────────────────────────────────────────── */}
      {hypeFlash !== null && <HypeFlash key={_hypeFlashKey} tier={hypeFlash} />}

      {/* ── Screen flash overlay ──────────────────────────────────────────── */}
      {flashType && (
        <div
          key={_flashKey}
          className={[
            'absolute inset-0 pointer-events-none z-50',
            flashType === 'win' ? 'animate-screen-flash-win' : 'animate-screen-flash-lose',
          ].join(' ')}
        />
      )}

      {/* ── How To Play overlay ───────────────────────────────────────────── */}
      {showHowToPlay && (
        <div className="absolute inset-0 z-[70]">
          <HowToPlayScreen onBack={() => setShowHowToPlay(false)} />
        </div>
      )}

      {/* ── Dev run badge (FB-028) ─────────────────────────────────────────── */}
      <DevRunBadge />

      {/* ── Boss defeat cinematic (FB-032) — holds GAME_OVER while it plays ── */}
      <DefeatCinematicHost />

      {/* ── Boss victory cinematic (FB-033) — plays during the celebration hold ── */}
      <VictoryCinematicHost />
      <CharmFlight />
      {/* FB-040: The Architect rebuilds a room */}
      <RoomRebuild />
      <CovenantFlash />
      <TideWater />

      {/* ── Feedback modal ────────────────────────────────────────────────── */}
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
};

// ---------------------------------------------------------------------------
// AudioVolumeButton — HUD audio button with hover-activated vertical slider
//
// Layout (position: relative wrapper):
//   [button 28×28]
//   [slider panel — position: absolute, top: 100%, 80 px tall]
//
// Hover UX:
//   • Entering the wrapper shows the slider immediately.
//   • Leaving starts a 150 ms timer; moving back in cancels it.
//     This prevents flicker when the mouse crosses between button and slider.
//   • The panel is position:absolute so it does not reflow the flex HUD row.
// ---------------------------------------------------------------------------

interface AudioVolumeButtonProps {
  label:          string;
  volume:         number;           // 0–1
  onVolumeChange: (v: number) => void;
  onToggle:       () => void;
  dimmed?:        boolean;          // renders icon at reduced opacity (music muted)
  children:       React.ReactNode; // the button icon
}

const AudioVolumeButton: React.FC<AudioVolumeButtonProps> = ({
  label,
  volume,
  onVolumeChange,
  onToggle,
  dimmed = false,
  children,
}) => {
  const [showSlider, setShowSlider] = useState(false);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMouseEnter = useCallback(() => {
    if (leaveTimerRef.current !== null) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    setShowSlider(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    leaveTimerRef.current = setTimeout(() => {
      setShowSlider(false);
      leaveTimerRef.current = null;
    }, 150);
  }, []);

  // Clean up timer on unmount
  useEffect(() => () => {
    if (leaveTimerRef.current !== null) clearTimeout(leaveTimerRef.current);
  }, []);

  return (
    <div
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* The button itself */}
      <button
        type="button"
        onClick={onToggle}
        className={[
          'w-7 h-7 rounded flex items-center justify-center bg-black/80 transition-colors shadow-md',
          dimmed ? 'text-gold/40' : 'text-gold hover:text-gold-bright',
        ].join(' ')}
        aria-label={label}
      >
        {children}
      </button>

      {/* Vertical volume slider panel — drops below the button on hover, does not
          reflow HUD. The label is its title (no always-visible label: it used to
          sit over the boss header). */}
      {showSlider && (
        <div
          className="absolute top-full left-1/2 -translate-x-1/2 mt-1 flex flex-col items-center z-50"
          style={{
            minWidth:      28,
            paddingTop:    4,
            paddingBottom: 4,
            background:    'rgba(0,0,0,0.85)',
            border:        '1px solid rgba(255,255,255,0.12)',
            borderRadius:  4,
          }}
        >
          <div className="font-pixel text-r-7 text-gold whitespace-nowrap px-1 pb-1 pointer-events-none">
            {label}
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
            aria-label={`${label} volume`}
            style={{
              // Vertical orientation: thumb at top = loud, thumb at bottom = quiet
              writingMode:       'vertical-lr',
              direction:         'rtl',
              height:            80,
              width:             12,
              cursor:            'pointer',
              accentColor:       '#c8a84b', // gold to match HUD
              appearance:        'slider-vertical' as React.CSSProperties['appearance'],
              WebkitAppearance:  'slider-vertical' as React.CSSProperties['WebkitAppearance'],
            }}
          />
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Game Status — bankroll / shooters / hype / marker / point puck
// ---------------------------------------------------------------------------

const GameStatus: React.FC = () => {
  const hypeStr             = useGameStore(selectHypeDisplay);
  const hype                = useGameStore((s) => s.hype);
  const shooters            = useGameStore((s) => s.shooters);
  const bankroll            = useGameStore((s) => s.bankroll);
  const currentMarkerIndex  = useGameStore((s) => s.currentMarkerIndex);
  const displayMarkerIndex  = useGameStore(selectDisplayMarkerIndex);
  const _hypeKey            = useGameStore((s) => s._hypeKey);
  const autoCollect         = useGameStore((s) => s.autoCollect);
  const isAutoCollecting    = useGameStore((s) => s.isAutoCollecting);
  const theme               = useFloorTheme();
  const isNullSpace         = getFloorIndex(useGameStore(selectTableMarkerIndex)) === 8;

  const markerTarget  = MARKER_TARGETS[displayMarkerIndex] ?? MARKER_TARGETS[MARKER_TARGETS.length - 1]!;
  const isCleared     = displayMarkerIndex !== currentMarkerIndex;
  // FB-032: a payoff marker (The Foreman) never clears on bankroll — no ADVANCE.
  const targetMet     = !isCleared && bankroll >= markerTarget && getBossPayoffCents(displayMarkerIndex) === null;

  // Brief scale-pop on the thermometer when the hype particle arrives (~600ms after roll).
  const [impactActive, setImpactActive] = useState(false);
  useEffect(() => {
    if (_hypeKey === 0) return;
    const show  = setTimeout(() => setImpactActive(true),  600);
    const reset = setTimeout(() => setImpactActive(false), 900);
    return () => { clearTimeout(show); clearTimeout(reset); };
  }, [_hypeKey]);

  const { display: bankrollDisplay, direction: bankrollDir } = useAnimatedCounter(bankroll);
  const bankrollStr = `$${Math.round(bankrollDisplay / 100).toLocaleString('en-US')}`;
  const bankrollColor =
    bankrollDir === 'up'   ? 'text-green-400' :
    bankrollDir === 'down' ? 'text-red-400'   :
    'text-gold-bright';
  const phase               = useGameStore((s) => s.phase);
  const point               = useGameStore((s) => s.point);
  const streak              = useGameStore((s) => s.consecutivePointHits);
  const _pointRingKey       = useGameStore((s) => s._pointRingKey);
  const pointRingType       = useGameStore((s) => s.pointRingType);

  // Hype heat tier — drives colour and animation intensity
  const hypeHeat: 'cold' | 'warm' | 'hot' | 'blazing' =
    streak >= 4 ? 'blazing' :
    streak === 3 ? 'hot' :
    streak >= 1 ? 'warm' :
    'cold';

  const hypeColour =
    hypeHeat === 'blazing' ? 'text-red-400' :
    hypeHeat === 'hot'     ? 'text-orange-400' :
    hypeHeat === 'warm'    ? 'text-yellow-300' :
    'text-gold';

  const hypeAnim =
    hypeHeat === 'blazing' ? 'animate-hype-blaze' :
    hypeHeat === 'hot'     ? 'animate-hype-hot' :
    Number(hypeStr) > 1.0  ? 'animate-hype-pulse' :
    '';

  // ── Thermometer bar ─────────────────────────────────────────────────────
  // Bar fills from 1.0× (empty) to 4.0× (full); clamped to [0, 1].
  const fillPct = Math.min(Math.max((hype - 1.0) / 3.0, 0), 1);

  const fillGradient =
    fillPct > 0.66 ? 'linear-gradient(to top, #dc2626, #f97316)' :
    fillPct > 0.33 ? 'linear-gradient(to top, #f97316, #fbbf24)' :
                     'linear-gradient(to top, #16a34a, #fbbf24)';

  // Hype thermometer wrapper needs data-tutorial-zone for spotlight targeting

  const barGlow =
    hypeHeat === 'blazing' ? '0 0 12px 3px rgba(248,113,113,0.7)' :
    hypeHeat === 'hot'     ? '0 0  8px 2px rgba(251,146, 60,0.55)':
    hypeHeat === 'warm'    ? '0 0  5px 2px rgba(245,200, 66,0.35)':
    'none';

  const boilClass =
    hypeHeat === 'blazing' ? 'animate-thermo-blazing' :
    hypeHeat === 'hot'     ? 'animate-thermo-hot'     :
    '';

  return (
    <div className="w-full" style={{ display: 'flex', flexDirection: 'column', gap: 'clamp(2px,0.35dvh,8px)' }}>

      {/* ── 3-column header: comp card (left) | logo (center) | hype + shooters (right) ── */}
      <div className="grid grid-cols-[1fr_2fr_1fr] px-1 gap-1" data-tutorial-zone="bankroll-zone">

        {/* LEFT cell — comp card fan */}
        <div className="flex justify-center items-center">
          <CompCardFan />
        </div>

        {/* CENTER cell — Vegas logo stack + bankroll beneath */}
        <div className="flex flex-col items-center">
          {/* "BATTLE" prefix */}
          <div
            className="font-pixel tracking-[0.35em] leading-none"
            style={{
              fontSize: 'clamp(6px, 1.05dvh, 11.7px)',
              color: '#b8861a',
              textShadow: '0 0 8px rgba(196,125,10,0.4)',
            }}
          >
            BATTLE
          </div>

          {/* "CRAPS" headline */}
          <h1
            className="font-pixel tracking-[0.2em] leading-none"
            style={{
              fontSize: 'clamp(15px, 2.775dvh, 33px)',
              background: 'linear-gradient(180deg, #ffffff 0%, #f5c842 40%, #c47d0a 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              filter:
                'drop-shadow(0 0 6px rgba(245,200,66,0.8)) drop-shadow(0 0 18px rgba(196,125,10,0.6))',
            }}
          >
            CRAPS
          </h1>

          {/* Tagline */}
          <div className="font-pixel text-r-6 text-gold/40 tracking-[0.4em] mt-0.5">
            · CASINO GAUNTLET ·
          </div>

          {/* Bankroll — directly beneath logo */}
          <div className="mt-0.5 text-center">
            <div className="font-pixel text-r-7 mb-0.5" style={{ color: isNullSpace ? 'rgba(0,0,0,0.50)' : 'rgba(255,255,255,0.40)' }}>BANKROLL</div>
            <div data-testid="bankroll" data-bankroll-readout="" className={`font-pixel text-r-13 transition-colors duration-150 ${bankrollColor}`}>
              {bankrollStr}
            </div>
          </div>
        </div>

        {/* RIGHT cell — hype on top, shooters below */}
        <div className="flex flex-col items-center justify-center gap-1">
          {/* Hype */}
          <div className="text-center" data-tutorial-zone="hype-meter">
            <div className="font-pixel text-r-7 mb-0.5" style={{ color: isNullSpace ? 'rgba(0,0,0,0.50)' : 'rgba(255,255,255,0.40)' }}>
              HYPE{streak >= 2 ? ` ${'🔥'.repeat(Math.min(streak, 4))}` : ''}
            </div>
            <div className="flex items-center justify-center gap-1.5">
              {/* Thermometer bar */}
              <div
                className="relative w-[7px] rounded-full overflow-hidden bg-black/50 border border-white/10 flex-none"
                style={{
                  height: 'clamp(26px, 3.2dvh, 46px)',
                  boxShadow: barGlow,
                  transform: impactActive ? 'scale(1.25)' : 'scale(1)',
                  transition: 'transform 0.15s ease-out',
                }}
              >
                <div
                  className={`absolute bottom-0 left-0 right-0 rounded-full transition-all duration-500 ${boilClass}`}
                  style={{ height: `${fillPct * 100}%`, background: fillGradient }}
                />
              </div>
              {/* Numeric readout */}
              <div className={`font-pixel text-r-13 ${hypeColour} ${hypeAnim}`}>
                {hypeStr}
              </div>
            </div>
          </div>

          {/* Shooters */}
          <div data-testid="shooters" className="text-center">
            <div className="font-pixel text-r-7 mb-0.5" style={{ color: isNullSpace ? 'rgba(0,0,0,0.50)' : 'rgba(255,255,255,0.40)' }}>SHOOTERS</div>
            <div className="flex gap-1 justify-center">
              {(() => {
                const shooterCapacity = Math.max(5, shooters);
                return Array.from({ length: shooterCapacity }, (_, i) => (
                  <div
                    key={i}
                    data-shooter-pip={i}
                    className={[
                      'w-2 h-2 rounded-full border',
                      i < shooters ? 'bg-gold border-gold/80' : 'bg-transparent',
                    ].join(' ')}
                    style={i >= shooters ? { borderColor: isNullSpace ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.20)' } : undefined}
                  />
                ));
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* Divider — visual separator between header and marker progress */}
      <div
        className="h-px"
        style={{ background: `linear-gradient(to right, transparent, ${theme.accentPrimary}66, transparent)` }}
      />

      {/* Marker progress + point puck — relative so ADVANCE button can overlay the puck row */}
      <div className="relative w-full">
        <MarkerProgress bankroll={bankroll} markerIndex={displayMarkerIndex} liveMarkerIndex={currentMarkerIndex} targetMet={targetMet} />

        {/* Point puck + phase label */}
        <div className="flex items-center gap-2 justify-center" style={{ marginTop: 'clamp(2px,0.35dvh,12px)' }} data-tutorial-zone="game-status">
          <div className="relative">
            {/* Ring animation overlay — re-mounts on _pointRingKey to re-fire */}
            <div
              key={_pointRingKey}
              className={[
                'absolute inset-0 rounded-full pointer-events-none',
                pointRingType === 'set' ? 'animate-point-ring-set' :
                pointRingType === 'hit' ? 'animate-point-ring-hit' :
                '',
              ].join(' ')}
            />
            <div
              className={[
                'rounded-full border-2 flex items-center justify-center',
                'font-pixel text-r-8 leading-none transition-colors duration-300',
                phase === 'POINT_ACTIVE' && point !== null
                  ? isNullSpace
                    ? 'bg-gray-900 border-gray-700 text-white shadow-[0_0_10px_2px_rgba(0,0,0,0.5)]'
                    : 'bg-white border-white text-black shadow-[0_0_10px_2px_rgba(255,255,255,0.6)]'
                  : 'bg-black border-white/20 text-white/20',
              ].join(' ')}
              style={{ width: 'clamp(32px,4dvh,48px)', height: 'clamp(32px,4dvh,48px)' }}
            >
              {phase === 'POINT_ACTIVE' && point !== null ? point : 'OFF'}
            </div>
          </div>
          <span className="font-pixel text-r-8" style={{ color: isNullSpace ? 'rgba(0,0,0,0.40)' : 'rgba(255,255,255,0.30)' }}>
            {phase === 'POINT_ACTIVE' ? 'POINT ACTIVE' : 'COME OUT'}
          </span>
        </div>

        {/* ADVANCE button — slides over the point puck row when target is met */}
        {targetMet && (
          <button
            type="button"
            onClick={() => { void autoCollect(); }}
            disabled={isAutoCollecting}
            className="
              absolute bottom-0 inset-x-2
              h-10
              rounded font-pixel text-r-8 tracking-widest
              bg-green-500 hover:bg-green-400
              text-white
              shadow-[0_0_16px_5px_rgba(34,197,94,0.55)]
              disabled:opacity-40 disabled:cursor-not-allowed
              transition-colors
            "
          >
            ✓ TARGET MET — ADVANCE
          </button>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Marker progress bar
// ---------------------------------------------------------------------------

const MarkerProgress: React.FC<{ bankroll: number; markerIndex: number; liveMarkerIndex: number; targetMet: boolean }> = ({
  bankroll,
  markerIndex,
  liveMarkerIndex,
  targetMet,
}) => {
  const target      = MARKER_TARGETS[markerIndex] ?? MARKER_TARGETS[MARKER_TARGETS.length - 1]!;
  const isBoss      = isBossMarker(markerIndex);
  const isCleared   = markerIndex !== liveMarkerIndex;
  const progress    = isCleared ? 1 : Math.min(bankroll / target, 1);
  const label       = isBoss ? '★ BOSS' : `MARKER ${markerIndex + 1}`;
  const pct         = Math.round(progress * 100);
  const theme       = useFloorTheme();
  const isNullSpace = getFloorIndex(useGameStore(selectTableMarkerIndex)) === 8;
  const cutCents    = useGameStore((s) => s.bossProgressCents);

  // FB-032: a payoff marker (The Foreman) is cleared by his Cut, not bankroll,
  // so the bar tracks the Cut. The register itself is on the table (FB-042,
  // BossTableWell) — this line is plain text, no sounds.
  const payoff = getBossPayoffCents(markerIndex);
  if (payoff !== null) {
    const cutPct = isCleared ? 100 : Math.round(Math.min(1, cutCents / payoff) * 100);
    return (
      <div className="w-full px-2 space-y-1" data-tutorial-zone="marker-progress">
        <div className="flex justify-between items-baseline">
          <span className="font-pixel text-r-7" style={{ color: '#f87171' }}>★ BOSS</span>
          <span className="font-pixel text-r-7" style={{ color: 'rgba(124,252,154,0.75)' }}>
            THE CUT ${Math.floor(cutCents / 100)} / ${Math.floor(payoff / 100)}
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: theme.feltRail, border: '1px solid rgba(255,255,255,0.10)' }}>
          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${cutPct}%`, background: 'linear-gradient(90deg, #166534, #7CFC9A)' }} />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full px-2 space-y-1" data-tutorial-zone="marker-progress">
      <div className="flex justify-between items-baseline">
        <span
          className={`font-pixel transition-all duration-300 ${targetMet ? 'text-r-10' : 'text-r-7'}`}
          style={{ color: isBoss ? '#f87171' : theme.accentPrimary }}
        >
          {label}
        </span>
        <span
          className={`font-pixel transition-all duration-300 ${targetMet ? 'text-r-9' : 'text-r-7'}`}
          style={{ color: isNullSpace ? 'rgba(0,0,0,0.40)' : 'rgba(255,255,255,0.30)' }}
        >
          ${Math.round(bankroll / 100).toLocaleString('en-US')} / ${Math.round(target / 100).toLocaleString('en-US')}
        </span>
      </div>

      <div
        className={`w-full rounded-full overflow-hidden transition-all duration-300 ${targetMet ? 'h-2.5' : 'h-1.5'}`}
        style={{ backgroundColor: theme.feltRail, border: `1px solid ${isNullSpace ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.10)'}` }}
      >
        <div
          className={[
            'h-full rounded-full transition-all duration-500',
            isCleared ? 'animate-marker-smash' : '',
          ].join(' ')}
          style={{
            width: `${pct}%`,
            background: isCleared
              ? 'linear-gradient(90deg, #ffffff, #fef9c3)'
              : isBoss
              ? 'linear-gradient(90deg, #7f1d1d, #ef4444)'
              : `linear-gradient(90deg, ${theme.accentDim}, ${theme.accentBright})`,
          }}
        />
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Chip Rail — denomination selector + table max, lives above the crew
// ---------------------------------------------------------------------------

const ChipRail: React.FC = () => {
  const activeChip         = useGameStore((s) => s.activeChip);
  const isRolling          = useGameStore((s) => s.isRolling);
  const isAutoCollecting   = useGameStore((s) => s.isAutoCollecting);
  const currentMarkerIndex = useGameStore((s) => s.currentMarkerIndex);
  const bossPointHits      = useGameStore((s) => s.bossPointHits);
  const maxBet             = getMaxBet(currentMarkerIndex, bossPointHits);
  const theme              = useFloorTheme();
  const isNullSpace        = getFloorIndex(useGameStore(selectTableMarkerIndex)) === 8;
  const tutorialCtx        = useTutorialContext();

  return (
    <section
      aria-label="Chip Rail"
      className="flex-none px-4 border-t-2 bg-black/20"
      style={{
        borderColor:   theme.borderLow,
        paddingTop:    'clamp(6px,0.8dvh,12px)',
        paddingBottom: 'clamp(4px,0.6dvh,8px)',
      }}
    >
      <div className="text-center font-pixel text-r-8" style={{ color: isNullSpace ? 'rgba(0,0,0,0.40)' : 'rgba(255,255,255,0.30)', marginBottom: 'clamp(2px,0.3dvh,8px)' }}>
        TABLE MAX: ${maxBet / 100}
      </div>
      <ChipSelector activeChip={activeChip} disabled={isRolling || isAutoCollecting || tutorialCtx?.activeBeatMode === 'manual-roll'} />
    </section>
  );
};

// ---------------------------------------------------------------------------
// Hype particle flow — a glowing spark flies from the source to the meter
// ---------------------------------------------------------------------------

interface HypeParticleData {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

/**
 * Single particle element.  Uses a requestAnimationFrame tick so the CSS
 * transition fires on the second paint (start → end), giving a smooth fly-in.
 * Coordinate math: getBoundingClientRect() returns viewport-relative values.
 * The element is `position:fixed` at (0,0); `transform:translate(X,Y)` places
 * its top-left corner.  We subtract half the element size to centre it on the
 * source/target midpoints.
 */
const HypeParticleEl: React.FC<HypeParticleData> = ({ startX, startY, endX, endY }) => {
  const SIZE = 8;
  const [arrived, setArrived] = useState(false);

  useEffect(() => {
    const rafId = requestAnimationFrame(() => setArrived(true));
    return () => cancelAnimationFrame(rafId);
  }, []);

  const x = (arrived ? endX : startX) - SIZE / 2;
  const y = (arrived ? endY : startY) - SIZE / 2;

  return (
    <div
      style={{
        position:     'fixed',
        left:         0,
        top:          0,
        width:        SIZE,
        height:       SIZE,
        borderRadius: '50%',
        background:   'radial-gradient(circle, #fef9c3 0%, #f97316 55%, transparent 100%)',
        boxShadow:    '0 0 10px 4px rgba(249,115,22,0.75), 0 0 20px 8px rgba(250,204,21,0.3)',
        transform:    `translate(${x}px, ${y}px)`,
        transition:   'transform 600ms ease-in-out',
        pointerEvents:'none',
        zIndex:       9999,
      }}
    />
  );
};

/**
 * Renders a single hype-particle each time _hypeKey increments.
 * Queries the DOM for the source element (dice-zone or crew slot) and the
 * hype meter using data attributes, then portals a particle to document.body
 * so it can fly across the full viewport without clipping.
 */
const HypeFlow: React.FC = () => {
  const lastHypeSource = useGameStore((s) => s.lastHypeSource);
  const _hypeKey       = useGameStore((s) => s._hypeKey);
  const isNullSpace    = getFloorIndex(useGameStore(selectTableMarkerIndex)) === 8;
  const [particle, setParticle] = useState<HypeParticleData | null>(null);

  useEffect(() => {
    if (_hypeKey === 0 || lastHypeSource === null) return;

    let sourceEl: Element | null = null;
    if (lastHypeSource === 'dice') {
      sourceEl = document.querySelector('[data-tutorial-zone="dice-zone"]');
    } else {
      sourceEl = document.querySelector(`[data-slot-index="${lastHypeSource}"]`);
    }
    const targetEl = document.querySelector('[data-tutorial-zone="hype-meter"]');
    if (!sourceEl || !targetEl) return;

    const sr = sourceEl.getBoundingClientRect();
    const tr = targetEl.getBoundingClientRect();

    setParticle({
      id:     _hypeKey,
      startX: sr.left + sr.width  / 2,
      startY: sr.top  + sr.height / 2,
      endX:   tr.left + tr.width  / 2,
      endY:   tr.top  + tr.height / 2,
    });

    const timer = setTimeout(() => setParticle(null), 850);
    return () => clearTimeout(timer);
  }, [_hypeKey, lastHypeSource]);

  if (!particle) return null;

  return createPortal(
    <div style={isNullSpace ? { filter: 'grayscale(1)' } : undefined}>
      <HypeParticleEl key={particle.id} {...particle} />
    </div>,
    document.body,
  );
};

// ---------------------------------------------------------------------------
// Crew name lookup (mirrors the crew IDs in the shared package)
// A proper implementation would read this from the run's crew definitions.
// ---------------------------------------------------------------------------

const CREW_NAMES: Record<number, string> = {
  // ── IDs 1–15: Unlock-gated ─────────────────────────────────────────────
  1:  '"Lefty" McGuffin',
  2:  'Physics Prof',
  3:  'The Mechanic',
  4:  'The Mathlete',
  5:  'Floor Walker',
  6:  'The Regular',
  7:  'Big Spender',
  8:  'The Shark',
  9:  'The Whale',
  10: 'Nervous Intern',
  11: 'Holly (Hype)',
  12: 'Drunk Uncle',
  13: 'The Mimic',
  14: 'Old Pro',
  15: 'Lucky Charm',
  // ── IDs 16–30: Starter roster ──────────────────────────────────────────
  16: 'The Lookout',
  17: '"Ace" McGee',
  18: 'The Close Call',
  19: 'The Momentum',
  20: 'The Echo',
  21: 'The Silver Lining',
  22: 'The Odd Couple',
  23: 'The Even Keel',
  24: 'The Doorman',
  25: 'The Grinder',
  26: 'The Handicapper',
  27: 'The Mirror',
  28: 'The Bookkeeper',
  29: 'The Pressure Cooker',
  30: 'The Contrarian',
};

const CREW_VISUAL_IDS: Record<number, string> = {
  // ── IDs 1–15: Unlock-gated ─────────────────────────────────────────────
  1:  'lefty',
  2:  'physics_prof',
  3:  'mechanic',
  4:  'mathlete',
  5:  'floor_walker',
  6:  'regular',
  7:  'big_spender',
  8:  'shark',
  9:  'whale',
  10: 'nervous_intern',
  11: 'hype_train_holly',
  12: 'drunk_uncle',
  13: 'mimic',
  14: 'old_pro',
  15: 'lucky_charm',
  // ── IDs 16–30: Starter roster ──────────────────────────────────────────
  16: 'lookout',
  17: 'ace_mcgee',
  18: 'close_call',
  19: 'momentum',
  20: 'echo',
  21: 'silver_lining',
  22: 'odd_couple',
  23: 'even_keel',
  24: 'doorman',
  25: 'grinder',
  26: 'handicapper',
  27: 'mirror',
  28: 'bookkeeper',
  29: 'pressure_cooker',
  30: 'contrarian',
};

function crewNameFromId(crewId: number | null): string | null {
  if (crewId === null) return null;
  // FB-043: the rail crew (31–52) come from the shared templates.
  return CREW_NAMES[crewId] ?? getCrewTemplate(crewId)?.name ?? `Crew #${crewId}`;
}

/** FB-043 Phase 8: the name a bark uses for a neighbour ("Lookout", "Ace McGee"). */
function shortCrewName(crewId: number | null | undefined): string | null {
  if (crewId == null) return null;
  const name = crewNameFromId(crewId);
  return name === null ? null : name.replace(/^The /, '').replace(/^"([^"]+)" /, '');
}

function crewVisualIdFromId(crewId: number | null): string | null {
  if (crewId === null) return null;
  return CREW_VISUAL_IDS[crewId] ?? getCrewTemplate(crewId)?.visualId ?? null;
}
