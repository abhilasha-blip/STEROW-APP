import { BOOKING_HORIZON_DAYS, SLOT_MINUTES } from '@/constants/bookingEnums';
import { addDays, dateChipLabel, fromMinutes, istParts, toMinutes, to12h, weekdayOf } from './time';

export type ScheduleHours = { dayOfWeek: number; from: string; to: string };
export type BranchSchedule = { hours: ScheduleHours[]; holidays: string[] };
export type Slot = { start: string; end: string; label: string };
export type SlotDay = { date: string; label: string; slots: Slot[] };

/**
 * Does a schedule row's `day_of_week` mean this JS weekday (0 = Sunday)? The capture had 1 = Monday; Sunday
 * is accepted as 0 or 7 (TODO(backend) in bookingEnums).
 */
export const dayMatches = (dayOfWeek: number, jsWeekday: number) =>
  dayOfWeek === jsWeekday || (jsWeekday === 0 && dayOfWeek === 7);

/** One hours window cut into SLOT_MINUTES slots (a remainder shorter than a slot is dropped). */
export function cutWindow(from: string, to: string, slotMinutes = SLOT_MINUTES): Slot[] {
  const out: Slot[] = [];
  for (let s = toMinutes(from); s + slotMinutes <= toMinutes(to); s += slotMinutes) {
    const start = fromMinutes(s);
    const end = fromMinutes(s + slotMinutes);
    out.push({ start, end, label: `${to12h(start)} – ${to12h(end)}` });
  }
  return out;
}

/**
 * The bookable days, as the web builds them on the device: the next `horizonDays` days from today in
 * Asia/Kolkata; holidays skipped; each day's hours (matched by day_of_week) cut into 1-hour slots; today's
 * slots that have already started dropped; days without slots left out.
 */
export function generateSlotDays(schedule: BranchSchedule, now: Date, horizonDays = BOOKING_HORIZON_DAYS): SlotDay[] {
  const today = istParts(now);
  const holidays = new Set(schedule.holidays);
  const days: SlotDay[] = [];
  for (let i = 0; i < horizonDays; i++) {
    const date = addDays(today.date, i);
    if (holidays.has(date)) {
      continue;
    }
    const weekday = weekdayOf(date);
    const slots = schedule.hours
      .filter(h => dayMatches(h.dayOfWeek, weekday))
      .sort((a, b) => toMinutes(a.from) - toMinutes(b.from))
      .flatMap(h => cutWindow(h.from, h.to))
      .filter(s => i > 0 || toMinutes(s.start) > today.minutes);
    if (slots.length) {
      days.push({ date, label: dateChipLabel(date), slots });
    }
  }
  return days;
}

/** A holiday entry → "YYYY-MM-DD" (strings, or rows with a date-like field; the capture only saw `[]`). */
export function holidayDate(entry: unknown): string | null {
  const pick = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
  if (typeof entry === 'string') {
    return pick(entry);
  }
  if (entry && typeof entry === 'object') {
    const o = entry as Record<string, unknown>;
    return pick(o.holiday_date) ?? pick(o.date) ?? pick(o.day) ?? null;
  }
  return null;
}
