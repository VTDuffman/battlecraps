// =============================================================================
// SIGNATURE ENTRANCES (FB-043 Phase 8)
// apps/web/src/components/CrewEntrance.tsx
//
// The crew version of the boss moments: when one of the 22 rail crew is
// unlocked, their entrance plays before the unlock card — a shared kit
// (their portrait, a prop or two, a sound, their line) on a dark stage,
// ~2.5 s; the two Legendaries (the Cannibal, the Ringleader) ~5 s. Every
// hire of one of them gets a ~1 s echo on their seat (HIRE_FLOURISH).
//
// An entrance is data: elements that arrive and leave on a timeline, stage
// effects (dim, spotlight, shake, flash) and sound cues. The Palindrome's
// plays forwards, then exactly backwards. Dev Panel → Preview → Crew entrance
// replays any of them.
// =============================================================================

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion, type TargetAndTransition, type Transition } from 'framer-motion';
import { CREW_EMOJI } from './CrewPortrait.js';
import { useGameStore } from '../store/useGameStore.js';
import {
  playBellToll, playBite, playBossImpact, playBoxThump, playChainLink, playChoirChord, playClockTick,
  playCoinChime, playCrowdCheer, playDoorClang, playDoorsOpen, playDrumroll, playFeedbackSqueal,
  playGlassClink, playGlassShatter, playHarpFlourish, playHarpGlissando, playHowl, playMatchStrike,
  playOfficeFanfare, playPaperRoll, playPromotionDing, playRegisterKaChing, playStampThud, playWhoosh,
} from '../hooks/useCrowdAudio.js';

// ---------------------------------------------------------------------------
// The kit
// ---------------------------------------------------------------------------

const SOUNDS = {
  glass:    playGlassClink,
  link:     () => playChainLink(2, 'cause', true),
  cheer:    playCrowdCheer,
  squeal:   playFeedbackSqueal,
  doors:    playDoorsOpen,
  harp:     playHarpFlourish,
  gliss:    playHarpGlissando,
  clang:    playDoorClang,
  box:      () => playBoxThump(true),
  kaching:  playRegisterKaChing,
  chime:    () => playCoinChime('drop'),
  rise:     () => playCoinChime('rise'),
  match:    playMatchStrike,
  stamp:    playStampThud,
  paper:    playPaperRoll,
  ding:     playPromotionDing,
  whoosh:   playWhoosh,
  bite:     playBite,
  minor:    () => playChoirChord('minor'),
  howl:     playHowl,
  impact:   playBossImpact,
  drum:     playDrumroll,
  fanfare:  playOfficeFanfare,
  tick:     () => playClockTick(3),
  shatter:  playGlassShatter,
  bell:     playBellToll,
} as const;
type SoundKey = keyof typeof SOUNDS;

type Enter = 'right' | 'left' | 'top' | 'bottom' | 'pop' | 'fade' | 'drop';
type Fx = 'pulse' | 'flicker' | 'flash2' | 'spin' | 'tickfast' | 'squeeze' | 'chew' | 'bounceOff' | 'dropAway' | 'flip' | 'bitten' | 'run';

/** One thing on the stage. x / y are % of the stage; size × the stage's glyph unit. */
interface El {
  at:     number;
  /** When it leaves (ms). Omitted: it stays to the end. */
  out?:   number;
  /** An emoji, '@' for the crew member themself, or 'ghost' for an empty portrait. */
  glyph?: string;
  /** Text instead of a glyph. */
  text?:  string;
  x:      number;
  y:      number;
  size?:  number;
  enter?: Enter;
  fx?:    Fx;
  /** Text in a stamped paper box. */
  box?:   boolean;
  tone?:  string;
}
type StageFx = 'dim' | 'undim' | 'spot' | 'shake' | 'flash';

export interface Entrance {
  ms:       number;
  els:      El[];
  stage?:   [number, StageFx][];
  sounds:   [number, SoundKey][];
  /** Their line, shown for the last beat ('' — none). */
  line:     string;
  /** The Palindrome: everything leaves in exactly the reverse of how it came. */
  reverse?: boolean;
}

