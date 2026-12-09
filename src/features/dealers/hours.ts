import { strings } from '@/constants/strings';
import { dayMatches, type BranchSchedule } from '@/utils/booking/slots';
import { addDays, istParts, longDate, to12h, toMinutes, weekdayOf } from '@/utils/booking/time';

const t = strings.dealers;

export type DayHours = { weekday: number; day: string; hours: string | null };
export type OpenStatus = { open: boolean; today: string | null; holiday: boolean };

const windowsOf = (s: BranchSchedule, weekday: number) =>
  s.hours.filter(h => dayMatches(h.dayOfWeek, weekday)).sort((a, b) => toMinutes(a.from) - toMinutes(b.from));

const label = (s: BranchSchedule, weekday: number) => {
  const w = windowsOf(s, weekday);
  return w.length ? w.map(h => `${to12h(h.from)} - ${to12h(h.to)}`).join(', ') : null;
};

/** Open now (Asia/Kolkata), today's hours, and whether today is a holiday (holidays close the day). */
export function openStatus(s: BranchSchedule, now: Date): OpenStatus {
  const { date, minutes, weekday } = istParts(now);
  const holiday = s.holidays.includes(date);
  const today = holiday ? null : label(s, weekday);
  const open = !holiday && windowsOf(s, weekday).some(h => minutes >= toMinutes(h.from) && minutes < toMinutes(h.to));
  return { open, today, holiday };
}

/** Monday → Sunday; `hours` null = closed that day. */
export function weeklyHours(s: BranchSchedule): DayHours[] {
  return [1, 2, 3, 4, 5, 6, 0].map(weekday => ({ weekday, day: t.weekdays[weekday], hours: label(s, weekday) }));
}

/** Holidays from today for `days` days, as "01 Dec 2026". */
export function upcomingHolidays(s: BranchSchedule, now: Date, days = 60): string[] {
  const today = istParts(now).date;
  const last = addDays(today, days);
  return [...new Set(s.holidays)]
    .filter(d => d >= today && d <= last)
    .sort()
    .map(d => longDate(d));
}

export const istWeekday = (now: Date) => weekdayOf(istParts(now).date);
