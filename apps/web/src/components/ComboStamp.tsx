// =============================================================================
// COMBO DISCOVERED (FB-043 Phase 7)
// apps/web/src/components/ComboStamp.tsx
//
// When a roll matches a Combo Book signature — after the roll's cascade has
// finished — the combo's name plays over the crew rail:
//   first time  — "COMBO DISCOVERED" and the name stamped across the rail,
//                 a shine sweeping the seats, the link run resolving into a chord
//   known combo — the name flashes small over the rail, a quiet chord
// Several in one roll play one after another. Never blocks play.
// =============================================================================

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { getCombo } from '@battlecraps/shared';
import { useGameStore, type RollCombo } from '../store/useGameStore.js';
import { playComboStamp } from '../hooks/useCrowdAudio.js';

const FIRST_MS = 2200;
const KNOWN_MS = 1200;

/** Combo moments already played — a table re-mount never replays one. */
const PLAYED = new Set<number>();

export const ComboStamp: React.FC = () => {
  const moment = useGameStore((s) => s.comboMoment);
  const reduce = useReducedMotion();
  // A queue in state, played one at a time — safe under StrictMode's double effects.
  const [queue, setQueue] = useState<{ combo: RollCombo; key: string }[]>([]);
  const sounded = useRef<string | null>(null);

  // A new moment joins the queue once (first discoveries before known ones).
  useEffect(() => {
    if (moment === null || PLAYED.has(moment.key)) return;
    PLAYED.add(moment.key);
    const sorted = [...moment.combos].sort((a, b) => Number(b.first) - Number(a.first));
    setQueue((q) => [...q, ...sorted.map((combo, i) => ({ combo, key: `${moment.key}-${i}` }))]);
  }, [moment?.key]);   // eslint-disable-line react-hooks/exhaustive-deps

  // The head plays (its sound once), then leaves.
  const showing = queue[0] ?? null;
  useEffect(() => {
    if (showing === null) return;
    if (sounded.current !== showing.key) { sounded.current = showing.key; playComboStamp(showing.combo.first); }
    const t = setTimeout(() => setQueue((q) => q.slice(1)), showing.combo.first ? FIRST_MS : KNOWN_MS);
    return () => clearTimeout(t);
  }, [showing?.key]);   // eslint-disable-line react-hooks/exhaustive-deps

  const def = showing ? getCombo(showing.combo.id) : undefined;

  return (
    <div className="pointer-events-none absolute inset-0 z-[63] overflow-visible" aria-live="polite">
      <AnimatePresence>
        {showing && def && showing.combo.first && (
          <motion.div
            key={showing.key}
            className="absolute inset-x-0 -top-10 flex flex-col items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
          >
            {/* The shine across the seats */}
            {!reduce && (
              <motion.div
                className="absolute top-8 h-16 w-1/3 rounded-full"
                style={{ background: 'linear-gradient(90deg, transparent, rgba(253,230,138,0.35), transparent)' }}
                initial={{ left: '-30%' }}
                animate={{ left: '100%' }}
                transition={{ duration: 0.9, ease: 'easeInOut' }}
              />
            )}
            <motion.span
              className="font-pixel text-r-9 tracking-[0.3em] text-amber-200"
              style={{ textShadow: '0 0 8px #fbbf24, 0 1px 0 #000' }}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
            >
              ★ COMBO DISCOVERED ★
            </motion.span>
            <motion.span
              className="mt-0.5 px-2 py-0.5 rounded border-2 font-pixel text-r-18 font-bold uppercase whitespace-nowrap"
              style={{ color: '#fde68a', borderColor: '#f59e0b', background: 'rgba(60,30,0,0.85)', textShadow: '0 0 10px #f59e0b', boxShadow: '0 0 18px rgba(245,158,11,0.55)' }}
              initial={reduce ? { opacity: 0 } : { scale: 2.4, rotate: -6, opacity: 0 }}
              animate={reduce ? { opacity: 1 } : { scale: 1, rotate: -2, opacity: 1 }}
              transition={reduce ? { duration: 0.2 } : { type: 'spring', stiffness: 420, damping: 16, delay: 0.25 }}
            >
              {def.name}
            </motion.span>
          </motion.div>
        )}
        {showing && def && !showing.combo.first && (
          <motion.div
            key={showing.key}
            className="absolute inset-x-0 -top-6 flex justify-center"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.25 } }}
          >
            <span
              className="px-1.5 rounded-sm font-pixel text-r-10 uppercase whitespace-nowrap text-amber-100"
              style={{ background: 'rgba(60,30,0,0.75)', border: '1px solid rgba(245,158,11,0.6)', textShadow: '0 1px 0 #000' }}
            >
              ★ {def.name}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
