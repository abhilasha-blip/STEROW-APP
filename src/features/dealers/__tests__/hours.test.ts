import { openStatus, upcomingHolidays, weeklyHours } from '../hours';

const schedule = {
  hours: [1, 2, 3, 4, 5, 6].map(d => ({ dayOfWeek: d, from: '09:00', to: '19:00' })),
  holidays: ['2026-12-25', '2027-06-01'],
};
/** A UTC instant for an IST wall-clock time (IST = UTC+5:30). */
const ist = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);

describe('dealer hours (Asia/Kolkata)', () => {
  it('open inside the window, closed before / after it', () => {
    expect(openStatus(schedule, ist('2026-12-07', '10:00'))).toEqual({ open: true, today: '9:00 AM - 7:00 PM', holiday: false }); // Monday
    expect(openStatus(schedule, ist('2026-12-07', '08:59')).open).toBe(false);
    expect(openStatus(schedule, ist('2026-12-07', '19:00')).open).toBe(false);
  });

  it('a day without hours is closed (today = null)', () => {
    expect(openStatus(schedule, ist('2026-12-06', '12:00'))).toEqual({ open: false, today: null, holiday: false }); // Sunday
  });

  it('a holiday closes the day', () => {
    expect(openStatus(schedule, ist('2026-12-25', '12:00'))).toEqual({ open: false, today: null, holiday: true });
  });

  it('weekly hours Monday → Sunday; Sunday closed (accepts 0 or 7 for Sunday)', () => {
    const week = weeklyHours(schedule);
    expect(week.map(d => d.day)).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
    expect(week[6].hours).toBeNull();
    expect(weeklyHours({ hours: [{ dayOfWeek: 7, from: '10:00', to: '13:00' }], holidays: [] })[6].hours).toBe('10:00 AM - 1:00 PM');
  });

  it('upcoming holidays within 60 days', () => {
    expect(upcomingHolidays(schedule, ist('2026-12-09', '10:00'))).toEqual(['25 Dec 2026']);
  });
});
