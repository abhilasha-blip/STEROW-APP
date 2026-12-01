import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

/**
 * The local calendar day ("2026-12-01"), for values that depend on today's date (profile completion:
 * expired documents). Components using it re-render when the day changes: at local midnight while the
 * app is open, when the app comes back to the foreground, and when a screen calls recheckLocalDay() on
 * focus. Device time: the app has no server clock, and the device clock can be changed by the user.
 */
const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

let current = dayKey(new Date());
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;
let appStateSub: { remove: () => void } | null = null;

/** At most an hour between checks, so a clock change or a missed timer is caught within the hour. */
const MAX_WAIT_MS = 60 * 60_000;

function msToNextMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return Math.max(1000, Math.min(next.getTime() - now.getTime(), MAX_WAIT_MS));
}

function schedule() {
  if (timer) {
    clearTimeout(timer);
  }
  timer = setTimeout(() => {
    timer = null;
    recheckLocalDay();
  }, msToNextMidnight(new Date()));
}

/** Re-reads the date; notifies subscribers if the day changed. Safe to call any time. */
export function recheckLocalDay(): void {
  const next = dayKey(new Date());
  if (listeners.size) {
    schedule();
  }
  if (next !== current) {
    current = next;
    listeners.forEach(l => l());
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        recheckLocalDay();
      }
    });
    schedule();
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      appStateSub?.remove();
      appStateSub = null;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }
  };
}

const getSnapshot = () => current;

export function useLocalDay(): string {
  const day = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  // The first render may follow a long background (or a test clock change) before any event: re-read.
  useEffect(recheckLocalDay, []);
  return day;
}
