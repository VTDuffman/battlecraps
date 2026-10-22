// =============================================================================
// BATTLECRAPS — THE SEVEN-PROOF PUB
// apps/web/src/components/PubScreen.tsx
//
// Shown whenever run.status === 'TRANSITION' (after a gauntlet marker is hit).
// The player can hire one of three randomly-offered crew members, placing them
// in any of the five rail slots (overwriting the occupant if needed), or skip
// and go straight back to the table with fresh shooters.
//
// FB-041: a post-tutorial run opens here at marker 0 ("First Round's on the
// House") — 3 random Starters, the pick is free (hireCostCents 0).
//
// Data flow:
//   1. On mount, fetch GET /api/v1/crew-roster; pick 3 available crew as draft.
//   2. Player clicks a crew card   → selectedCrew is set; slot rail appears.
//   3. Player clicks a slot        → selectedSlot is set; HIRE button activates.
//   4. Player clicks HIRE          → calls store.recruitCrew(crewId, slotIndex).
//   5. Store sets status → IDLE_TABLE → App unmounts PubScreen, mounts TableBoard.
//   6. SKIP button calls           → store.recruitCrew(null) — no purchase.
// =============================================================================

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  isBossMarker,
  isOpeningPub,
  GAUNTLET,
  getSlotsAfterBossComp,
  getMinBet,
  MAX_ROUNDS_PER_PUB,
  CANNIBAL_ID,
  isEdible,
} from '@battlecraps/shared';
import { useGameStore, selectBankrollDisplay } from '../store/useGameStore.js';
import type { CrewRosterEntry, PubDraftEntry } from '../store/useGameStore.js';
import { getFloorTheme } from '../lib/floorThemes.js';
import { CREW_EMOJI } from './CrewPortrait.js';
import { playRoundPour } from '../hooks/useCrowdAudio.js';

// ---------------------------------------------------------------------------
// Category badge styles
// ---------------------------------------------------------------------------

const CATEGORY_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  DICE:     { bg: 'bg-blue-900/60',   text: 'text-blue-300',   label: 'DICE' },
  TABLE:    { bg: 'bg-green-900/60',  text: 'text-green-300',  label: 'TABLE' },
  PAYOUT:   { bg: 'bg-yellow-900/60', text: 'text-yellow-300', label: 'PAYOUT' },
  HYPE:     { bg: 'bg-purple-900/60', text: 'text-purple-300', label: 'HYPE' },
  WILDCARD: { bg: 'bg-red-900/60',    text: 'text-red-300',    label: 'WILD' },
};

const CATEGORY_PORTRAIT_BG: Record<string, string> = {
  DICE:     'bg-blue-800/40   border-blue-600/50',
  TABLE:    'bg-green-800/40  border-green-600/50',
  PAYOUT:   'bg-yellow-800/40 border-yellow-600/50',
  HYPE:     'bg-purple-800/40 border-purple-600/50',
  WILDCARD: 'bg-red-800/40    border-red-600/50',
};

// ---------------------------------------------------------------------------
// Rarity badge styles
// ---------------------------------------------------------------------------

const RARITY_STYLES: Record<string, { bg: string; text: string }> = {
  Starter:   { bg: 'bg-stone-700/60',  text: 'text-stone-300' },
  Common:    { bg: 'bg-stone-600/60',  text: 'text-stone-200' },
  Uncommon:  { bg: 'bg-green-900/60',  text: 'text-green-300' },
  Rare:      { bg: 'bg-blue-900/60',   text: 'text-blue-300' },
  Epic:      { bg: 'bg-purple-900/60', text: 'text-purple-300' },
  Legendary: { bg: 'bg-amber-900/60',  text: 'text-amber-300' },
};

// ---------------------------------------------------------------------------
// Current crew name lookup (fallback for IDs 1–15 seated before roster loads)
// ---------------------------------------------------------------------------

