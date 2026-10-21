// =============================================================================
// CREW MEMORY BADGES (FB-043 Phase 5)
// apps/web/src/lib/crewMemoryBadge.ts
//
// The small counter a crew member with memory wears on their portrait: what
// they've stored, owe or are counting. Reads the slot's `memory` (persisted by
// the server in runs.crew_slots) — never computes game state itself.
// =============================================================================

import {
  APPRENTICE_ID, ARSONIST_ID, CANNIBAL_ID, COLLECTOR_ID, LOAN_SHARK_ID, STREAKER_ID,
  RAIL_CREW_TUNING,
} from '@battlecraps/shared';

type Memory = Readonly<Record<string, number | readonly number[]>> | undefined;

export interface MemoryBadge {
  text: string;
  /** Tailwind classes for the badge's colours. */
  tone: string;
  /** Screen-reader / tooltip line. */
  label: string;
}

const num = (m: Memory, key: string): number => {
  const v = m?.[key];
  return typeof v === 'number' ? v : 0;
};
const list = (m: Memory, key: string): readonly number[] => {
  const v = m?.[key];
  return Array.isArray(v) ? v : [];
};
const mult = (hundredths: number): string => `×${(hundredths / 100).toFixed(2)}`;
const dollars = (cents: number): string => `$${Math.round(cents / 100).toLocaleString('en-US')}`;

/** The badge for a crew member's memory, or null when there's nothing to show. */
export function memoryBadge(crewId: number, memory: Memory): MemoryBadge | null {
  switch (crewId) {
    case LOAN_SHARK_ID: {
      // What they'll collect at the clear: the loan plus interest.
      const owed = Math.round(num(memory, 'debt') * RAIL_CREW_TUNING.loanShark.interest);
      return owed > 0
        ? { text: `−${dollars(owed)}`, tone: 'bg-red-900/90 text-red-100 border-red-500/70', label: `You owe ${dollars(owed)} when the marker clears` }
        : null;
    }
    case ARSONIST_ID: {
      const burn = num(memory, 'burn');
      return burn > 0
        ? { text: `🔥${mult(burn)}`, tone: 'bg-orange-900/90 text-orange-100 border-orange-400/70', label: `Stored: ${mult(burn)} on your next win` }
        : null;
    }
    case COLLECTOR_ID: {
      const h = num(memory, 'hundredths');
      return h > 0
        ? { text: mult(100 + h), tone: 'bg-amber-900/90 text-amber-100 border-amber-400/70', label: `Collected: ${mult(100 + h)} on wins` }
        : null;
    }
    case APPRENTICE_ID: {
      const count = num(memory, 'count');
      const of    = RAIL_CREW_TUNING.apprentice.graduatesAt;
      return count > 0
        ? { text: `${count}/${of}`, tone: 'bg-sky-900/90 text-sky-100 border-sky-400/70', label: `Studied ${count} of ${of} fires` }
        : null;
    }
    case STREAKER_ID: {
      const streak = num(memory, 'streak');
      return streak > 0
        ? { text: `${streak}🔥`, tone: 'bg-rose-900/90 text-rose-100 border-rose-400/70', label: `Streak: ${streak} (×${(1 + RAIL_CREW_TUNING.streaker.perRoll * streak).toFixed(1)} on wins)` }
        : null;
    }
    case CANNIBAL_ID: {
      const eaten = list(memory, 'eaten').length;
      return eaten > 0
        ? { text: `🍖${eaten}`, tone: 'bg-stone-800/90 text-stone-100 border-stone-400/70', label: `Carrying ${eaten} crew` }
        : null;
    }
    default:
      return null;
  }
}

/** A permanent boost on any crew member (the Martyr's gift), or null. */
export function boostBadge(memory: Memory): MemoryBadge | null {
  const boost = num(memory, 'boost');
  return boost > 0
    ? { text: `+${boost}%`, tone: 'bg-emerald-900/90 text-emerald-100 border-emerald-400/70', label: `Boosted +${boost}% for good` }
    : null;
}