/** The hire flourish (~1 s on the seat): one glyph and one sound. */
export const HIRE_FLOURISH: Readonly<Record<number, { glyph: string; sound: SoundKey }>> = {
  31: { glyph: '🤜', sound: 'glass' },   32: { glyph: '🎤', sound: 'cheer' },   33: { glyph: '🔊', sound: 'squeal' },
  34: { glyph: '🎭', sound: 'harp' },    35: { glyph: '🕶️', sound: 'clang' },   36: { glyph: '👶', sound: 'box' },
  37: { glyph: '💵', sound: 'kaching' }, 38: { glyph: '✨', sound: 'rise' },    39: { glyph: '🔥', sound: 'match' },
  40: { glyph: '🦈', sound: 'stamp' },   41: { glyph: '🗃️', sound: 'clang' },   42: { glyph: '📝', sound: 'paper' },
  43: { glyph: '💨', sound: 'whoosh' },  44: { glyph: '🦷', sound: 'bite' },    45: { glyph: '🌕', sound: 'howl' },
  46: { glyph: '✊', sound: 'stamp' },   47: { glyph: '⚓', sound: 'impact' },  48: { glyph: '🔄', sound: 'gliss' },
  49: { glyph: '🎪', sound: 'drum' },    50: { glyph: '⏰', sound: 'tick' },    51: { glyph: '🕯️', sound: 'bell' },
  52: { glyph: '🏷️', sound: 'stamp' },
};

export function playHireFlourish(crewId: number): void {
  const f = HIRE_FLOURISH[crewId];
  if (f) SOUNDS[f.sound]();
}

// ---------------------------------------------------------------------------
// The 22 (design §11)
// ---------------------------------------------------------------------------

const GOLD = '#fde68a';