const CREW_NAMES_FALLBACK: Record<number, string> = {
  1:  '"Lefty" McGuffin',  2: 'Physics Prof',
  3:  'The Mechanic',      4: 'The Mathlete',
  5:  'Floor Walker',      6: 'The Regular',
  7:  'Big Spender',       8: 'The Shark',
  9:  'The Whale',         10: 'Nervous Intern',
  11: 'Holly (Hype)',      12: 'Drunk Uncle',
  13: 'The Mimic',         14: 'Old Pro',
  15: 'Lucky Charm',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatCents(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString('en-US')}`;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

interface CrewCardProps {
  crew:       PubDraftEntry;
  isSelected: boolean;
  canAfford:  boolean;
  onClick:    () => void;
  /** FB-043 Phase 7: partners the player has seen fire with this card (names + seat). */
  known:      { name: string; seat: PubDraftEntry['knownWith'][number]['seat'] }[];
}

/** FB-043 Phase 7: where to seat the card, in pub words. */
const SEAT_WORDS: Record<NonNullable<PubDraftEntry['knownWith'][number]['seat']>, { long: string; short: string }> = {
  'right-of': { long: 'SEAT TO THEIR RIGHT', short: 'RIGHT' },
  'left-of':  { long: 'SEAT TO THEIR LEFT',  short: 'LEFT' },
  beside:     { long: 'SEAT NEXT TO THEM',   short: 'NEXT TO' },
  after:      { long: 'SEAT AFTER THEM',     short: 'AFTER' },
  before:     { long: 'SEAT BEFORE THEM',    short: 'BEFORE' },
};

const CrewCard: React.FC<CrewCardProps> = ({ crew, isSelected, canAfford, onClick, known }) => {
  const cat     = CATEGORY_STYLES[crew.abilityCategory] ?? CATEGORY_STYLES['WILDCARD']!;
  const portrait = CATEGORY_PORTRAIT_BG[crew.abilityCategory] ?? 'bg-stone-700/40 border-stone-600/50';
  const rarity  = RARITY_STYLES[crew.rarity] ?? RARITY_STYLES['Common']!;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!canAfford}
      className={[
        'relative flex flex-col gap-1 p-2 rounded-lg text-left',
        'border transition-all duration-150',
        'active:scale-95',
        isSelected
          ? 'bg-amber-800/50 border-amber-400/80 shadow-lg shadow-amber-500/20'
          : canAfford
            ? crew.isSynergy
              ? 'bg-stone-900/70 border-yellow-400/70 shadow-md shadow-yellow-500/20 hover:bg-amber-900/30'
              : 'bg-stone-900/70 border-amber-700/30 hover:border-amber-500/60 hover:bg-amber-900/30'
            : 'bg-stone-900/30 border-stone-700/30 opacity-50 cursor-not-allowed',
      ].join(' ')}
    >
      {/* FB-043: the synergy card — works with someone on your rail */}
      {crew.isSynergy && (
        <div className="absolute -top-2 right-1 px-1 rounded-sm bg-yellow-500 text-stone-900 font-pixel text-r-8 leading-tight shadow">
          ★ SYNERGY
        </div>
      )}
      {/* Selected indicator */}
      {isSelected && (
        <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-2 h-2 bg-amber-400 rotate-45" />
      )}

      {/* Portrait — emoji centered in a category-themed frame. */}
      <div
        className={[
          'w-full rounded border-2 overflow-hidden',
          'flex items-center justify-center',
          portrait,
        ].join(' ')}
        style={{ height: 'clamp(32px,4.5dvh,70px)' }}
      >
        <span className="leading-none select-none" style={{ fontSize: 'clamp(22px, 3.2dvh, 48px)' }}>
          {CREW_EMOJI[crew.id] ?? '?'}
        </span>
      </div>

      {/* Badges row: category + rarity */}
      <div className="flex gap-1 flex-wrap">
        <div className={['self-start px-1.5 py-0.5 rounded text-r-8 font-pixel', cat.bg, cat.text].join(' ')}>
          {cat.label}
        </div>
        <div className={['self-start px-1.5 py-0.5 rounded text-r-8 font-pixel', rarity.bg, rarity.text].join(' ')}>
          {crew.rarity.toUpperCase()}
        </div>
      </div>

      {/* Name */}
      <div className="font-pixel text-r-10 text-amber-100 leading-relaxed">
        {crew.name}
      </div>

      {/* Description */}
      <div className="font-mono text-r-10 text-amber-300/60 leading-tight flex-1">
        {crew.briefDescription ?? '???'}
      </div>
      {/* FB-043 Phase 7: WORKS WITH — named only for pairings the player has seen
          fire on their own rail (the ★ SYNERGY frame alone is the tease). */}
      {known.length > 0 && (
        <div className={['font-pixel text-r-8 leading-snug', crew.isSynergy ? 'text-yellow-300' : 'text-amber-300/70'].join(' ')}>
          WORKS WITH:{' '}
          {known.length === 1 && known[0]
            ? <>{known[0].name}{known[0].seat !== null ? <> · {SEAT_WORDS[known[0].seat].long}</> : null}</>
            : known.map((k) => (k.seat !== null ? `${k.name} (${SEAT_WORDS[k.seat].short})` : k.name)).join(' · ')}
        </div>
      )}

      {/* Cost */}
      <div
        className={[
          'font-pixel text-r-11 mt-1',
          canAfford ? 'text-amber-400' : 'text-red-400',
        ].join(' ')}
      >
        {crew.hireCostCents === 0 ? 'FREE' : formatCents(crew.hireCostCents)}
      </div>
    </button>
  );
};

// ---------------------------------------------------------------------------
// Slot button in the slot-picker rail
// ---------------------------------------------------------------------------

interface SlotButtonProps {
  index:      number;
  occupantId: number | null;
  occupantName: string | null;
  isSelected: boolean;
  onClick:    () => void;
}

const SlotButton: React.FC<SlotButtonProps> = ({ index, occupantId, isSelected, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={[
      'flex flex-col items-center justify-center gap-1 px-2 rounded border transition-all duration-100',
      'active:scale-95 min-w-0',
      isSelected
        ? 'bg-amber-600/40 border-amber-400 shadow shadow-amber-400/40'
        : occupantId
          ? 'bg-stone-800/60 border-amber-700/40 hover:border-amber-500/60'
          : 'bg-stone-900/40 border-stone-700/30 hover:border-amber-600/40',
    ].join(' ')}
    style={{ height: 'clamp(38px,5dvh,56px)' }}
  >
    {occupantId ? (
      <span className="text-r-28 leading-none">{CREW_EMOJI[occupantId] ?? '?'}</span>
    ) : (
      <>
        <div
          className={[
            'w-5 h-5 rounded flex items-center justify-center font-pixel text-r-11',
            isSelected ? 'bg-amber-500 text-stone-900' : 'bg-stone-700 text-amber-300/60',
          ].join(' ')}
        >
          {index}
        </div>
        <div className="font-pixel text-r-10 text-center leading-tight text-stone-600">
          EMPTY
        </div>
      </>
    )}
  </button>
);

// ---------------------------------------------------------------------------
// PubFireSlot — compact crew slot with hold-to-fire for the pub screen
// ---------------------------------------------------------------------------

interface PubFireSlotProps {
  crewId:      number | null;
  crewName:    string | null;
  description: string | null;
  onFire:      (() => void) | undefined;
}

const PubFireSlot: React.FC<PubFireSlotProps> = ({ crewId, crewName, description, onFire }) => {
  const [holding, setHolding] = useState(false);
  const holdTimer             = useRef<ReturnType<typeof setTimeout> | null>(null);

  function startHold() {
    if (!onFire) return;
    setHolding(true);
    holdTimer.current = setTimeout(() => {
      setHolding(false);
      onFire();
    }, 1000);
  }

  function cancelHold() {
    if (holdTimer.current) { clearTimeout(holdTimer.current); holdTimer.current = null; }
    setHolding(false);
  }

  if (!crewId) {
    // Empty slot — dim placeholder, no fire button
    return (
      <div className="flex flex-col items-center justify-center gap-1 px-2 rounded border border-stone-700/20 bg-stone-900/20 min-w-0" style={{ height: 'clamp(40px,5.5dvh,64px)' }}>
        <div className="w-5 h-5 rounded border border-dashed border-stone-700/40" />
        <div className="font-pixel text-r-10 text-stone-700">EMPTY</div>
      </div>
    );
  }

  return (
    <div
      className="group relative flex flex-col items-center justify-center px-2 rounded border border-amber-800/40 bg-stone-900/40 outline-none min-w-0"
      style={{ height: 'clamp(40px,5.5dvh,64px)' }}
      tabIndex={onFire ? 0 : -1}
    >
      {/* Emoji portrait */}
      <div className="text-r-33 leading-none">{CREW_EMOJI[crewId]}</div>

      {/* Tooltip — floats above slot on hover */}
      {description && (
        <div className="
          absolute bottom-full left-1/2 -translate-x-1/2 mb-2
          w-44 px-2 py-1.5 rounded
          font-mono text-r-11 text-white/90 leading-snug
          bg-black/90 border border-white/20
          pointer-events-none z-50
          opacity-0 group-hover:opacity-100
          transition-opacity duration-150
          whitespace-normal text-left
        ">
          <div className="font-pixel text-[6.25px] mb-1 tracking-widest text-amber-300/80">
            {crewName?.toUpperCase()}
          </div>
          {description}
        </div>
      )}

      {/* Fire button — revealed on hover/focus */}
      {onFire && (
        <button
          type="button"
          aria-label={`Fire ${crewName ?? 'crew member'}`}
          onPointerDown={startHold}
          onPointerUp={cancelHold}
          onPointerLeave={cancelHold}
          className={[
            'absolute bottom-1 left-1/2 -translate-x-1/2',
            'w-5 h-5 rounded-sm flex items-center justify-center',
            'font-pixel text-r-11 leading-none',
            'bg-red-900/70 text-red-300 border border-red-700/60',
            'transition-opacity duration-150',
            'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
            holding ? 'opacity-100 bg-red-700/90' : '',
          ].join(' ')}
        >
          ✕
        </button>
      )}

      {/* Hold-to-fire countdown bar */}
      {holding && (
        <div
          key="holding"
          className="absolute bottom-0 left-0 h-[3px] bg-red-500 rounded-b animate-fire-countdown"
        />
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Main PubScreen
// ---------------------------------------------------------------------------

export const PubScreen: React.FC = () => {
  const bankrollDisplay    = useGameStore(selectBankrollDisplay);
  const bankroll           = useGameStore((s) => s.bankroll);
  const crewSlots          = useGameStore((s) => s.crewSlots);
  // FB-025: the pub right after Board Seat / Cargo Hold offers the new slot
  // (the server persists it when you leave).
  const unlockedSlots      = useGameStore((s) => getSlotsAfterBossComp(s.currentMarkerIndex - 1, s.unlockedSlots));
  const recruitCrew        = useGameStore((s) => s.recruitCrew);
  const fireCrew           = useGameStore((s) => s.fireCrew);
  // FB-043: the Cannibal's meal (once a visit)
  const feedCannibal       = useGameStore((s) => s.feedCannibal);
  const cannibalFed        = useGameStore((s) => s.pubRounds?.cannibalFed ?? false);
  const currentMarkerIndex = useGameStore((s) => s.currentMarkerIndex);
  // FB-041: the opening pub — a free Starter pick before the first roll.
  const isOpening          = isOpeningPub(currentMarkerIndex);
  // The pub belongs to the floor just cleared, not the floor about to start.
  // Theme from prevMarker so cross-floor pubs stay in the completed floor's aesthetic.
  const prevMarkerForTheme = Math.max(0, currentMarkerIndex - 1);
  const theme              = getFloorTheme(prevMarkerForTheme);

  // ── Roster from store ─────────────────────────────────────────────────────
  // clearTransition() triggers fetchCrewRoster() before setting status=TRANSITION,
  // so the roster is typically ready (or nearly ready) when PubScreen mounts.

  const crewRoster         = useGameStore((s) => s.crewRoster);
  const fetchCrewRoster    = useGameStore((s) => s.fetchCrewRoster);

  // If the store fetch hasn't completed yet (race condition), kick it off here.
  useEffect(() => {
    if (crewRoster === null) void fetchCrewRoster();
  }, [crewRoster, fetchCrewRoster]);

  // Determine if this pub visit follows a boss victory with an EXTRA_SHOOTER comp.
  // currentMarkerIndex was already incremented by rolls.ts on transition, so the
  // marker just cleared is at index - 1.
  const prevMarkerIndex  = currentMarkerIndex - 1;
  const isComped         = prevMarkerIndex >= 0
    && isBossMarker(prevMarkerIndex)
    && GAUNTLET[prevMarkerIndex]?.boss?.compReward === 'EXTRA_SHOOTER';
  const upcomingShooters = isComped ? 6 : 5;

  // ── Server-generated draft ────────────────────────────────────────────────
  // Fetched once from GET /runs/:id/pub-draft. The server injects any crew
  // unlocked this turn via guaranteedPubDraftIds so they always appear here.

  const pubDraft      = useGameStore((s) => s.pubDraft);
  const fetchPubDraft = useGameStore((s) => s.fetchPubDraft);
  // FB-043 Buy Another Round
  const pubRounds     = useGameStore((s) => s.pubRounds);
  const pubRoundSeq   = useGameStore((s) => s.pubRoundSeq);
  const buyRound      = useGameStore((s) => s.buyRound);
  const reduceMotion  = useReducedMotion();
  const [pouring, setPouring] = useState(false);
  const [draftLoading, setDraftLoading] = useState(true);

  // Guard against React StrictMode's double-effect invocation: both calls would
  // see pubDraft.length === 0 before either resolves, causing two concurrent
  // server requests. The second would land after guaranteedPubDraftIds is cleared
  // by the first, overwriting the guaranteed draft with a plain 3-item draft.
  const draftFetchedRef = useRef(false);

  useEffect(() => {
    if (draftFetchedRef.current) return;
    draftFetchedRef.current = true;
    setDraftLoading(true);
    void fetchPubDraft().finally(() => setDraftLoading(false));
  }, []); // mount-only; fetchPubDraft is a stable Zustand action

  // Build a name lookup from the full roster (falls back to static map while loading).
  const crewNameMap: Record<number, string> = crewRoster
    ? Object.fromEntries(crewRoster.map((c) => [c.id, c.name]))
    : CREW_NAMES_FALLBACK;

  const crewDescriptionMap: Record<number, string> = crewRoster
    ? Object.fromEntries(crewRoster.filter((c) => c.briefDescription).map((c) => [c.id, c.briefDescription!]))
    : {};

  const [selectedCrew,  setSelectedCrew]  = useState<PubDraftEntry | null>(null);
  const [selectedSlot,  setSelectedSlot]  = useState<number | null>(null);
  const [isLoading,     setIsLoading]     = useState(false);
  const [errorMsg,      setErrorMsg]      = useState<string | null>(null);
  // FB-043: feeding the Cannibal — a second tap confirms (the meal is for good).
  const [feedArmed,     setFeedArmed]     = useState(false);
  const [feeding,       setFeeding]       = useState(false);
  const [fedLine,       setFedLine]       = useState<string | null>(null);

  const handleCrewClick = useCallback((crew: PubDraftEntry) => {
    if (selectedCrew?.id === crew.id) {
      // Toggle off if already selected
      setSelectedCrew(null);
      setSelectedSlot(null);
    } else {
      setSelectedCrew(crew);
      setSelectedSlot(null);
    }
    setErrorMsg(null);
  }, [selectedCrew]);

  const handleSlotClick = useCallback((idx: number) => {
    setSelectedSlot(prev => prev === idx ? null : idx);
    setErrorMsg(null);
  }, []);

  const handleHire = useCallback(async () => {
    if (!selectedCrew || selectedSlot === null) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      await recruitCrew(selectedCrew.id, selectedSlot);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Hire failed.');
      setIsLoading(false);
    }
    // On success the status changes → App unmounts this component; no need to reset.
  }, [selectedCrew, selectedSlot, recruitCrew]);

  const handleSkip = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      await recruitCrew(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Skip failed.');
      setIsLoading(false);
    }
  }, [recruitCrew]);

  const canHire = selectedCrew !== null && selectedSlot !== null && !isLoading;

  // FB-043: Buy Another Round — price climbs each round this visit; never at the
  // opening pub; never one that leaves less than the next table's minimum bet.
  const roundPrice     = pubRounds?.nextRoundPriceCents ?? null;
  const roundsLeft     = MAX_ROUNDS_PER_PUB - (pubRounds?.roundsBought ?? 0);
  const canAffordRound = roundPrice !== null && bankroll - roundPrice >= getMinBet(currentMarkerIndex);
  const handleRound = useCallback(async () => {
    if (roundPrice === null || !canAffordRound || isLoading || pouring) return;
    setPouring(true);
    setErrorMsg(null);
    playRoundPour();
    try {
      await buyRound();
      setSelectedCrew(null);
      setSelectedSlot(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'The bar is closed.');
    } finally {
      // The fresh-round moment runs ~0.8 s; keep the button down for it.
      setTimeout(() => setPouring(false), 800);
    }
  }, [roundPrice, canAffordRound, isLoading, pouring, buyRound]);

  return (
    <div
      className="relative w-full max-w-lg mx-auto h-[100dvh] flex flex-col overflow-hidden border-x-4"
      style={{
        background:  theme.pubBg,
        borderColor: theme.borderHigh,
      }}
    >
      {/* ── Atmosphere overlay ──────────────────────────────────────────────── */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: theme.pubOverlayBg }}
      />

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <header className="relative flex-none px-4 text-center" style={{ paddingTop: 'clamp(8px,1.2dvh,32px)', paddingBottom: 'clamp(6px,0.9dvh,24px)' }}>
        {/* Top accent bar */}
        <div
          className="absolute top-0 left-0 right-0 h-1"
          style={{ background: theme.pubAccentBar }}
        />

        <div className="font-pixel text-r-11 tracking-widest mb-1" style={{ color: theme.pubSubtextColor }}>
          {isOpening ? "✦ FIRST ROUND'S ON THE HOUSE ✦" : '✦ MARKER CLEARED ✦'}
        </div>
        <h1
          className="font-pixel text-r-21 tracking-wide"
          style={{ color: theme.pubTitleColor, textShadow: theme.pubTitleShadow }}
        >
          {theme.pubName}
        </h1>
        <div className="mt-1 font-mono text-r-18" style={{ color: theme.pubSubtextColor }}>
          {isOpening ? 'Pick a hand to start — this one’s free.' : 'Hire a hand before the next marker…'}
        </div>

        {/* Divider */}
        <div
          className="mt-2 h-px"
          style={{ background: `linear-gradient(to right, transparent, ${theme.accentDim}80, transparent)` }}
        />

        {/* Stats row */}
        <div className="mt-2 flex justify-center gap-4">
          <div className="text-center">
            <div className="font-pixel text-r-11 mb-0.5" style={{ color: theme.pubSubtextColor }}>BANKROLL</div>
            <div className="font-pixel text-r-16" style={{ color: theme.accentBright }}>{bankrollDisplay}</div>
          </div>
          <div className="text-center">
            <div className="font-pixel text-r-11 mb-0.5" style={{ color: theme.pubSubtextColor }}>SHOOTERS</div>
            <div className="font-pixel text-r-16" style={{ color: theme.accentBright }}>
              {upcomingShooters} {'✦'.repeat(5)}
              {isComped && <span className="ml-px" style={{ color: theme.accentBright }}>✦</span>}
            </div>
            {isComped && (
              <div className="font-pixel text-r-10 tracking-widest mt-0.5" style={{ color: theme.accentBright }}>
                +1 COMP
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Draft cards ──────────────────────────────────────────────────────── */}
      <section className="relative flex-none px-3" style={{ paddingBottom: 'clamp(4px,0.6dvh,16px)' }}>
        <div className="font-pixel text-r-11 text-center mb-1 tracking-widest" style={{ color: theme.pubSubtextColor }}>
          — AVAILABLE FOR HIRE —
        </div>

        {/* Loading state */}
        {draftLoading && (
          <div className="text-center font-mono text-r-18 text-amber-300/40 py-4 animate-pulse">
            Loading crew…
          </div>
        )}

        {!draftLoading && (
          <div className={['relative grid gap-1', pubDraft.length === 2 ? 'grid-cols-2 w-2/3 mx-auto' : 'grid-cols-3'].join(' ')}>
            {/* FB-043: a fresh round — the bartender slides it down the bar */}
            <AnimatePresence>
              {pouring && (
                <motion.div
                  key={`pour-${pubRoundSeq}`}
                  className="absolute -top-5 left-1/2 -translate-x-1/2 z-10 font-pixel text-r-10 text-yellow-200 whitespace-nowrap pointer-events-none"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                >
                  🍺 ANOTHER ROUND!
                </motion.div>
              )}
            </AnimatePresence>
            {pubDraft.map((crew, i) => (
              <motion.div
                key={`${pubRoundSeq}-${crew.id}`}
                className="flex"
                initial={pubRoundSeq === 0 || reduceMotion ? false : { opacity: 0, x: 60, rotate: 6 }}
                animate={{ opacity: 1, x: 0, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22, delay: 0.25 + i * 0.12 }}
              >
                <div className="w-full">
                  <CrewCard
                    crew={crew}
                    isSelected={selectedCrew?.id === crew.id}
                    canAfford={bankroll >= crew.hireCostCents}
                    onClick={() => handleCrewClick(crew)}
                    known={crew.knownWith.map((k) => ({
                      name: (crewNameMap[k.id] ?? `#${k.id}`).replace(/^The /, '').toUpperCase(),
                      seat: k.seat,
                    }))}
                  />
                </div>
              </motion.div>
            ))}
            {pubDraft.length === 0 && (
              <div className="col-span-3 text-center font-mono text-r-18 text-amber-300/40 py-4">
                No crew available to hire.
              </div>
            )}
          </div>
        )}

        {/* FB-043: Buy Another Round (not at the opening pub) */}
        {!draftLoading && !isOpening && pubRounds !== null && (
          <div className="mt-1.5 flex justify-center">
            <button
              type="button"
              onClick={() => { void handleRound(); }}
              disabled={roundPrice === null || !canAffordRound || isLoading || pouring}
              className={[
                'px-3 py-1 rounded border font-pixel text-r-10 tracking-wide transition-colors',
                roundPrice !== null && canAffordRound && !pouring
                  ? 'border-yellow-500/60 bg-yellow-900/30 text-yellow-200 hover:bg-yellow-800/40'
                  : 'border-stone-700/40 bg-stone-900/30 text-stone-500 cursor-not-allowed',
              ].join(' ')}
            >
              {roundPrice === null
                ? "🍺 BAR'S CLOSED"
                : `🍺 BUY ANOTHER ROUND · ${formatCents(roundPrice)} (${roundsLeft} LEFT)`}
            </button>
          </div>
        )}
      </section>

      {/* ── Your Crew — fire slots (active slots only) ──────────────────────── */}
      <section className="relative flex-none px-3" style={{ paddingBottom: 'clamp(2px,0.4dvh,12px)' }}>
        <div className="font-pixel text-r-11 text-center mb-1 tracking-widest" style={{ color: theme.pubSubtextColor }}>
          — YOUR CREW —
        </div>
        <div className="flex justify-around gap-1">
          {crewSlots.slice(0, unlockedSlots).map((slot, i) => (
            <PubFireSlot
              key={i}
              crewId={slot?.crewId ?? null}
              crewName={slot ? (crewNameMap[slot.crewId] ?? `#${slot.crewId}`) : null}
              description={slot ? (crewDescriptionMap[slot.crewId] ?? null) : null}
              onFire={slot !== null ? () => { void fireCrew(i); } : undefined}
            />
          ))}
        </div>

        {/* FB-043: feed the Cannibal the crew member to their right */}
        {(() => {
          const seat = crewSlots.slice(0, unlockedSlots).findIndex((c, i) => {
            const right = i + 1 < unlockedSlots ? crewSlots[i + 1] : null;
            return c?.crewId === CANNIBAL_ID && right != null && isEdible(right.crewId);
          });
          const meal = seat >= 0 ? crewSlots[seat + 1] : null;
          if (fedLine !== null) {
            return <div className="mt-1 text-center font-pixel text-r-10 text-rose-200">{fedLine}</div>;
          }
          if (seat < 0 || meal == null || cannibalFed) return null;
          const mealName = (crewNameMap[meal.crewId] ?? `#${meal.crewId}`).replace(/^The /, '').toUpperCase();
          return (
            <div className="mt-1 flex justify-center gap-2">
              <button
                type="button"
                disabled={feeding}
                onClick={() => {
                  if (!feedArmed) { setFeedArmed(true); return; }
                  setFeeding(true);
                  setErrorMsg(null);
                  feedCannibal(seat)
                    .then(() => { setFedLine(`🍖 "Delicious." — the Cannibal carries ${mealName} now`); setTimeout(() => setFedLine(null), 2600); })
                    .catch((err: unknown) => setErrorMsg(err instanceof Error ? err.message : 'The Cannibal won\'t eat.'))
                    .finally(() => { setFeeding(false); setFeedArmed(false); });
                }}
                className={[
                  'px-3 py-1 rounded border font-pixel text-r-10 tracking-wide transition-colors',
                  feedArmed
                    ? 'border-rose-400 bg-rose-800/60 text-rose-100'
                    : 'border-rose-700/60 bg-rose-950/40 text-rose-300 hover:bg-rose-900/40',
                ].join(' ')}
              >
                {feedArmed ? `EAT ${mealName} FOR GOOD? TAP AGAIN` : `🍖 FEED THE CANNIBAL · ${mealName}`}
              </button>
              {feedArmed && (
                <button
                  type="button"
                  onClick={() => setFeedArmed(false)}
                  className="px-2 py-1 rounded border border-stone-600/50 font-pixel text-r-10 text-stone-400"
                >
                  NO
                </button>
              )}
            </div>
          );
        })()}
      </section>

      {/* ── Slot picker (slides in when a crew is selected) ───────────────────── */}
      {selectedCrew && (
        <section className="relative flex-none px-3" style={{ paddingBottom: 'clamp(4px,0.6dvh,16px)' }}>
          <div
            className="rounded-lg border border-amber-700/40 p-2"
            style={{ background: 'rgba(60, 30, 0, 0.6)' }}
          >
            <div className="font-pixel text-r-11 text-amber-400/70 mb-1 text-center">
              PLACE&nbsp;
              <span className="text-amber-300">{selectedCrew.name.toUpperCase()}</span>
              &nbsp;IN SLOT:
            </div>

            {/* Active slot buttons (unlockedSlots count) */}
            <div className="flex justify-around gap-1">
              {crewSlots.slice(0, unlockedSlots).map((slot, i) => (
                <SlotButton
                  key={i}
                  index={i}
                  occupantId={slot?.crewId ?? null}
                  occupantName={slot ? (crewNameMap[slot.crewId] ?? `#${slot.crewId}`) : null}
                  isSelected={selectedSlot === i}
                  onClick={() => handleSlotClick(i)}
                />
              ))}
            </div>

            {/* Overwrite warning */}
            {selectedSlot !== null && crewSlots[selectedSlot]?.crewId != null && (
              <div className="mt-2 text-center font-mono text-r-16 text-amber-500/70">
                ⚠ Replaces {crewNameMap[crewSlots[selectedSlot]!.crewId] ?? 'current crew'}
              </div>
            )}

            {/* Hire button */}
            <button
              type="button"
              disabled={!canHire}
              onClick={() => void handleHire()}
              className={[
                'mt-2 w-full py-1.5 rounded font-pixel text-r-11 tracking-wider',
                'border transition-all duration-150',
                canHire
                  ? 'bg-amber-700 border-amber-500 text-amber-100 hover:bg-amber-600 active:scale-95 shadow shadow-amber-900/50'
                  : 'bg-stone-800/50 border-stone-700/30 text-stone-600 cursor-not-allowed',
              ].join(' ')}
            >
              {isLoading
                ? 'HIRING…'
                : selectedSlot === null
                  ? 'SELECT A SLOT'
                  : selectedCrew.hireCostCents === 0
                    ? 'HIRE — ON THE HOUSE'
                    : `HIRE FOR ${formatCents(selectedCrew.hireCostCents)}`}
            </button>

            {/* Cancel selection */}
            <button
              type="button"
              onClick={() => { setSelectedCrew(null); setSelectedSlot(null); }}
              className="mt-1 w-full py-0.5 font-pixel text-r-10 text-amber-600/50 hover:text-amber-400/70 transition-colors"
            >
              CANCEL
            </button>
          </div>
        </section>
      )}

      {/* ── Error message ────────────────────────────────────────────────────── */}
      {errorMsg && (
        <div className="px-4 py-2 mx-3 mb-2 rounded border border-red-700/50 bg-red-900/20">
          <p className="font-mono text-r-18 text-red-300 text-center">{errorMsg}</p>
        </div>
      )}

      {/* ── Skip / Rest button ───────────────────────────────────────────────── */}
      <footer className="flex-none px-4" style={{ paddingBottom: 'clamp(8px,1.2dvh,32px)', paddingTop: 'clamp(4px,0.6dvh,16px)' }}>
        <div
          className="h-px mb-2"
          style={{ background: `linear-gradient(to right, transparent, ${theme.accentDim}99, transparent)` }}
        />
        <button
          type="button"
          disabled={isLoading}
          onClick={() => void handleSkip()}
          className="
            w-full py-1.5 rounded
            font-pixel text-r-11 tracking-widest
            border
            active:scale-95 transition-all duration-150
            disabled:opacity-40 disabled:cursor-not-allowed
          "
          style={{
            background:  'rgba(0, 0, 0, 0.60)',
            color:       theme.accentDim,
            borderColor: theme.borderLow,
          }}
        >
          {isLoading
            ? (isOpening ? 'HEADING OUT…' : 'RESTING…')
            : (isOpening ? '— NO THANKS · TO THE TABLE —' : '— REST & SKIP TO TABLE —')}
        </button>
      </footer>
    </div>
  );
};
