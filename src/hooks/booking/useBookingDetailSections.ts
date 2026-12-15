import { useCallback, useMemo } from 'react';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { bookingDetailPreview, bookingDetailScenario } from '@/config/bookingDetail';
import { STATUS_REQUESTED } from '@/constants/bookingEnums';
import { queryKeys } from '@/hooks/api/queryKeys';
import { useBookingDetail } from '@/hooks/booking/useBookingData';
import { buildBookingDetailFixture } from '@/mocks/bookingDetailMock';
import type { BookingDetail, BookingListItem, BookingPage } from '@/services/bookingTypes';
import { useAuthStore } from '@/store/auth.store';
import { BOOKING_DETAIL_SECTIONS, type BookingDetailHeader, type BookingDetailSections, type SectionVisibilityMap } from '@/types/bookingDetail';
import { statusToSectionVisibility } from '@/utils/booking/sectionVisibility';
import { statusKey } from '@/utils/booking/status';

export type BookingDetailSectionsResult = {
  /** null only off-preview before the booking is known (loading / failed with nothing cached). */
  data: BookingDetailSections | null;
  /** True while the sections come from the fixtures (bookingDetailPreview(): debug builds only). */
  isPreview: boolean;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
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

const headerOf = (item: BookingListItem, odometer: number | null): BookingDetailHeader => ({
  bookingId: item.id,
  bookingNo: item.bookingNo,
  status: item.status,
  vehicleName: item.vehicleLabel ?? '',
  registrationNumber: item.vehicleNumber ?? '',
  odometerKm: odometer,
  imageUri: null,
});

const isDetail = (item: BookingListItem): item is BookingDetail => 'legs' in item;

/**
 * A real booking outside the preview: the vehicle card and Booking Overview from the booking; every other
 * section empty until the next phase reads its booking_* table.
 */
export function realBookingSections(item: BookingListItem, odometer: number | null): BookingDetailSections {
  const detail = isDetail(item) ? item : null;
  const pickup = detail?.legs.some(l => l.leg === 'pickup') ?? false;
  const technician = detail?.staff.find(m => m.role.toLowerCase().includes('technician'))?.name ?? null;
  return {
    header: headerOf(item, odometer),
    overview: {
      slotDate: item.slotDate ?? '',
      slotStart: item.slotStart ?? '',
      slotEnd: item.slotEnd ?? '',
      serviceCenterName: item.centreName ?? item.branchName ?? '',
      driverPickupArea: null,
      driverAssigned: pickup,
      technicianName: technician,
    },
    services: null,
    estimation: null,
    pickupDrop: null,
    inspections: null,
    track: null,
    gallery: null,
    invoice: null,
    logs: null,
    visibility: Object.fromEntries(BOOKING_DETAIL_SECTIONS.map(k => [k, k === 'overview' ? 'content' : 'empty'])) as SectionVisibilityMap,
  };
}

/**
 * Everything Booking Details shows, one source for every section.
 * Preview (debug builds, bookingDetailPreview()): the fixture scenario (src/mocks/bookingDetailMock.ts); the
 * header uses the real booking number, status and vehicle when My Bookings already has them cached. The
 * sections follow the scenario's own status, not the real booking's, so tapping any real booking shows the
 * same fixture content to compare with the designs (a Requested booking would otherwise hide most of it).
 * Sections the scenario's status doesn't show yet (statusToSectionVisibility) come back null → empty state.
 * Otherwise (every release build): the real booking (useBookingDetail, seeded by the My Bookings cache) for
 * the vehicle card and Overview; every other section empty. Next phase: read the booking_* tables here.
 */
export function useBookingDetailSections(bookingId: string, now?: Date): BookingDetailSectionsResult {
  const preview = bookingDetailPreview();
  const live = useBookingDetail(bookingId, { enabled: !preview });
  const cached = useCachedBooking(bookingId);
  const cachedItem = cached?.item ?? null;
  const cachedOdometer = cached?.odometer ?? null;
  const scenario = bookingDetailScenario();
  const nowMs = now?.getTime();
  const liveData = live.data ?? null;
  const data = useMemo(() => {
    if (!preview) {
      if (liveData) {
        return realBookingSections(liveData, liveData.odometer);
      }
      return cachedItem ? realBookingSections(cachedItem, cachedOdometer) : null;
    }
    const fixture = buildBookingDetailFixture(scenario, bookingId, nowMs === undefined ? new Date() : new Date(nowMs));
    const header: BookingDetailHeader = cachedItem ? { ...headerOf(cachedItem, cachedOdometer), imageUri: fixture.header.imageUri } : fixture.header;
    const visibility = statusToSectionVisibility(fixture.header.status);
    const show = <T,>(key: keyof typeof visibility, value: T): T | null => (visibility[key] === 'content' ? value : null);
    return {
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
    };
  }, [preview, liveData, bookingId, scenario, nowMs, cachedItem, cachedOdometer]);
  const { refetch } = live;
  const retry = useCallback(() => {
    refetch();
  }, [refetch]);
  return {
    data,
    isPreview: preview,
    isLoading: !preview && !data && live.isLoading,
    isError: !preview && !data && live.isError,
    refetch: retry,
  };
}