export const ENTRANCES: Readonly<Record<number, Entrance>> = {
  // The Wingman slides in and fist-bumps the empty portrait on their left — it lights up.
  31: { ms: 2500, line: '"Got you!"', sounds: [[700, 'glass'], [900, 'link']], els: [
    { at: 0, glyph: 'ghost', x: 30, y: 45 },
    { at: 0, glyph: '@', x: 64, y: 45, enter: 'right' },
    { at: 650, glyph: '🤜', x: 47, y: 45, size: 0.7, enter: 'pop', out: 1300 },
    { at: 900, glyph: 'ghost', x: 30, y: 45, fx: 'flash2' },
  ] },
  // The Hype Man grabs the mic; the crowd swells on every word.
  32: { ms: 2600, line: '', sounds: [[500, 'cheer'], [900, 'cheer'], [1300, 'cheer']], stage: [[1300, 'shake']], els: [
    { at: 0, glyph: '@', x: 40, y: 50, enter: 'pop' },
    { at: 200, glyph: '🎤', x: 60, y: 52, size: 0.8, enter: 'right' },
    { at: 500, text: 'MAKE', x: 30, y: 18, enter: 'pop', tone: GOLD },
    { at: 900, text: 'SOME', x: 50, y: 18, enter: 'pop', tone: GOLD },
    { at: 1300, text: 'NOISE!', x: 72, y: 18, enter: 'pop', tone: '#fca5a5', fx: 'pulse' },
  ] },
  // The Roadie wheels in an amp and plugs into the portrait on their left — feedback, two flashes.
  33: { ms: 2500, line: '"One more time!"', sounds: [[700, 'squeal']], els: [
    { at: 0, glyph: 'ghost', x: 26, y: 45 },
    { at: 0, glyph: '@', x: 70, y: 45, enter: 'right' },
    { at: 250, glyph: '🔊', x: 48, y: 62, size: 0.8, enter: 'bottom' },
    { at: 650, text: '〰〰〰', x: 38, y: 50, tone: '#c084fc', enter: 'fade' },
    { at: 800, glyph: 'ghost', x: 26, y: 45, fx: 'flash2' },
  ] },
  // A curtain parts; they're wearing someone else's mask — it drops away.
  34: { ms: 2600, line: '"I know your lines."', sounds: [[250, 'doors'], [1300, 'harp']], els: [
    { at: 0, text: '▐████▌', x: 34, y: 45, size: 1.4, tone: '#7f1d1d', out: 450 },
    { at: 0, text: '▐████▌', x: 66, y: 45, size: 1.4, tone: '#7f1d1d', out: 450 },
    { at: 450, glyph: '@', x: 50, y: 45, enter: 'fade' },
    { at: 450, glyph: '🎭', x: 50, y: 45, size: 1.15, fx: 'dropAway', out: 1700 },
  ] },
  // Earpiece, sunglasses; steps in front of the portrait beside them — a heart bounces off.
  35: { ms: 2500, line: '"Not on my watch."', sounds: [[1050, 'clang']], els: [
    { at: 0, glyph: 'ghost', x: 32, y: 45 },
    { at: 0, glyph: '@', x: 58, y: 45, enter: 'right' },
    { at: 450, glyph: '🕶️', x: 58, y: 34, size: 0.55, enter: 'top' },
    { at: 800, glyph: '❤️', x: 42, y: 20, size: 0.6, enter: 'top', fx: 'bounceOff', out: 1800 },
  ] },
  // Squeezes between two portraits that won't move over.
  36: { ms: 2400, line: '"What about ME?"', sounds: [[550, 'box']], els: [
    { at: 0, glyph: 'ghost', x: 34, y: 45 },
    { at: 0, glyph: 'ghost', x: 66, y: 45 },
    { at: 350, glyph: '@', x: 50, y: 45, enter: 'top', fx: 'squeeze' },
  ] },
  // Opens a coat lined with flaming Hype meters; one turns into a stack of bills.
  37: { ms: 2500, line: '"I know a guy."', sounds: [[1200, 'kaching']], els: [
    { at: 0, glyph: '@', x: 38, y: 45, enter: 'left' },
    { at: 300, glyph: '🧥', x: 64, y: 45, size: 1.1, enter: 'fade' },
    { at: 600, glyph: '🔥', x: 64, y: 40, size: 0.5, fx: 'flicker', out: 1200 },
    { at: 1200, glyph: '💵', x: 64, y: 40, size: 0.6, enter: 'pop' },
  ] },
  // A flask bubbles; coins drop in and come out as a glowing "×".
  38: { ms: 2500, line: '"Gold into more gold."', sounds: [[500, 'chime'], [1150, 'rise']], els: [
    { at: 0, glyph: '@', x: 46, y: 50, enter: 'pop', fx: 'pulse' },
    { at: 450, glyph: '🪙', x: 46, y: 18, size: 0.5, enter: 'top', out: 900 },
    { at: 1100, text: '×', x: 70, y: 40, size: 1.4, enter: 'pop', tone: GOLD, fx: 'pulse' },
  ] },
  // Strikes a match and lets it fall — the meter burns down to 1.0× and the ash glows into "×3".
  39: { ms: 2600, line: '"Let it burn."', sounds: [[250, 'match']], stage: [[500, 'dim'], [1400, 'undim']], els: [
    { at: 0, glyph: '@', x: 36, y: 50, enter: 'fade' },
    { at: 250, glyph: '🔥', x: 66, y: 22, size: 0.6, enter: 'top', out: 900 },
    { at: 700, text: '3.0× → 1.0×', x: 66, y: 50, tone: '#fdba74', enter: 'fade', out: 1350 },
    { at: 1350, text: '×3', x: 66, y: 50, size: 1.3, enter: 'pop', tone: '#fb923c', fx: 'pulse' },
  ] },
  // A fin circles across the screen; a contract slaps down — SIGN HERE (interest in the small print).
  40: { ms: 2600, line: '"Take it. Take it all."', sounds: [[950, 'stamp']], els: [
    { at: 0, glyph: '@', x: 50, y: 30, size: 0.8, enter: 'right', fx: 'run', out: 900 },
    { at: 900, text: 'SIGN HERE ______', x: 50, y: 48, box: true, enter: 'drop' },
    { at: 1250, text: '(+50% interest)', x: 50, y: 66, size: 0.45, tone: '#a8a29e', enter: 'fade' },
    { at: 1300, glyph: '@', x: 82, y: 30, size: 0.7, enter: 'pop' },
  ] },
  // A display case slams shut over a row of pinned portraits.
  41: { ms: 2500, line: '"Mine now."', sounds: [[900, 'clang']], els: [
    { at: 0, glyph: 'ghost', x: 24, y: 45, size: 0.7 },
    { at: 0, glyph: 'ghost', x: 40, y: 45, size: 0.7 },
    { at: 0, glyph: 'ghost', x: 56, y: 45, size: 0.7 },
    { at: 850, text: '▁▁▁▁▁▁▁', x: 40, y: 22, size: 1.2, tone: '#a5f3fc', enter: 'top' },
    { at: 1100, glyph: '@', x: 80, y: 45, enter: 'pop' },
  ] },
  // Copies notes from the portrait on their left, then puts on the same hat.
  42: { ms: 2500, line: '"Taking notes."', sounds: [[450, 'paper'], [1250, 'ding']], els: [
    { at: 0, glyph: 'ghost', x: 30, y: 48 },
    { at: 0, glyph: '🎩', x: 30, y: 26, size: 0.5 },
    { at: 0, glyph: '@', x: 64, y: 48, enter: 'right' },
    { at: 450, glyph: '📝', x: 64, y: 70, size: 0.45, fx: 'pulse', out: 1200 },
    { at: 1200, glyph: '🎩', x: 64, y: 26, size: 0.5, enter: 'drop' },
  ] },
  // A blur runs across the screen; a CENSORED bar chases them — and loses.
  43: { ms: 2300, line: '"Don\'t stop!"', sounds: [[0, 'whoosh'], [350, 'whoosh']], els: [
    { at: 0, glyph: '@', x: 50, y: 45, enter: 'left', fx: 'run', out: 1100 },
    { at: 350, text: '██ CENSORED ██', x: 50, y: 45, enter: 'left', fx: 'run', out: 1300, tone: '#e5e7eb' },
    { at: 1300, glyph: '@', x: 50, y: 45, enter: 'pop' },
  ] },
  // Legendary: the lights dim; a portrait on the rail gets one big bite out of it… delicious.
  44: { ms: 5000, line: '', sounds: [[1700, 'bite'], [2700, 'minor']], stage: [[0, 'dim'], [3600, 'undim']], els: [
    { at: 300, glyph: 'ghost', x: 50, y: 45, size: 1.2, enter: 'fade', out: 1700 },
    { at: 1700, glyph: 'ghost', x: 50, y: 45, size: 1.2, fx: 'bitten', out: 2600 },
    { at: 2600, glyph: '@', x: 50, y: 45, size: 1.2, enter: 'fade' },
    { at: 3300, text: '…delicious.', x: 50, y: 78, tone: '#fda4af', enter: 'fade' },
  ] },
  // Everything fades out except one spotlit portrait; a howl.
  45: { ms: 2600, line: '"Better alone."', sounds: [[700, 'howl']], stage: [[600, 'spot']], els: [
    { at: 0, glyph: 'ghost', x: 22, y: 45, out: 600 },
    { at: 0, glyph: 'ghost', x: 78, y: 45, out: 600 },
    { at: 0, glyph: '@', x: 50, y: 45, enter: 'fade' },
    { at: 800, glyph: '🌕', x: 78, y: 18, size: 0.5, enter: 'fade' },
  ] },
  // Pickets in with an ON STRIKE sign; flips it: UNION.
  46: { ms: 2500, line: '"Solidarity!"', sounds: [[1150, 'stamp']], els: [
    { at: 0, glyph: '@', x: 34, y: 50, enter: 'left' },
    { at: 250, text: 'ON STRIKE', x: 66, y: 40, box: true, enter: 'right', out: 1150 },
    { at: 1150, text: 'UNION', x: 66, y: 40, box: true, fx: 'flip' },
  ] },
  // An anchor drops into the last slot — a deep thud and a shake.
  47: { ms: 2400, line: '"Everybody pulled."', sounds: [[650, 'impact']], stage: [[650, 'shake']], els: [
    { at: 0, glyph: 'ghost', x: 22, y: 50, size: 0.75 },
    { at: 0, glyph: 'ghost', x: 42, y: 50, size: 0.75 },
    { at: 250, glyph: '@', x: 70, y: 50, enter: 'drop' },
  ] },
  // Their entrance plays — then plays backwards, perfectly. ("racecar")
  48: { ms: 3000, line: '', reverse: true, sounds: [[100, 'gliss'], [1600, 'gliss']], els: [
    { at: 0, glyph: '@', x: 50, y: 42, enter: 'right' },
    { at: 350, text: 'RACECAR', x: 50, y: 70, tone: GOLD, enter: 'left' },
    { at: 700, glyph: '🔄', x: 74, y: 30, size: 0.5, enter: 'pop', fx: 'spin' },
  ] },
  // Legendary: a big top rises, a spotlight, a drumroll — "LADIES AND GENTLEMEN…" — the whole rail flashes.
  49: { ms: 5000, line: '"EVERYBODY UP!"', sounds: [[1300, 'drum'], [2900, 'fanfare']], stage: [[0, 'dim'], [1300, 'spot'], [2900, 'undim'], [2900, 'flash']], els: [
    { at: 200, glyph: '🎪', x: 50, y: 42, size: 1.6, enter: 'bottom', out: 2900 },
    { at: 1500, text: 'LADIES AND GENTLEMEN…', x: 50, y: 82, tone: GOLD, enter: 'fade', out: 2900 },
    ...[16, 32, 50, 68, 84].map((x) => ({ at: 2900, glyph: 'ghost', x, y: 70, size: 0.55, fx: 'flash2' as const })),
    { at: 3100, glyph: '@', x: 50, y: 36, size: 1.2, enter: 'pop' },
  ] },
  // Darkness; two eyes open; a clock ticks twice as fast.
  50: { ms: 2600, line: '"Still awake."', sounds: [[900, 'tick'], [1100, 'tick'], [1300, 'tick'], [1500, 'tick']], stage: [[0, 'dim'], [1600, 'undim']], els: [
    { at: 400, glyph: '👀', x: 50, y: 40, size: 0.8, enter: 'fade', out: 1600 },
    { at: 850, glyph: '⏰', x: 74, y: 55, size: 0.6, enter: 'fade', fx: 'tickfast' },
    { at: 1600, glyph: '@', x: 46, y: 45, enter: 'pop' },
  ] },
  // A halo; they step in front of a falling 7 — it shatters. A candle stays lit in their slot.
  51: { ms: 2700, line: '"Go on without me."', sounds: [[1050, 'shatter'], [1300, 'bell']], els: [
    { at: 0, glyph: '@', x: 50, y: 52, enter: 'fade' },
    { at: 150, glyph: '😇', x: 50, y: 24, size: 0.5, enter: 'pop' },
    { at: 450, text: '7', x: 50, y: 12, size: 1.5, tone: '#f87171', enter: 'top', out: 1050 },
    { at: 1250, glyph: '🕯️', x: 74, y: 60, size: 0.5, enter: 'fade' },
  ] },
  // A goat wanders on; a BLAME sticker slaps on; they chew it.
  52: { ms: 2600, line: '"Baa."', sounds: [[850, 'stamp']], els: [
    { at: 0, glyph: '@', x: 50, y: 50, enter: 'left' },
    { at: 850, text: 'BLAME', x: 50, y: 32, size: 0.7, box: true, enter: 'drop', fx: 'chew' },
  ] },
};

