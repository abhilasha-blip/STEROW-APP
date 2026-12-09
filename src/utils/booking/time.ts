import { BOOKING_TZ_OFFSET_MINUTES } from '@/constants/bookingEnums';

const pad = (n: number) => String(n).padStart(2, '0');

/** Wall-clock parts of `now` in Asia/Kolkata (UTC+05:30, no DST), whatever the device's time zone. */
export function istParts(now: Date): { date: string; minutes: number; weekday: number } {
  const ist = new Date(now.getTime() + BOOKING_TZ_OFFSET_MINUTES * 60_000);
  return {
    date: `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}`,
    minutes: ist.getUTCHours() * 60 + ist.getUTCMinutes(),
    weekday: ist.getUTCDay(),
  };
}

/** "YYYY-MM-DD" + n days (calendar arithmetic in UTC, so no DST surprises). */
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** 0 = Sunday … 6 = Saturday for a "YYYY-MM-DD". */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** "HH:MM" or "HH:MM:SS" → minutes after midnight. */
export const toMinutes = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

export const fromMinutes = (minutes: number): string => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** "13:30" → "1:30 PM" (12-hour, as the web shows slots). */
export function to12h(time: string): string {
  const total = toMinutes(time);
  const h = Math.floor(total / 60);
  const m = total % 60;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m)} ${suffix}`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

/** "2026-11-30" → "Mon 30 Nov". */
export function dateChipLabel(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${WEEKDAYS[weekdayOf(date)]} ${pad(d)} ${MONTHS[m - 1]}`;
}

/** "2026-11-30" → "30 Nov 2026". */
export function longDate(date: string): string {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  return `${pad(d)} ${MONTHS[m - 1]} ${y}`;
}

/**
 * An ISO timestamp → "01 Dec 2026, 11:30 AM" in Asia/Kolkata (bookings are made and serviced there);
 * '' when unreadable.
 */
export function istDateTime(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) {
    return '';
  }
  const { date, minutes } = istParts(new Date(t));
  return `${longDate(date)}, ${to12h(fromMinutes(minutes))}`;
}
