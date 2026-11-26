import { z } from 'zod';
import { BookingLabelRow, BookingLogisticsRow, BookingPackageRow, BookingRow, CentreRow, PackageRow, StatusHistoryRow } from '@/api/schemas/booking';
import { statusLabel } from '@/utils/booking/status';

/** The redacted responses of the approved live booking (scripts/booking-live.ts, 2026-11-26). */
const live = require('../../../docs/api/examples/booking.live-book.json');
const check = require('../../../docs/api/examples/booking.live-check.json');

describe('booking schemas accept the live backend rows', () => {
  it('service_bookings row, items, legs, status history, labels', () => {
    const v = live.verify;
    expect(BookingRow.parse(v.row)).toMatchObject({ booking_no: 'BK-048183B3', status: 'requested', logistics_mode: 'both', payment_preference: 'cod' });
    expect(z.array(BookingPackageRow).parse(v.items)).toHaveLength(1);
    const legs = z.array(BookingLogisticsRow).parse(v.legs);
    expect(legs.map(l => [l.leg, l.confirm_later, l.status])).toEqual([
      ['drop', true, 'pending'],
      ['pickup', false, 'pending'],
    ]);
    expect(statusLabel(legs[0].status)).toBe('Pending');
    expect(z.array(StatusHistoryRow).parse(v.statusHistory)[0]).toMatchObject({ from_status: null, to_status: 'requested', note: 'Booking created' });
    expect(z.array(BookingLabelRow).parse(v.labels)[0]).toMatchObject({ vehicle_number: 'TEST0001', center_name: 'Kun Hyundai Service Centre' });
    expect(v.customerIdIsMe).toBe(true);
  });

  it('the check: centres and packages', () => {
    const centres = z.array(CentreRow.partial({ branch_id: true, vendor_id: true })).parse(check.centres);
    expect(centres[0]).toMatchObject({ vname: 'Kun Hyundai Service Centre', latitude: null, longitude: null });
    expect(z.array(PackageRow.partial({ id: true, service_names: true })).parse(check.packages).map(p => p.name)).toContain('Basic Service');
  });
});