// ---------------------------------------------------------------------------
// The player
// ---------------------------------------------------------------------------

const OFF = 70;   // % of the stage an entering element starts away
function enterFrom(e: Enter | undefined): Record<string, number> {
  switch (e) {
    case 'right':  return { x: OFF, opacity: 0 };
    case 'left':   return { x: -OFF, opacity: 0 };
    case 'top':    return { y: -OFF, opacity: 0 };
    case 'bottom': return { y: OFF, opacity: 0 };
    case 'drop':   return { y: -OFF, opacity: 1 };
    case 'pop':    return { scale: 0.2, opacity: 0 };
    case 'fade':   return { opacity: 0 };
    default:       return { opacity: 1 };
  }
}
const fxAnim = (fx: Fx | undefined): { animate: TargetAndTransition; transition: Transition } | null => {
  switch (fx) {
    case 'pulse':     return { animate: { scale: [1, 1.12, 1] }, transition: { repeat: Infinity, duration: 0.6 } };
    case 'flicker':   return { animate: { opacity: [1, 0.55, 1, 0.8, 1] }, transition: { repeat: Infinity, duration: 0.4 } };
    case 'flash2':    return { animate: { filter: ['brightness(1)', 'brightness(2.4)', 'brightness(1)', 'brightness(2.4)', 'brightness(1)'] }, transition: { duration: 0.6 } };
    case 'spin':      return { animate: { rotate: 360 }, transition: { repeat: Infinity, duration: 1.2, ease: 'linear' } };
    case 'tickfast':  return { animate: { rotate: [-12, 12, -12] }, transition: { repeat: Infinity, duration: 0.25 } };
    case 'squeeze':   return { animate: { scaleX: [0.5, 0.65, 1] }, transition: { duration: 0.6, delay: 0.25 } };
    case 'chew':      return { animate: { scale: [1, 0.9, 1, 0.8, 0.9, 0.55] }, transition: { duration: 1.2, delay: 0.5 } };
    case 'bounceOff': return { animate: { x: [0, 0, -40], y: [0, 10, -60], rotate: [0, 0, -40] }, transition: { duration: 0.8, delay: 0.2 } };
    case 'dropAway':  return { animate: { y: [0, 0, 120], rotate: [0, 0, 25], opacity: [1, 1, 0] }, transition: { duration: 1.0, delay: 0.4, times: [0, 0.4, 1] } };
    case 'flip':      return { animate: { rotateY: [90, 0] }, transition: { duration: 0.35 } };
    case 'bitten':    return { animate: { clipPath: ['circle(75% at 50% 50%)', 'polygon(0 0, 100% 0, 100% 55%, 70% 40%, 55% 62%, 35% 45%, 0 60%)'] }, transition: { duration: 0.2 } };
    case 'run':       return { animate: { x: ['-60%', '60%'] }, transition: { duration: 0.9, ease: 'easeIn' } };
    default:          return null;
  }
};

