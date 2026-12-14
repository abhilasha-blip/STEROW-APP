import { ApiError } from '@/api/errors';
import { BOOKING_STATUSES } from '@/constants/bookingEnums';
import { CLOSED_BOOKING_STATUSES, isBookingInProcess, isOpenBookingRejection } from '@/utils/booking/openBooking';

describe('open booking rule: in process unless delivered, cancelled or rejected', () => {
  it.each(['delivered', 'cancelled', 'rejected'])('%s → closed (the vehicle can be booked)', status => {
    expect(isBookingInProcess(status)).toBe(false);
  });

  it('every other known status → in process', () => {
    const open = BOOKING_STATUSES.filter(s => !(CLOSED_BOOKING_STATUSES as readonly string[]).includes(s));
    expect(open).toEqual([
      'requested',
      'accepted',
      'picked_up',
      'at_center',
      'estimate_sent',
      'estimate_approved',
      'estimate_rejected',
      'in_service',
      'service_completed',
      'invoiced',
      'paid',
      'out_for_delivery',
    ]);
    for (const s of open) {
      expect(isBookingInProcess(s)).toBe(true);
    }
  });

  it('unknown, missing or empty statuses → in process', () => {
    expect(isBookingInProcess('on_hold')).toBe(true);
    expect(isBookingInProcess('something_new')).toBe(true);
    expect(isBookingInProcess(null)).toBe(true);
    expect(isBookingInProcess(undefined)).toBe(true);
    expect(isBookingInProcess('')).toBe(true);
  });

  it('matched like the status labels: case and separators ignored', () => {
    expect(isBookingInProcess('Delivered')).toBe(false);
    expect(isBookingInProcess(' CANCELLED ')).toBe(false);
    expect(isBookingInProcess('Picked Up')).toBe(true);
  });
});

describe('a server refusal because the vehicle already has an open booking', () => {
  const err = (code: string | undefined, message: string) => new ApiError({ kind: 'validation', code, message });
  it('unique violation (23505) or a message saying so', () => {
    expect(isOpenBookingRejection(err('23505', 'duplicate key value violates unique constraint "one_open_booking_per_vehicle"'))).toBe(true);
    expect(isOpenBookingRejection(err('P0001', 'Vehicle already has an active booking'))).toBe(true);
    expect(isOpenBookingRejection(err('P0001', 'A booking is already in process for this vehicle'))).toBe(true);
  });
  it('other failures are not', () => {
    expect(isOpenBookingRejection(err('42501', 'new row violates row-level security policy'))).toBe(false);
    expect(isOpenBookingRejection(err('23502', 'null value in column "slot_date"'))).toBe(false);
    expect(isOpenBookingRejection(err(undefined, 'Network Error'))).toBe(false);
  });
});
