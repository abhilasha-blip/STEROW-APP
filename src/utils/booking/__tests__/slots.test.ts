import { cutWindow, dayMatches, generateSlotDays, holidayDate, type BranchSchedule } from '@/utils/booking/slots';
import { dateChipLabel, istParts, to12h } from '@/utils/booking/time';

/** An instant given as Asia/Kolkata wall time (UTC+05:30). */
const ist = (iso: string) => new Date(`${iso}+05:30`);

/** The capture: 1 = Monday 09:30–12:30, 2 = Tuesday 12:30–14:30. */
const CAPTURED: BranchSchedule = {
  hours: [
    { dayOfWeek: 1, from: '09:30', to: '12:30' },
    { dayOfWeek: 2, from: '12:30', to: '14:30' },
  ],
  holidays: [],
};

describe('cutWindow: hours → 1-hour slots', () => {
  it('09:30–12:30 → 9:30–10:30, 10:30–11:30, 11:30–12:30 (the web\'s Monday)', () => {
    expect(cutWindow('09:30', '12:30')).toEqual([
      { start: '09:30', end: '10:30', label: '9:30 AM – 10:30 AM' },
      { start: '10:30', end: '11:30', label: '10:30 AM – 11:30 AM' },
      { start: '11:30', end: '12:30', label: '11:30 AM – 12:30 PM' },
    ]);
  });
  it('12:30–14:30 → 12:30–1:30 PM, 1:30–2:30 PM; a remainder under an hour is dropped', () => {
    expect(cutWindow('12:30', '14:30').map(s => s.label)).toEqual(['12:30 PM – 1:30 PM', '1:30 PM – 2:30 PM']);
    expect(cutWindow('09:00', '10:45').map(s => s.start)).toEqual(['09:00']);
    expect(cutWindow('10:00', '10:00')).toEqual([]);
  });
});

describe('generateSlotDays', () => {
  it('reproduces the capture: from Sat 28 Nov → Mon 30 Nov (3 slots), Tue 01 Dec (2 slots), nothing else', () => {
    const days = generateSlotDays(CAPTURED, ist('2026-11-28T10:00:00'));
    expect(days.map(d => [d.date, d.label, d.slots.length])).toEqual([
      ['2026-11-30', 'Mon 30 Nov', 3],
      ['2026-12-01', 'Tue 01 Dec', 2],
    ]);
    expect(days[1].slots[0]).toEqual({ start: '12:30', end: '13:30', label: '12:30 PM – 1:30 PM' });
  });

  it('horizon: 7 days from today (today included)', () => {
    const everyDay: BranchSchedule = { hours: [0, 1, 2, 3, 4, 5, 6].map(d => ({ dayOfWeek: d, from: '10:00', to: '11:00' })), holidays: [] };
    const days = generateSlotDays(everyDay, ist('2026-11-30T06:00:00'));
    expect(days.map(d => d.date)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  });

  it('skips holidays', () => {
    const days = generateSlotDays({ ...CAPTURED, holidays: ['2026-11-30'] }, ist('2026-11-28T10:00:00'));
    expect(days.map(d => d.date)).toEqual(['2026-12-01']);
  });

  it("today: slots that have started are dropped; a day with none left is left out", () => {
    expect(generateSlotDays(CAPTURED, ist('2026-11-30T10:00:00'))[0].slots.map(s => s.start)).toEqual(['10:30', '11:30']);
    expect(generateSlotDays(CAPTURED, ist('2026-11-30T10:30:00'))[0].slots.map(s => s.start)).toEqual(['11:30']);
    expect(generateSlotDays(CAPTURED, ist('2026-11-30T11:45:00'))[0].date).toBe('2026-12-01');
  });

  it('Sunday may be 0 or 7', () => {
    for (const sunday of [0, 7]) {
      const days = generateSlotDays({ hours: [{ dayOfWeek: sunday, from: '10:00', to: '12:00' }], holidays: [] }, ist('2026-11-30T08:00:00'));
      expect(days.map(d => d.label)).toEqual(['Sun 06 Dec']);
    }
    expect(dayMatches(7, 0)).toBe(true);
    expect(dayMatches(0, 0)).toBe(true);
    expect(dayMatches(1, 1)).toBe(true);
    expect(dayMatches(7, 6)).toBe(false);
  });

  it('uses Asia/Kolkata whatever the device zone: 20:00 UTC Sunday is already Monday 01:30 in India', () => {
    expect(istParts(new Date('2026-11-29T20:00:00Z'))).toEqual({ date: '2026-11-30', minutes: 90, weekday: 1 });
    const days = generateSlotDays(CAPTURED, new Date('2026-11-29T20:00:00Z'));
    expect(days[0]).toMatchObject({ date: '2026-11-30', label: 'Mon 30 Nov' });
    expect(days[0].slots).toHaveLength(3);
  });

  it('several windows on one day are merged in time order', () => {
    const split: BranchSchedule = {
      hours: [
        { dayOfWeek: 1, from: '14:00', to: '16:00' },
        { dayOfWeek: 1, from: '09:00', to: '11:00' },
      ],
      holidays: [],
    };
    expect(generateSlotDays(split, ist('2026-11-29T08:00:00'))[0].slots.map(s => s.start)).toEqual(['09:00', '10:00', '14:00', '15:00']);
  });
});

describe('helpers', () => {
  it('12-hour labels and date chips', () => {
    expect(to12h('00:30')).toBe('12:30 AM');
    expect(to12h('12:00')).toBe('12:00 PM');
    expect(to12h('13:30:00')).toBe('1:30 PM');
    expect(dateChipLabel('2026-11-30')).toBe('Mon 30 Nov');
  });
  it('holiday entries: dates or rows with a date', () => {
    expect(holidayDate('2026-12-25')).toBe('2026-12-25');
    expect(holidayDate({ holiday_date: '2026-12-25T00:00:00' })).toBe('2026-12-25');
    expect(holidayDate({ date: '2026-01-26' })).toBe('2026-01-26');
    expect(holidayDate({ name: 'X' })).toBeNull();
    expect(holidayDate(42)).toBeNull();
  });
});
