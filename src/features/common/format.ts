/** Formatting for the loyalty / dealer screens. */

/** 1350 → "1,350"; 123456 → "123,456" (groups of three, as the design). */
export const formatNumber = (n: number) => Math.trunc(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** +180 / −180 (a real minus sign reads better, the screen reader still says "minus"). */
export const formatSigned = (n: number) => (n > 0 ? `+${formatNumber(n)}` : n < 0 ? `-${formatNumber(-n)}` : '0');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-11-24" or an ISO timestamp → "24 Nov 2026" (calendar date as written, no timezone shift). */
export function formatDay(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) {
    return value;
  }
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? ''} ${m[1]}`.trim();
}

/** "Rajesh Kumar" → "RK"; "charan" → "C"; "" → "?". */
export function initials(name: string, max = 2): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, max).map(p => p[0]!.toUpperCase());
  return letters.join('') || '?';
}

/** "+91 70754 40018" style: 10-digit Indian numbers get the +91 prefix and a 5/5 split. */
export function formatPhone(raw: string | null | undefined): string {
  if (!raw) {
    return '';
  }
  const d = raw.replace(/\D/g, '');
  const national = d.length === 12 && d.startsWith('91') ? d.slice(2) : d;
  return national.length === 10 ? `+91 ${national.slice(0, 5)} ${national.slice(5)}` : raw;
}

/** One decimal for ratings: 4.6. */
export const formatRating = (avg: number) => (Math.round(avg * 10) / 10).toFixed(1);

/** "2 weeks ago" etc. (relative to `now`). */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) {
    return '';
  }
  const s = Math.max(0, (now.getTime() - t) / 1000);
  const steps: [number, string][] = [
    [60, 'second'],
    [60, 'minute'],
    [24, 'hour'],
    [7, 'day'],
    [4.35, 'week'],
    [12, 'month'],
    [Infinity, 'year'],
  ];
  let v = s;
  for (const [size, unit] of steps) {
    if (v < size) {
      const n = Math.max(1, Math.floor(v));
      return unit === 'second' ? 'just now' : `${n} ${unit}${n === 1 ? '' : 's'} ago`;
    }
    v /= size;
  }
  return '';
}
