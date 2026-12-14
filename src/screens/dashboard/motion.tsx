import React, { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

/**
 * Dashboard motion: every loop on the dashboard goes through `useLoop`, which runs on the UI thread
 * (Reanimated shared values; no JS timers, no per-frame setState) and only while `running`:
 * the dashboard is focused AND the app is active AND the OS "reduce motion" setting is off.
 * Blur / background / unmount cancel every loop (cancelAnimation) and park it at its rest value;
 * focus / foreground start it again from the top, so a loop is never left stopped or half-run.
 */
type Motion = {
  running: boolean;
  reduced: boolean;
  /** Whether entrances (fade + rise on mount) may play here: only on the first dashboard of the launch. */
  entrance: boolean;
};

/** Outside a MotionProvider (isolated component tests): static, like reduce motion. */
const MotionContext = createContext<Motion>({ running: false, reduced: true, entrance: false });

export const useMotion = () => useContext(MotionContext);

/**
 * The entrance plays once per app launch: on the first dashboard mount. In memory only (never persisted),
 * so a cold start plays it again; set once that dashboard loses focus or unmounts, after which no screen
 * (dashboard remounts, tab switches, focus, back navigation, the loyalty / dealer screens) replays it.
 */
let launchEntrancePlayed = false;
export const markLaunchEntrancePlayed = () => {
  launchEntrancePlayed = true;
};
/** Tests only: a fresh "app launch". */
export const resetLaunchEntranceForTests = () => {
  launchEntrancePlayed = false;
};

type ProviderProps = {
  focused: boolean;
  /**
   * 'launch' (the dashboard): entrances play if this is the launch's first dashboard. 'none' (default):
   * content is shown in place at once.
   */
  entrance?: 'launch' | 'none';
  children: ReactNode;
};

export function MotionProvider({ focused, entrance: mode = 'none', children }: ProviderProps) {
  const reduced = useReducedMotion();
  const [appActive, setAppActive] = useState(AppState.currentState !== 'background');
  // Decided at mount: this provider is the launch's first dashboard or not.
  const [entrance] = useState(() => mode === 'launch' && !launchEntrancePlayed);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s: AppStateStatus) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (entrance && !focused) {
      markLaunchEntrancePlayed();
    }
  }, [entrance, focused]);
  useEffect(
    () => () => {
      if (entrance) {
        markLaunchEntrancePlayed();
      }
    },
    [entrance],
  );
  const value = useMemo(
    () => ({ running: focused && appActive && !reduced, reduced, entrance }),
    [focused, appActive, reduced, entrance],
  );
  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

export const EASE_OUT = Easing.out(Easing.cubic);
export const EASE_IN_OUT = Easing.inOut(Easing.quad);
export const LINEAR = Easing.linear;

type LoopOptions = {
  /** Start offset (staggers loop starts so native work doesn't spike together). */
  delay?: number;
  /** Ping-pong 0→1→0 instead of 0→1, 0→1. */
  reverse?: boolean;
  easing?: typeof LINEAR;
  /** The value shown while not running (reduce motion: the final static state). */
  rest?: number;
};

/** A 0→1 progress that repeats forever while the dashboard's motion is running. */
export function useLoop(
  duration: number,
  { delay = 0, reverse = false, easing = LINEAR, rest = 0 }: LoopOptions = {},
): SharedValue<number> {
  const { running } = useMotion();
  const p = useSharedValue(rest);
  useEffect(() => {
    cancelAnimation(p);
    if (!running) {
      p.value = rest;
      return;
    }
    p.value = 0;
    p.value = withDelay(delay, withRepeat(withTiming(1, { duration, easing }), -1, reverse));
    return () => cancelAnimation(p);
  }, [running, duration, delay, reverse, easing, rest, p]);
  return p;
}

export const ENTRANCE_MS = 600;
const RISE = 14;

/**
 * Fade + rise 14pt on mount (600ms after `delay`), only on the launch's first dashboard (see
 * MotionProvider). Anywhere else, and under reduce motion: shown in place at once.
 */
export function useEntrance(delay: number) {
  const { reduced, entrance } = useMotion();
  const still = reduced || !entrance;
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    v.value = still ? 1 : withDelay(delay, withTiming(1, { duration: ENTRANCE_MS, easing: EASE_OUT }));
    // Mount only: a later focus doesn't replay the entrance. (Reduce motion switched on mid-way still
    // snaps to the end below.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (reduced) {
      cancelAnimation(v);
      v.value = 1;
    }
  }, [reduced, v]);
  return useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * RISE }] }));
}

/** Entrance start times (ms): hero first, then the content top to bottom. */
export const STAGGER = {
  header: 0,
  welcome: 100,
  car: 200,
  profile: 300,
  tiles: 360,
  tileStep: 60,
  banner: 760,
  quickLinks: 860,
  promos: 960,
} as const;
