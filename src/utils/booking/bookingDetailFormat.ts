import { addDays, fromMinutes, istParts, longDate, to12h } from './time';

/** Indian digit grouping of a whole number: 1234567 → "12,34,567". */
function groupIndian(int: string): string {
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return rest ? `${rest},${last3}` : last3;
}

/** A number in en-IN grouping, up to 2 decimals (only when there are any): 1314 → "1,314", 99.5 → "99.50". */
export function formatIndianNumber(amount: number): string {
  if (!Number.isFinite(amount)) {
    return '—';
  }
  const abs = Math.round(Math.abs(amount) * 100) / 100;
  const [int, dec] = String(abs).split('.');
  return `${amount < 0 && abs !== 0 ? '-' : ''}${groupIndian(int)}${dec ? `.${dec.padEnd(2, '0')}` : ''}`;
}

/**
 * Rupees as the design writes them (en-IN grouping): "₹ 1,800" (estimate rows), `{ space: false }` →
 * "₹12,508" (the invoice total). Negative → "-₹ 50"; not a number → "—".
 */
export function formatInr(amount: number, { space = true }: { space?: boolean } = {}): string {
  if (!Number.isFinite(amount)) {
    return '—';
  }
  const body = formatIndianNumber(Math.abs(amount));
  return `${amount < 0 && body !== '0' ? '-' : ''}₹${space ? ' ' : ''}${body}`;
}

/** "40,258 km" (Indian grouping: 1,23,456 km); null / not a number → "—". */
export function formatOdometer(km: number | null | undefined): string {
  return km === null || km === undefined || !Number.isFinite(km) ? '—' : `${formatIndianNumber(Math.trunc(km))} km`;
}

/** "Today" / "Tomorrow" when `date` ("YYYY-MM-DD") is that day in Asia/Kolkata, else null. */
export function relativeDayWord(date: string, now: Date = new Date()): 'Today' | 'Tomorrow' | null {
  const today = istParts(now).date;
  return date === today ? 'Today' : date === addDays(today, 1) ? 'Tomorrow' : null;
}

/** The slot day: "Tomorrow, 28 Oct 2026" / "Today, 14 Dec 2026" / "28 Oct 2026" (Asia/Kolkata). */
export function formatSlotDay(date: string, now: Date = new Date()): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(date)) {
    return '';
  }
  const word = relativeDayWord(date.slice(0, 10), now);
  return word ? `${word}, ${longDate(date)}` : longDate(date);
}

/** "2:00 PM – 5:00 PM" from "14:00" / "17:00"; '' when either is missing. */
export const formatSlotRange = (start: string | null, end: string | null) => (start && end ? `${to12h(start)} – ${to12h(end)}` : '');

/** "05:18 PM" (two-digit hour, as the logs). */
function clock(minutes: number): string {
  const t = to12h(fromMinutes(minutes));
  return t.length === 7 ? `0${t}` : t;
}

/**
 * An ISO timestamp in Asia/Kolkata: "Today, 05:18 PM" / "Tomorrow, 09:00 AM" / "27 Oct 2026, 08:12 PM";
 * `padHour: false` → "Today, 5:18 PM". '' when unreadable.
 */
export function formatDateTimeRelative(iso: string, now: Date = new Date(), { padHour = true }: { padHour?: boolean } = {}): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) {
    return '';
  }
  const { date, minutes } = istParts(new Date(t));
  return `${relativeDayWord(date, now) ?? longDate(date)}, ${padHour ? clock(minutes) : to12h(fromMinutes(minutes))}`;
}

/** "28 Oct 2026, 05:12 PM" in Asia/Kolkata (never relative: the invoice's "Issued on"). */
export function formatDateTimeIst(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) {
    return '';
  }
  const { date, minutes } = istParts(new Date(t));
  return `${longDate(date)}, ${clock(minutes)}`;
}

/** Video length: 15 → "0:15", 125 → "2:05". */
export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) {
    return '';
  }
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
