import { useMemo } from 'react';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { BOOKING_DETAIL_PREVIEW, bookingDetailScenario } from '@/config/bookingDetail';
import { STATUS_REQUESTED } from '@/constants/bookingEnums';
import { queryKeys } from '@/hooks/api/queryKeys';
import { buildBookingDetailFixture } from '@/mocks/bookingDetailMock';
import type { BookingDetail, BookingListItem, BookingPage } from '@/services/bookingTypes';
import { useAuthStore } from '@/store/auth.store';
import type { BookingDetailHeader, BookingDetailSections } from '@/types/bookingDetail';
import { statusToSectionVisibility } from '@/utils/booking/sectionVisibility';
import { statusKey } from '@/utils/booking/status';

export type BookingDetailSectionsResult = {
  data: BookingDetailSections;
  /** True while the sections come from the fixtures (BOOKING_DETAIL_PREVIEW). */
  isPreview: boolean;
};

/**
 * The booking the My Bookings list (or the old detail screen) already loaded, read from the query cache
 * only: no request is made. null when it isn't cached (e.g. a cold deep link, the QA launches).
 */
function useCachedBooking(bookingId: string): { item: BookingListItem; odometer: number | null } | null {
  const qc = useQueryClient();
  const uid = useAuthStore(s => s.user?.id) ?? '';
  const detail = qc.getQueryData<BookingDetail>(queryKeys.bookingDetail(uid, bookingId));
  if (detail) {
    return { item: detail, odometer: detail.odometer };
  }
  for (const [, pages] of qc.getQueriesData<InfiniteData<BookingPage>>({ queryKey: queryKeys.myBookings(uid) })) {
    const item = pages?.pages?.flatMap(p => p.items ?? []).find(b => b.id === bookingId);
    if (item) {
      return { item, odometer: null };
    }
  }
  return null;
}

/**
 * Everything Booking Details shows, one source for every section. UI phase (BOOKING_DETAIL_PREVIEW): the
 * fixture scenario (src/mocks/bookingDetailMock.ts); the header uses the real booking number, status and
 * vehicle when My Bookings already has them cached. Sections the status doesn't show yet
 * (statusToSectionVisibility) come back null, so each shows its empty state.
 * Next phase: read the booking_* tables through a service here; the components stay as they are.
 */
export function useBookingDetailSections(bookingId: string, now?: Date): BookingDetailSectionsResult {
  const cached = useCachedBooking(bookingId);
  const cachedItem = cached?.item ?? null;
  const cachedOdometer = cached?.odometer ?? null;
  const scenario = bookingDetailScenario();
  const nowMs = now?.getTime();
  return useMemo(() => {
    const fixture = buildBookingDetailFixture(scenario, bookingId, nowMs === undefined ? new Date() : new Date(nowMs));
    const header: BookingDetailHeader = cachedItem
      ? {
          ...fixture.header,
          bookingNo: cachedItem.bookingNo,
          status: cachedItem.status,
          vehicleName: cachedItem.vehicleLabel ?? '',
          registrationNumber: cachedItem.vehicleNumber ?? '',
          odometerKm: cachedOdometer,
        }
      : fixture.header;
    const visibility = statusToSectionVisibility(header.status);
    const show = <T,>(key: keyof typeof visibility, value: T): T | null => (visibility[key] === 'content' ? value : null);
    return {
      isPreview: BOOKING_DETAIL_PREVIEW,
      data: {
        header,
        overview: fixture.overview,
        services: show('services', {
          ...fixture.services,
          // A real booking: the rule the fixture assumes (editable only while Requested).
          canEditServices: cachedItem ? statusKey(header.status) === STATUS_REQUESTED : fixture.services.canEditServices,
        }),
        estimation: show('estimations', fixture.estimation),
        pickupDrop: show('pickupDrop', fixture.pickupDrop),
        inspections: show('inspections', fixture.inspections),
        track: show('track', fixture.track),
        gallery: show('gallery', fixture.gallery),
        invoice: show('invoice', fixture.invoice),
        logs: show('logs', fixture.logs),
        visibility,
      },
    };
  }, [bookingId, scenario, nowMs, cachedItem, cachedOdometer]);
}
