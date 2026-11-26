import { useEffect, useState } from 'react';
import { ACCEPT_WINDOW_MINUTES } from '@/constants/bookingEnums';

/**
 * The web's client-side "Waiting for the center to accept · 9:03": created_at + 10 minutes. Returns "m:ss"
 * while running, null once over (or for an unparsable date). `now` is injectable (tests).
 */
export function remainingLabel(createdAt: string, now: number): string | null {
  const end = Date.parse(createdAt) + ACCEPT_WINDOW_MINUTES * 60_000;
  const left = Math.floor((end - now) / 1000);
  if (!Number.isFinite(left) || left <= 0) {
    return null;
  }
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

export function useAcceptCountdown(createdAt: string | null, active: boolean): string | null {
  const [now, setNow] = useState(() => Date.now());
  const label = createdAt && active ? remainingLabel(createdAt, now) : null;
  useEffect(() => {
    if (!label) {
      return;
    }
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [label]);
  return label;
}
