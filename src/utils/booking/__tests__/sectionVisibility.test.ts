import { BOOKING_STATUSES } from '@/constants/bookingEnums';
import { BOOKING_DETAIL_SECTIONS, type BookingDetailSectionKey } from '@/types/bookingDetail';
import { statusToSectionVisibility } from '../sectionVisibility';

const shown = (status: string | null | undefined) => {
  const v = statusToSectionVisibility(status);
  return BOOKING_DETAIL_SECTIONS.filter(k => v[k] === 'content');
};

describe('statusToSectionVisibility', () => {
  it('every known status maps every section (overview, services, pickup / drop and logs always have content)', () => {
    for (const status of BOOKING_STATUSES) {
      const v = statusToSectionVisibility(status);
      expect(Object.keys(v).sort()).toEqual([...BOOKING_DETAIL_SECTIONS].sort());
      for (const k of ['overview', 'services', 'pickupDrop', 'logs'] as BookingDetailSectionKey[]) {
        expect(v[k]).toBe('content');
      }
    }
  });

  it.each<[string, BookingDetailSectionKey[]]>([
    ['requested', ['overview', 'services', 'pickupDrop', 'logs']],
    ['accepted', ['overview', 'services', 'pickupDrop', 'logs']],
    ['picked_up', ['overview', 'services', 'pickupDrop', 'inspections', 'logs']],
    ['estimate_sent', ['overview', 'services', 'estimations', 'pickupDrop', 'inspections', 'logs']],
    ['estimate_rejected', ['overview', 'services', 'estimations', 'pickupDrop', 'inspections', 'logs']],
    ['in_service', ['overview', 'services', 'estimations', 'pickupDrop', 'inspections', 'track', 'gallery', 'logs']],
    ['service_completed', ['overview', 'services', 'estimations', 'pickupDrop', 'inspections', 'track', 'gallery', 'logs']],
    ['paid', [...BOOKING_DETAIL_SECTIONS]],
    ['delivered', [...BOOKING_DETAIL_SECTIONS]],
    ['cancelled', ['overview', 'services', 'pickupDrop', 'logs']],
    ['rejected', ['overview', 'services', 'pickupDrop', 'logs']],
  ])('%s', (status, expected) => expect(shown(status)).toEqual(expected));

  it('matches like statusLabel: case, spaces and dashes ignored', () => {
    expect(shown('In Service')).toEqual(shown('in_service'));
    expect(shown(' ESTIMATE-SENT ')).toEqual(shown('estimate_sent'));
  });

  it('unknown / missing status: empty states everywhere but the overview, never a crash', () => {
    for (const status of ['on_hold', '', null, undefined, '???']) {
      expect(shown(status)).toEqual(['overview']);
    }
  });
});
