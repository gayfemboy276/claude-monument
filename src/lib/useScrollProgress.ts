// The only module that touches scrolling. Lenis smooths the native scroll,
// its scroll event drives ScrollTrigger, and GSAP's ticker is the single rAF
// clock for all of it. Everything downstream reads the damped `progress`.
import { useEffect } from 'react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { beats } from '../content';
import { clamp, damp, expoOut } from './easing';
import { anchorProgress } from './timeline';

export interface ScrollState {
  /** Raw scroll position over the beat track, 0..1. */
  target: number;
  /** `target` after damping: the source of truth for every scene value. */
  progress: number;
  /** Signed damped speed, -1..1 (1 = VELOCITY_FULL progress per second). */
  velocity: number;
}

type Listener = (s: Readonly<ScrollState>) => void;

const DAMPING = 0.08; // fraction of the gap closed per 60Hz frame; the lag is the feel
const VELOCITY_FULL = 0.5; // a flick across half the page in a second reads as max speed
const VELOCITY_DAMPING = 0.15;

const state: ScrollState = { target: 0, progress: 0, velocity: 0 };
/** Read-only view for the render loop (useFrame), which runs inside our tick. */
export const scrollState: Readonly<ScrollState> = state;
const listeners = new Set<Listener>();
let users = 0;
let teardown: (() => void) | null = null;

function start(): () => void {
  const main = document.getElementById('main');
  if (!main) throw new Error('useScrollProgress: #main not found');

  gsap.registerPlugin(ScrollTrigger);
  const lenis = new Lenis();
  lenis.on('scroll', ScrollTrigger.update);

  const trigger = ScrollTrigger.create({
    trigger: main,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (st) => {
      state.target = st.progress;
    },
  });
  // Reload mid-page: start settled, don't sweep in from 0.
  state.target = state.progress = trigger.progress;
  state.velocity = 0;

  const tick = (time: number, deltaMs: number) => {
    lenis.raf(time * 1000);
    const dt = Math.min(deltaMs, 100) / 1000; // a backgrounded tab must not teleport
    if (dt <= 0) return;
    const prev = state.progress;
    state.progress += (state.target - state.progress) * damp(DAMPING, dt);
    const v = clamp((state.progress - prev) / dt / VELOCITY_FULL, -1, 1);
    state.velocity += (v - state.velocity) * damp(VELOCITY_DAMPING, dt);
    listeners.forEach((l) => l(state));
  };
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  // Beat anchors land at the point in the track where that beat's text has
  // revealed, not at its spacer's top. Other hashes (the skip link) stay native.
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!(e.target instanceof Element)) return;
    const link = e.target.closest('a[href^="#"]');
    const id = link?.getAttribute('href')?.slice(1);
    const beat = beats.find((b) => b.id === id);
    const el = id ? document.getElementById(id) : null;
    if (!beat || !el) return;
    e.preventDefault();
    lenis.scrollTo(trigger.start + anchorProgress(beat) * (trigger.end - trigger.start), {
      duration: 1.8,
      easing: expoOut,
      onComplete: () => el.focus({ preventScroll: true }),
    });
    history.pushState(null, '', `#${beat.id}`);
  };
  document.addEventListener('click', onClick);

  document.documentElement.classList.add('ready');

  return () => {
    document.documentElement.classList.remove('ready');
    document.removeEventListener('click', onClick);
    gsap.ticker.remove(tick);
    trigger.kill();
    lenis.destroy();
  };
}

/**
 * Subscribe to the damped scroll state. `onFrame` runs once per frame after
 * damping; write styles or uniforms there, never React state. Returns nothing:
 * the state object is passed to the callback. Inert unless the page is in
 * scene mode (html.scene, set in index.html), so reduced motion gets native scroll.
 */
export function useScrollProgress(onFrame: Listener): void {
  useEffect(() => {
    if (!document.documentElement.classList.contains('scene')) return;
    if (users++ === 0) teardown = start();
    listeners.add(onFrame);
    onFrame(state);
    return () => {
      listeners.delete(onFrame);
      if (--users === 0) {
        teardown?.();
        teardown = null;
      }
    };
  }, [onFrame]);
}
