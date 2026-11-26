import { useMemo } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { ApiError } from '@/api/errors';
import { bookingService, type BookingAccess } from '@/services/bookingService';
import type { BookableVehicle, BookingCentre, BookingDetail, CatalogPackage, CatalogService } from '@/services/bookingTypes';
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

/** Step 1: "Previous reading" of the chosen vehicle. */
export function useLatestOdometer(vehicleId: string | null) {
  return useQuery<number, ApiError>({
    queryKey: queryKeys.latestOdometer(vehicleId ?? ''),
    queryFn: () => bookingService.latestOdometer(vehicleId as string),
    enabled: !!vehicleId,
    staleTime: 0,
  });
}

/** Step 2: packages and custom services (loaded together, as the web preloads them). */
export function useBookingCatalogs() {
  const packages = useQuery<CatalogPackage[], ApiError>({ queryKey: queryKeys.bookingPackages(), queryFn: catalogService.packages, ...SESSION });
  const services = useQuery<CatalogService[], ApiError>({ queryKey: queryKeys.bookingServices(), queryFn: catalogService.services, ...SESSION });
  return { packages, services };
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

/** My Bookings: pages of 25, newest first. */
export function useMyBookings() {
  const uid = useAuthStore(s => s.user?.id);
  return useInfiniteQuery({
    queryKey: queryKeys.myBookings(uid ?? ''),
    queryFn: ({ pageParam }) => bookingService.listBookings(uid as string, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.hasMore ? pages.length : undefined),
    enabled: !!uid,
  });
}

export function useBookingDetail(id: string) {
  const uid = useAuthStore(s => s.user?.id);
  return useQuery<BookingDetail, ApiError>({
    queryKey: queryKeys.bookingDetail(uid ?? '', id),
    queryFn: () => bookingService.bookingDetail(id),
    enabled: !!uid && !!id,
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
