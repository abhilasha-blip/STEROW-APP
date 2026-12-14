import {
  formatDateTimeIst,
  formatDateTimeRelative,
  formatDuration,
  formatIndianNumber,
  formatInr,
  formatOdometer,
  formatSlotDay,
  formatSlotRange,
  relativeDayWord,
} from '../bookingDetailFormat';

/** 14 Dec 2026, 10:00 AM in Asia/Kolkata (04:30 UTC). */
const NOW = new Date('2026-12-14T04:30:00Z');

describe('formatInr (en-IN)', () => {
  it.each([
    [1800, '₹ 1,800'],
    [0, '₹ 0'],
    [450, '₹ 450'],
    [8614, '₹ 8,614'],
    [123456, '₹ 1,23,456'],
    [12345678, '₹ 1,23,45,678'],
    [99.5, '₹ 99.50'],
    [1314.255, '₹ 1,314.26'],
    [-50, '-₹ 50'],
  ])('%p → %p', (n, out) => expect(formatInr(n)).toBe(out));

  it('without the space (invoice total), and "—" for a non-number', () => {
    expect(formatInr(12508, { space: false })).toBe('₹12,508');
    expect(formatInr(Number.NaN)).toBe('—');
    expect(formatInr(Number.POSITIVE_INFINITY)).toBe('—');
  });

  it('plain grouped numbers (invoice rows)', () => {
    expect(formatIndianNumber(10600)).toBe('10,600');
    expect(formatIndianNumber(-1908)).toBe('-1,908');
    expect(formatIndianNumber(-0.001)).toBe('0');
    expect(formatIndianNumber(Number.NaN)).toBe('—');
  });
});

describe('formatOdometer', () => {
  it('Indian grouping + km; whole km; "—" when unknown', () => {
    expect(formatOdometer(40258)).toBe('40,258 km');
    expect(formatOdometer(123456.9)).toBe('1,23,456 km');
    expect(formatOdometer(0)).toBe('0 km');
    expect(formatOdometer(null)).toBe('—');
    expect(formatOdometer(undefined)).toBe('—');
    expect(formatOdometer(Number.NaN)).toBe('—');
  });
});

describe('dates (Asia/Kolkata)', () => {
  it('relative day: Today / Tomorrow, else null', () => {
    expect(relativeDayWord('2026-12-14', NOW)).toBe('Today');
    expect(relativeDayWord('2026-12-15', NOW)).toBe('Tomorrow');
    expect(relativeDayWord('2026-12-13', NOW)).toBeNull();
  });

  it('IST, not the device day: 23:30 UTC on the 13th is already the 14th in India', () => {
    expect(relativeDayWord('2026-12-14', new Date('2026-12-13T23:30:00Z'))).toBe('Today');
  });

  it('slot day and range', () => {
    expect(formatSlotDay('2026-12-15', NOW)).toBe('Tomorrow, 15 Dec 2026');
    expect(formatSlotDay('2026-12-14', NOW)).toBe('Today, 14 Dec 2026');
    expect(formatSlotDay('2026-10-28', NOW)).toBe('28 Oct 2026');
    expect(formatSlotDay('not a date', NOW)).toBe('');
    expect(formatSlotRange('14:00', '17:00')).toBe('2:00 PM – 5:00 PM');
    expect(formatSlotRange('09:30:00', null)).toBe('');
  });

  it('formatDateTimeRelative: "Today, 05:18 PM" / "Tomorrow, …" / "27 Oct 2026, 08:12 PM"', () => {
    expect(formatDateTimeRelative('2026-12-14T11:48:00Z', NOW)).toBe('Today, 05:18 PM');
    expect(formatDateTimeRelative('2026-12-14T08:48:00Z', NOW, { padHour: false })).toBe('Today, 2:18 PM');
    expect(formatDateTimeRelative('2026-12-15T03:30:00Z', NOW)).toBe('Tomorrow, 09:00 AM');
    expect(formatDateTimeRelative('2026-10-27T14:42:00Z', NOW)).toBe('27 Oct 2026, 08:12 PM');
    expect(formatDateTimeRelative('2026-12-14T06:30:00Z', NOW)).toBe('Today, 12:00 PM');
    expect(formatDateTimeRelative('garbage', NOW)).toBe('');
  });

  it('formatDateTimeIst never says Today', () => {
    expect(formatDateTimeIst('2026-12-14T11:42:00Z')).toBe('14 Dec 2026, 05:12 PM');
    expect(formatDateTimeIst('2026-10-28T18:30:00Z')).toBe('29 Oct 2026, 12:00 AM');
    expect(formatDateTimeIst('')).toBe('');
  });

  it('video duration', () => {
    expect(formatDuration(15)).toBe('0:15');
    expect(formatDuration(125)).toBe('2:05');
    expect(formatDuration(null)).toBe('');
    expect(formatDuration(-1)).toBe('');
  });
});
