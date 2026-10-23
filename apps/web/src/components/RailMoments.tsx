// =============================================================================
// THE RAIL'S MOMENTS (FB-043 Phase 6)
// apps/web/src/components/RailMoments.tsx
//
// What happened to the rail after a roll, played over the seats once the
// cascade animation has finished (the store applies the new crew first):
//   the Martyr leaves      — ⚰️ rises off the empty seat: "Go on without me."
//   the Apprentice graduates — 🎓 bursts, the new face lands: "I'm you now."
//   a Martyr's neighbours  — +25% floats up off each of them
//   the Loan Shark collects — 🦈 "Pay up." −$X  (can't pay: "We're done here.")
//   FB-043 Phase 8: a moment bark (the Collector's milestone, the Streaker
//   going cold…), and the hire flourish — a rail crew member's prop + sound as
//   they land on their seat (waits for the marker intro / floor reveal to end)
//
// Sits inside the crew rail's `relative` box like ChainSparks; reads seat
// positions from the `[data-slot-index]` wrappers. Never takes input.
// =============================================================================

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LOAN_SHARK_ID, MARTYR_ID } from '@battlecraps/shared';
import { useGameStore, type RailChange } from '../store/useGameStore.js';
import { CREW_EMOJI } from './CrewPortrait.js';
import { playBellToll, playPromotionDing, playRegisterKaChing } from '../hooks/useCrowdAudio.js';
import { HIRE_FLOURISH, playHireFlourish } from './CrewEntrance.js';

const HOLD_MS = 2200;

/**
 * Moments already played this page session. The table re-mounts after every pub
 * and cinematic while the store still holds the last moment — without this it
 * would play again (UAT: "PAY UP." repeating on every marker).
 */
const PLAYED = new Set<number>();

interface Shown {
  key:   string;
  x:     number;
  y:     number;
  icon:  string;
  line:  string | null;
  note:  string | null;
  tone:  string;
  rise:  boolean;
}

const dollars = (cents: number): string => `$${Math.round(cents / 100).toLocaleString('en-US')}`;

function describe(c: RailChange): Omit<Shown, 'key' | 'x' | 'y'> {
  if (c.kind === 'left' && c.crewId === MARTYR_ID) {
    return { icon: '⚰️', line: '"Go on without me."', note: 'SHOOTER SAVED', tone: '#cbd5e1', rise: true };
  }
  if (c.kind === 'left' && c.crewId === LOAN_SHARK_ID) {
    return { icon: '🦈', line: '"We\'re done here."', note: c.amountCents !== undefined ? `took ${dollars(c.amountCents)}` : null, tone: '#f87171', rise: true };
  }
  if (c.kind === 'collected') {
    return { icon: '🦈', line: '"Pay up."', note: c.amountCents !== undefined ? `−${dollars(c.amountCents)}` : null, tone: '#f87171', rise: false };
  }
  if (c.kind === 'became') {
    const face = c.toCrewId !== undefined ? (CREW_EMOJI[c.toCrewId] ?? '🎓') : '🎓';
    return { icon: face, line: '"I\'m you now."', note: 'GRADUATED', tone: '#7dd3fc', rise: false };
  }
  if (c.kind === 'hired') {
    return { icon: HIRE_FLOURISH[c.crewId]?.glyph ?? '✨', line: null, note: null, tone: '#fde68a', rise: true };
  }
  if (c.kind === 'line') {
    return { icon: '', line: c.line ?? null, note: null, tone: '#fde68a', rise: false };
  }
  if (c.kind === 'boosted') {
    return { icon: '', line: null, note: `+${c.boostPct ?? 0}%`, tone: '#4ade80', rise: true };
  }
  return { icon: CREW_EMOJI[c.crewId] ?? '👋', line: null, note: null, tone: '#e5e7eb', rise: true };
}

export const RailMoments: React.FC = () => {
  const moment  = useGameStore((s) => s.railMoment);
  // A hire lands while the next marker's cinematics play — wait them out.
  const busy    = useGameStore((s) => s.activeTransition !== null);
  const played  = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<Shown[]>([]);

  useLayoutEffect(() => {
    if (moment === null || played.current === moment.key || PLAYED.has(moment.key)) return;
    if (busy && moment.changes.some((c) => c.kind === 'hired')) return;
    played.current = moment.key;
    PLAYED.add(moment.key);
    const root = rootRef.current;
    const host = root?.parentElement;
    if (!root || !host) return;
    const box = root.getBoundingClientRect();
    const items: Shown[] = [];
    moment.changes.forEach((c, i) => {
      const el = host.querySelector(`[data-slot-index="${c.slot}"]`);
      if (!el) return;
      const r = el.getBoundingClientRect();
      items.push({ key: `${moment.key}-${i}`, x: r.left + r.width / 2 - box.left, y: r.top - box.top, ...describe(c) });
    });
    setShown(items);
    // One sound for the moment, the biggest change first.
    const hire = moment.changes.find((c) => c.kind === 'hired');
    if (hire !== undefined) playHireFlourish(hire.crewId);
    else if (moment.changes.some((c) => c.kind === 'left' && c.crewId === MARTYR_ID)) playBellToll();
    else if (moment.changes.some((c) => c.kind === 'became')) playPromotionDing();
    else if (moment.changes.some((c) => c.crewId === LOAN_SHARK_ID)) playRegisterKaChing();
  }, [moment?.key, busy]);   // eslint-disable-line react-hooks/exhaustive-deps

  // The moment leaves after HOLD_MS — its own effect, so StrictMode's double
  // run (or a re-render) reschedules it rather than cancelling it.
  useEffect(() => {
    if (shown.length === 0) return;
    const t = setTimeout(() => setShown([]), HOLD_MS);
    return () => clearTimeout(t);
  }, [shown]);

  return (
    <div ref={rootRef} className="pointer-events-none absolute inset-0 z-[62] overflow-visible" aria-live="polite">
      <AnimatePresence>
        {shown.map((m) => (
          <motion.div
            key={m.key}
            className="absolute -translate-x-1/2 flex flex-col items-center whitespace-nowrap"
            style={{ left: m.x, top: m.y }}
            initial={{ opacity: 0, y: 6, scale: 0.8 }}
            animate={{ opacity: 1, y: m.rise ? -34 : -18, scale: 1 }}
            exit={{ opacity: 0, y: m.rise ? -52 : -24, transition: { duration: 0.35 } }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          >
            {m.line !== null && (
              <span className="font-bold uppercase text-white text-r-14 drop-shadow-lg">{m.line}</span>
            )}
            {m.icon !== '' && <span className="leading-none" style={{ fontSize: 'clamp(22px,3.2dvh,32px)' }}>{m.icon}</span>}
            {m.note !== null && (
              <span className="font-pixel text-r-9 font-bold tracking-wider" style={{ color: m.tone, textShadow: `0 0 6px ${m.tone}, 0 1px 0 #000` }}>
                {m.note}
              </span>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
