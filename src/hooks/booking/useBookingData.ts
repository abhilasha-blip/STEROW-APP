import { useMemo } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { ApiError } from '@/api/errors';
import { bookingService, type BookingAccess } from '@/services/bookingService';
import type { BookableVehicle, BookingCentre, BookingDetail, CatalogService } from '@/services/bookingTypes';
import { catalogService } from '@/services/catalogService';
import { generateSlotDays, slotService, type SlotDay } from '@/services/slotService';
import { queryKeys } from '@/hooks/api/queryKeys';
import { useAuthStore } from '@/store/auth.store';

/** Catalogues and centres change rarely: one fetch per wizard session (dropped when the flow is left). */
const SESSION = { staleTime: Infinity } as const;

/** Step 1: active vehicles that may be booked. */
export function useBookableVehicles() {
  const uid = useAuthStore(s => s.user?.id);
  return useQuery<BookableVehicle[], ApiError>({
    queryKey: queryKeys.bookableVehicles(uid ?? ''),
    queryFn: bookingService.bookableVehicles,
    enabled: !!uid,
  });
}

/**
 * Step 1: which of the vehicles have a booking in process (they can't be booked again). Always re-read
 * when step 1 opens; an error or loading = none known (the submit re-checks before inserting).
 */
export function useOpenBookingVehicles(vehicleIds: readonly string[]) {
  const uid = useAuthStore(s => s.user?.id);
  const query = useQuery<Set<string>, ApiError>({
    queryKey: queryKeys.openBookingVehicles(uid ?? '', vehicleIds),
    queryFn: () => bookingService.openBookingVehicleIds(vehicleIds),
    enabled: !!uid && vehicleIds.length > 0,
    staleTime: 0,
  });
  return { inProcess: query.data ?? EMPTY_SET, checked: vehicleIds.length === 0 || query.isFetched };
}
const EMPTY_SET: ReadonlySet<string> = new Set();

const NO_STATUSES: readonly string[] = [];

/** Step 1: "Previous reading" of the chosen vehicle. */
export function useLatestOdometer(vehicleId: string | null) {
  return useQuery<number, ApiError>({
    queryKey: queryKeys.latestOdometer(vehicleId ?? ''),
    queryFn: () => bookingService.latestOdometer(vehicleId as string),
    enabled: !!vehicleId,
    staleTime: 0,
  });
}

/** Step 2: the custom-service catalogue (`booking_service_catalog`). Packages are no longer offered. */
export function useBookingCatalogs() {
  const services = useQuery<CatalogService[], ApiError>({ queryKey: queryKeys.bookingServices(), queryFn: catalogService.services, ...SESSION });
  return { services };
}

/** Step 3: every centre, once; search / sort / distance on the device. */
export function useBookingCentres() {
  return useQuery<BookingCentre[], ApiError>({ queryKey: queryKeys.bookingCentres(), queryFn: catalogService.centres, ...SESSION });
}

/** Step 4: the centre's schedule → bookable days and 1-hour slots (Asia/Kolkata). `now` is injectable (tests). */
export function useBranchSlots(branchId: string | null, now: () => Date = () => new Date()) {
  const schedule = useQuery({
    queryKey: queryKeys.branchSchedule(branchId ?? ''),
    queryFn: () => slotService.schedule(branchId as string),
    enabled: !!branchId,
    staleTime: 0,
  });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- "now" is read when the schedule arrives
  const days = useMemo<SlotDay[]>(() => (schedule.data ? generateSlotDays(schedule.data, now()) : []), [schedule.data]);
  return { ...schedule, days };
}

/** My Bookings: pages of 25, newest first; `statuses` = DB status values to keep (empty = all). */
export function useMyBookings(statuses: readonly string[] = NO_STATUSES) {
  const uid = useAuthStore(s => s.user?.id);
  const key = statuses.length ? [...statuses].sort().join(',') : null;
  return useInfiniteQuery({
    queryKey: queryKeys.myBookingsList(uid ?? '', key),
    queryFn: ({ pageParam }) => bookingService.listBookings(uid as string, pageParam, statuses),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.hasMore ? pages.length : undefined),
    enabled: !!uid,
  });
}

/** `enabled: false` reads nothing (Booking Details while it previews the fixtures). */
export function useBookingDetail(id: string, { enabled = true }: { enabled?: boolean } = {}) {
  const uid = useAuthStore(s => s.user?.id);
  return useQuery<BookingDetail, ApiError>({
    queryKey: queryKeys.bookingDetail(uid ?? '', id),
    queryFn: () => bookingService.bookingDetail(id),
    enabled: enabled && !!uid && !!id,
  });
}

/** Book Service / My Bookings menu permissions (null = unknown → shown). */
export function useBookingAccess() {
  const uid = useAuthStore(s => s.user?.id);
  const permissions = useAuthStore(s => s.user?.permissions);
  const q = useQuery<BookingAccess, ApiError>({
    queryKey: queryKeys.bookingAccess(uid ?? ''),
    queryFn: () => bookingService.bookingAccess(permissions ?? []),
    enabled: !!uid,
    staleTime: 10 * 60_000,
  });
  const a = q.data;
  return {
    canBook: !a?.bookService || (a.bookService.view && a.bookService.create),
    canViewBookings: !a?.myBookings || a.myBookings.view,
  };
}
