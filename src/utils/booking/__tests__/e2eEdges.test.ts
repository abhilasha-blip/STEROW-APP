/**
 * Book a Service edge cases (docs/e2e-test-report.md, BS-*): pure rules + the wizard store, no network.
 * Each test pins the CURRENT behaviour; tests named "GAP" / "BUG" document behaviour the report flags.
 */
import { CONCERN_MAX_LENGTH, PICKUP_TEXT_MIN_LENGTH } from '@/constants/bookingEnums';
import { __resetBookingWizardForTests, useBookingWizardStore } from '@/store/bookingWizardStore';
import { formatRupees, totalPrice } from '../price';
import { canContinueService, canSubmitBooking, slotStepErrors } from '../rules';
import { parseOdometer, validateOdometer } from '../odometer';
import { generateSlotDays } from '../slots';

const store = () => useBookingWizardStore.getState();
beforeEach(__resetBookingWizardForTests);

describe('BS odometer (step 1)', () => {
  it('BS-ODO-01 no previous reading: 0 is accepted (min 0) — GAP: no plausibility floor for a car with no history', () => {
    expect(validateOdometer('0', null)).toBeNull();
  });
  it('BS-ODO-02 equal to previous is valid; one below is the web error', () => {
    expect(validateOdometer('1000', 1000)).toBeNull();
    expect(validateOdometer('999', 1000)).toBe('Enter a whole reading of at least 1,000 km.');
  });
  it('BS-ODO-03 empty / spaces / negative / decimal text is refused by the validator', () => {
    for (const t of ['', '   ', '-5', '12.5', '1e3', 'abc']) {
      expect({ t, err: validateOdometer(t, 0) }).toEqual({ t, err: expect.any(String) });
    }
  });
  it('BS-ODO-04 BUG: the store strips non-digits, so a pasted "1,200.5" becomes 12005 and "-500" becomes 500 (both then pass)', () => {
    store().setOdometer('1,200.5');
    expect(store().odometer).toBe('12005');
    expect(validateOdometer(store().odometer, 1000)).toBeNull();
    store().setOdometer('-500');
    expect(store().odometer).toBe('500');
  });
  it('BS-ODO-05 GAP: no upper bound — 999,999,999 km (the 9-digit maxLength) is accepted and sent', () => {
    expect(validateOdometer('999999999', 1000)).toBeNull();
    expect(parseOdometer('999,999,999')).toBe(999999999);
  });
  it('BS-ODO-06 separators anywhere are ignored ("1,2,0,0" = 1200)', () => {
    expect(validateOdometer('1,2,0,0', 1000)).toBeNull();
  });
});

describe('BS concern (step 2)', () => {
  const concern = (concernText: string) => canContinueService({ requestType: 'concern', serviceIds: [], concernText });
  it('BS-CON-01 empty and spaces-only → Next disabled', () => {
    expect(concern('')).toBe(false);
    expect(concern('     \n  ')).toBe(false);
  });
  it('BS-CON-02 exactly 500 characters → allowed; 501 typed/pasted → stored as 500', () => {
    expect(concern('a'.repeat(CONCERN_MAX_LENGTH))).toBe(true);
    store().setConcern('a'.repeat(CONCERN_MAX_LENGTH + 1), 'text');
    expect(store().concernText).toHaveLength(CONCERN_MAX_LENGTH);
  });
  it('BS-CON-03 emoji count as 2 (UTF-16) and the 500 cut can split one — BUG: a lone surrogate is stored', () => {
    store().setConcern(`${'a'.repeat(499)}😀`, 'text');
    const t = store().concernText;
    expect(t).toHaveLength(500);
    expect(t.charCodeAt(499)).toBeGreaterThanOrEqual(0xd800); // high surrogate without its pair
    expect(t.charCodeAt(499)).toBeLessThanOrEqual(0xdbff);
  });
  it('BS-CON-04 GAP: speech appended past 500 is silently cut (no message)', () => {
    store().setConcern('a'.repeat(490), 'text');
    store().setConcern(`${store().concernText} the brakes squeal when I stop`, 'voice');
    expect(store().concernText).toHaveLength(CONCERN_MAX_LENGTH);
    expect(store().concernText.endsWith(' the brake')).toBe(true);
  });
  it('BS-CON-05 leading/trailing spaces don\'t count toward the minimum', () => {
    expect(concern('  x  ')).toBe(true);
  });
});

describe('BS custom service maths (step 2)', () => {
  const item = (price: number, discountedPrice: number | null = null) => ({ price, discountedPrice });
  it('BS-CS-01 nothing selected → Next disabled; one → enabled', () => {
    expect(canContinueService({ requestType: 'custom', serviceIds: [], concernText: '' })).toBe(false);
    expect(canContinueService({ requestType: 'custom', serviceIds: ['a'], concernText: '' })).toBe(true);
  });
  it('BS-CS-02 subtotal uses the discounted price; a discounted price of 0 makes the item free (?? not ||)', () => {
    expect(totalPrice([item(349, 299), item(1299), item(499, 0)])).toBe(1598);
  });
  it('BS-CS-03 a price of 0 → "₹0"', () => {
    expect(formatRupees(totalPrice([item(0)]))).toBe('₹0');
  });
  it('BS-CS-04 rounding: paise are kept to 2 places, float noise removed', () => {
    expect(formatRupees(0.1 + 0.2)).toBe('₹0.30');
    expect(formatRupees(totalPrice([item(99.99), item(0.01)]))).toBe('₹100');
    expect(formatRupees(1234.5)).toBe('₹1,234.50');
  });
  it('BS-CS-05 Indian grouping for large totals', () => {
    expect(formatRupees(10000000)).toBe('₹1,00,00,000');
  });
  it('BS-CS-06 GAP: a negative price from the backend is shown as "₹-1,234" (no guard)', () => {
    expect(formatRupees(-1234)).toBe('₹-1,234');
  });
});

