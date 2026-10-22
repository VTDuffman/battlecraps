// =============================================================================
// THE CHAIN ON THE RAIL (FB-043 Phase 5)
// apps/web/src/components/ChainSparks.tsx
//
// When the portrait now flashing fired because of another seat — a neighbour's
// Hype set off the Wingman, the Roadie re-fired Holly, the Understudy ran the
// Shark's ability, the Fence cashed out Holly's Hype — a spark arcs from that
// seat to this one, the source rings, and a link note plays (climbing with each
// link). From the second link on, a CHAIN ×N tag rides the spark. FB-043
// Phase 7: the first time this player sees a pairing fire, the spark carries
// NEW LINK (and a brighter note) — from now on the pub names that partner.
//
// Sits inside the crew rail's `relative` box; reads seat positions from the
// `[data-slot-index]` wrappers. Never takes input, never moves the portraits.
// =============================================================================

import React, { useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { ChainLinkKind } from '@battlecraps/shared';
import { useGameStore } from '../store/useGameStore.js';
import { playChainLink } from '../hooks/useCrowdAudio.js';

const KIND_COLOUR: Record<ChainLinkKind, string> = {
  cause:  '#facc15', // gold — reacted to a neighbour
  echo:   '#c084fc', // violet — fired again
  copy:   '#22d3ee', // cyan — ran someone else's ability
  feed:   '#4ade80', // green — converted what came before
  forced: '#f87171', // red — the Ringleader made them
};

interface Pt { x: number; y: number }
interface Spark {
  seq:   number;
  kind:  ChainLinkKind;
  step:  number;
  to:    Pt;
  from:  Pt[];
  /** A pairing the player hasn't seen before (NEW LINK). */
  fresh: boolean;
}

/** Points along a quadratic arc from a to b, bowed upward. */
function arc(a: Pt, b: Pt, n = 10): { d: string; xs: number[]; ys: number[] } {
  const lift = 18 + Math.abs(b.x - a.x) * 0.18;
  const c = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - lift };
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    xs.push(u * u * a.x + 2 * u * t * c.x + t * t * b.x);
    ys.push(u * u * a.y + 2 * u * t * c.y + t * t * b.y);
  }
  return { d: `M ${a.x} ${a.y} Q ${c.x} ${c.y} ${b.x} ${b.y}`, xs, ys };
}

export const ChainSparks: React.FC = () => {
  const head    = useGameStore((s) => s.cascadeQueue[0] ?? null);
  const rootRef = useRef<HTMLDivElement>(null);
  const reduce  = useReducedMotion();
  const [spark, setSpark] = useState<Spark | null>(null);

  useLayoutEffect(() => {
    const link = head?.chain;
    if (head === null || link === undefined || link.kind === null || link.from.length === 0) {
      setSpark(null);
      return;
    }
    const root = rootRef.current;
    const host = root?.parentElement;
    if (!root || !host) return;
    const box = root.getBoundingClientRect();
    const seat = (slot: number, rise: number): Pt | null => {
      const el = host.querySelector(`[data-slot-index="${slot}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2 - box.left, y: r.top + r.height * 0.45 - box.top - rise };
    };
    // The firing portrait lifts as it flashes — aim a little above its seat.
    const to = seat(head.slotIndex, 16);
    const from = link.from.map((s) => seat(s, 0)).filter((p): p is Pt => p !== null);
    if (to === null || from.length === 0) { setSpark(null); return; }
    const fresh = head.newLink === true;
    setSpark({ seq: head.seq, kind: link.kind, step: link.step, to, from, fresh });
    playChainLink(link.step, link.kind, fresh);
  // One spark per event; the head's identity is its seq.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [head?.seq]);

  const colour = spark ? KIND_COLOUR[spark.kind] : '#fff';
  const travel = reduce ? 0 : 0.26;

  return (
    <div ref={rootRef} className="pointer-events-none absolute inset-0 z-[61] overflow-visible" aria-hidden="true">
      {spark && (
        <svg key={spark.seq} className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <filter id={`spark-glow-${spark.seq}`} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.5" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          {spark.from.map((a, i) => {
            const { d, xs, ys } = arc(a, spark.to);
            return (
              <g key={i} filter={`url(#spark-glow-${spark.seq})`}>
                {/* The source rings as the spark leaves (twice for an echo). */}
                {(spark.kind === 'echo' ? [0, 0.12] : [0]).map((delay) => (
                  <motion.circle
                    key={delay}
                    cx={a.x} cy={a.y} fill="none" stroke={colour} strokeWidth={2}
                    initial={{ r: 6, opacity: 0.9 }}
                    animate={{ r: 22, opacity: 0 }}
                    transition={{ duration: 0.45, delay, ease: 'easeOut' }}
                  />
                ))}
                {/* The trail draws along the arc, then fades. */}
                <motion.path
                  d={d} fill="none" stroke={colour} strokeWidth={2.5} strokeLinecap="round"
                  strokeDasharray={spark.kind === 'copy' ? '4 4' : undefined}
                  initial={{ pathLength: reduce ? 1 : 0, opacity: 0.95 }}
                  animate={{ pathLength: 1, opacity: [0.95, 0.95, 0] }}
                  transition={{ pathLength: { duration: travel, ease: 'easeOut' }, opacity: { duration: 0.7, times: [0, 0.55, 1] } }}
                />
                {/* The spark itself. */}
                {!reduce && (
                  <motion.circle
                    r={3.5} fill="#fff"
                    initial={{ cx: a.x, cy: a.y, opacity: 1 }}
                    animate={{ cx: xs, cy: ys, opacity: [1, 1, 0] }}
                    transition={{ duration: travel, ease: 'easeOut', opacity: { duration: travel + 0.15, times: [0, 0.8, 1] } }}
                  />
                )}
              </g>
            );
          })}
          {/* The hit: a burst at the firing portrait. */}
          <motion.circle
            cx={spark.to.x} cy={spark.to.y} fill={colour}
            initial={{ r: 0, opacity: 0 }}
            animate={spark.fresh ? { r: [0, 20, 30], opacity: [0, 0.7, 0] } : { r: [0, 14, 20], opacity: [0, 0.55, 0] }}
            transition={{ duration: 0.4, delay: travel, ease: 'easeOut' }}
          />
        </svg>
      )}
      {/* The tags ride below the lifted portrait (the bark owns the space above). */}
      {spark && (spark.fresh || spark.step >= 2) && (
        <motion.div
          key={`tag-${spark.seq}`}
          className="absolute -translate-x-1/2 flex flex-col items-center gap-0.5 whitespace-nowrap font-pixel font-bold tracking-wider"
          style={{ left: spark.to.x, top: spark.to.y + 26 }}
          initial={{ opacity: 0, y: 6, scale: 0.8 }}
          animate={{ opacity: [0, 1, 1, 0], y: [6, 0, 0, -6], scale: 1 }}
          transition={{ duration: spark.fresh ? 1.4 : 0.9, delay: travel, times: [0, 0.15, 0.8, 1] }}
        >
          {spark.fresh && (
            <span className="px-1 rounded-sm text-r-9 text-stone-900" style={{ background: '#fde68a', boxShadow: '0 0 8px #fde68a' }}>
              NEW LINK
            </span>
          )}
          {spark.step >= 2 && (
            <span className="text-r-9" style={{ color: colour, textShadow: `0 0 6px ${colour}, 0 1px 0 #000` }}>
              CHAIN ×{spark.step + 1}
            </span>
          )}
        </motion.div>
      )}
    </div>
  );
};