export const CrewEntrance: React.FC<{ crewId: number; onDone: () => void }> = ({ crewId, onDone }) => {
  const entrance = ENTRANCES[crewId];
  const reduce = useReducedMotion();
  const [t, setT] = useState(0);
  const doneRef = useRef(false);
  const unit = Math.min(window.innerWidth * 0.92, 460);

  // The clock: elements mount and leave as it passes their cues.
  useEffect(() => {
    if (!entrance) { onDone(); return; }
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      const now = performance.now() - start;
      setT(now);
      if (now >= entrance.ms + 250) {
        if (!doneRef.current) { doneRef.current = true; onDone(); }
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const timers = entrance.sounds.map(([at, key]) => setTimeout(() => SOUNDS[key](), at));
    return () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); };
  }, [crewId]);   // eslint-disable-line react-hooks/exhaustive-deps

  if (!entrance) return null;
  // The stage so far: dim / spot switch on, undim switches both off.
  let dimmed = false;
  let spot = false;
  for (const [at, f] of [...(entrance.stage ?? [])].sort((x, y) => x[0] - y[0])) {
    if (at > t) break;
    if (f === 'dim') dimmed = true;
    if (f === 'spot') spot = true;
    if (f === 'undim') { dimmed = false; spot = false; }
  }
  const shakeAt = (entrance.stage ?? []).find(([, f]) => f === 'shake')?.[0];
  const flashAt = (entrance.stage ?? []).find(([, f]) => f === 'flash')?.[0];
  // The Palindrome: each element leaves at the mirror of its arrival, the reverse of its entrance.
  const leaveAt = (el: El): number | undefined => (entrance.reverse ? entrance.ms - el.at - 250 : el.out);
  const live = entrance.els.map((el, i) => ({ el, i })).filter(({ el }) => el.at <= t && (leaveAt(el) === undefined || t < leaveAt(el)!));

  return createPortal(
    <div className="fixed inset-0 z-[9992] flex items-center justify-center pointer-events-none" aria-hidden="true">
      <div className="absolute inset-0 transition-colors duration-500" style={{ background: dimmed ? 'rgba(0,0,0,0.95)' : 'rgba(0,0,0,0.78)' }} />
      {spot && (
        <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 45%, rgba(255,244,214,0.18) 0, rgba(0,0,0,0.92) 34%)' }} />
      )}
      {flashAt !== undefined && t >= flashAt && t < flashAt + 220 && <div className="absolute inset-0 bg-white/40" />}
      <div
        className={['relative', shakeAt !== undefined && t >= shakeAt && t < shakeAt + 450 ? 'animate-unlock-shake' : ''].join(' ')}
        style={{ width: unit, height: unit * 0.62 }}
      >
        <AnimatePresence>
          {live.map(({ el, i }) => {
            const size = (el.size ?? 1) * unit * (el.text !== undefined ? 0.07 : 0.17);
            const from = reduce ? { opacity: 0 } : enterFrom(el.enter);
            const fx = reduce ? null : fxAnim(el.fx);
            const toPct = (v: number | undefined) => (v === undefined ? undefined : `${v}%`);
            const initial = { ...from, x: toPct(from['x'] as number | undefined) ?? '0%', y: toPct(from['y'] as number | undefined) ?? '0%' };
            return (
              <motion.div
                key={`${crewId}-${i}`}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${el.x}%`, top: `${el.y}%` }}
                initial={initial}
                animate={{ x: '0%', y: '0%', scale: 1, opacity: 1 }}
                exit={entrance.reverse ? initial : { opacity: 0, transition: { duration: 0.25 } }}
                transition={el.enter === 'drop' ? { type: 'spring', stiffness: 420, damping: 14 } : { type: 'spring', stiffness: 260, damping: 22 }}
              >
                <motion.div {...(fx ? { animate: fx.animate, transition: fx.transition } : {})}>
                  {el.glyph === 'ghost' ? (
                    <div className="rounded-sm border-2 border-white/40 bg-white/5" style={{ width: size, height: size }} />
                  ) : el.text !== undefined ? (
                    <span
                      className={['whitespace-nowrap font-pixel font-bold tracking-wide', el.box ? 'px-2 py-1 rounded-sm border-2 border-stone-900 bg-amber-50 text-stone-900 -rotate-2 inline-block' : ''].join(' ')}
                      style={{ fontSize: size, color: el.box ? undefined : (el.tone ?? '#fff'), textShadow: el.box ? undefined : '0 2px 0 #000' }}
                    >
                      {el.text}
                    </span>
                  ) : (
                    <span className="leading-none select-none" style={{ fontSize: size, filter: 'drop-shadow(0 0 10px rgba(255,255,255,0.25))' }}>
                      {el.glyph === '@' ? (CREW_EMOJI[crewId] ?? '?') : el.glyph}
                    </span>
                  )}
                </motion.div>
              </motion.div>
            );
          })}
        </AnimatePresence>
        {entrance.line !== '' && t >= entrance.ms - 1000 && (
          <motion.div
            className="absolute inset-x-0 -bottom-10 text-center font-bold uppercase text-white drop-shadow-lg"
            style={{ fontSize: unit * 0.05 }}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {entrance.line}
          </motion.div>
        )}
      </div>
    </div>,
    document.body,
  );
};

// ---------------------------------------------------------------------------
// Dev Panel preview — replays any entrance without unlocking anyone
// ---------------------------------------------------------------------------


export const EntrancePreviewHost: React.FC = () => {
  const preview = useGameStore((s) => s.entrancePreview);
  const clear   = useGameStore((s) => s.previewEntrance);
  if (preview === null) return null;
  return <CrewEntrance key={preview.key} crewId={preview.crewId} onDone={() => clear(null)} />;
};