describe('BS slots (step 4)', () => {
  const weekdays = { hours: [1, 2, 3, 4, 5, 6].map(d => ({ dayOfWeek: d, from: '09:30', to: '12:30' })), holidays: [] };
  /** IST = UTC+5:30. */
  const ist = (iso: string) => new Date(`${iso}+05:30`);

  it('BS-SL-01 today past the last slot → today is left out', () => {
    const days = generateSlotDays(weekdays, ist('2026-11-30T11:31:00'), 2);
    expect(days.map(d => d.date)).toEqual(['2026-12-01']);
  });
  it('BS-SL-02 GAP: no lead time — a slot starting in 1 minute is still offered', () => {
    const days = generateSlotDays(weekdays, ist('2026-11-30T11:29:00'), 1);
    expect(days[0].slots.map(s => s.start)).toEqual(['11:30']);
  });
  it('BS-SL-03 closed day (no hours) and holidays are skipped', () => {
    // 2026-12-06 is a Sunday (no hours); 2026-12-01 is a holiday.
    const days = generateSlotDays({ ...weekdays, holidays: ['2026-12-01'] }, ist('2026-11-30T13:00:00'), 7);
    expect(days.map(d => d.date)).toEqual(['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
  });
  it('BS-SL-04 midnight IST: 23:59 on the 30th vs 00:00 on the 1st', () => {
    expect(generateSlotDays(weekdays, ist('2026-11-30T23:59:00'), 1)).toEqual([]);
    expect(generateSlotDays(weekdays, ist('2026-12-01T00:00:00'), 1).map(d => d.date)).toEqual(['2026-12-01']);
  });
  it('BS-SL-05 a US DST change on the device does not move IST slots', () => {
    // 2026-03-08 02:00 America/New_York springs forward; slot generation only reads the UTC instant.
    const days = generateSlotDays(weekdays, new Date('2026-03-08T07:30:00Z'), 2);
    expect(days.map(d => d.date)).toEqual(['2026-03-09']); // Sun 8 Mar is closed; Mon 9 Mar opens
  });
  it('BS-SL-06 BUG (rules level): a slot that has already started still passes the Submit rule (no time check at submit)', () => {
    const v = { ...store(), slotDate: '2020-01-01', slotStart: '09:30', slotEnd: '10:30', logisticsMode: 'self' as const };
    expect(canSubmitBooking(v)).toBe(true);
  });
});

describe('BS pickup / drop (step 4)', () => {
  const base = () => ({ ...store(), slotDate: '2026-12-01', slotStart: '09:30', slotEnd: '10:30' });
  it(`BS-PD-01 address under ${PICKUP_TEXT_MIN_LENGTH} chars, or spaces only → pickupText error`, () => {
    expect(slotStepErrors({ ...base(), logisticsMode: 'pickup', pickup: { ...base().pickup, text: 'abcd', phone: '9000000001' } }).pickupText).toBe(true);
    expect(slotStepErrors({ ...base(), logisticsMode: 'pickup', pickup: { ...base().pickup, text: '          ', phone: '9000000001' } }).pickupText).toBe(true);
  });
  it('BS-PD-02 phone: 9 digits / letters refused; GAP: "0000000000" and "1234567890" are accepted', () => {
    const e = (phone: string) => slotStepErrors({ ...base(), logisticsMode: 'pickup', pickup: { ...base().pickup, text: 'Kondapur, Hyderabad', phone } }).pickupPhone;
    expect(e('987654321')).toBe(true);
    expect(e('98765abcde')).toBe(true);
    expect(e('0000000000')).toBeUndefined();
    expect(e('1234567890')).toBeUndefined();
  });
  it('BS-PD-03 GAP: no maximum address length (a 5,000-char address passes)', () => {
    const v = { ...base(), logisticsMode: 'pickup' as const, pickup: { ...base().pickup, text: 'x'.repeat(5000), phone: '9000000001' } };
    expect(canSubmitBooking(v)).toBe(true);
  });
  it('BS-PD-04 drop "same as pickup" needs a pickup leg; drop-only mode ignores it', () => {
    const drop = { ...base().drop, sameAsPickup: true, text: '', phone: '9000000001' };
    expect(slotStepErrors({ ...base(), logisticsMode: 'drop', drop }).dropText).toBe(true);
  });
  it('BS-PD-05 "confirm later" in drop-only mode still needs a valid phone', () => {
    const drop = { ...base().drop, confirmLater: true, phone: '' };
    expect(slotStepErrors({ ...base(), logisticsMode: 'drop', drop }).dropPhone).toBe(true);
  });
});
