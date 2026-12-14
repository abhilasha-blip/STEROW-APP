import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toUserError } from '@/api/errorMessages';
import { BookingRolledBackError, bookingService, PartialBookingError, VehicleBookingInProcessError } from '@/services/bookingService';
import type { BookingCentre, CatalogService } from '@/services/bookingTypes';
import { queryKeys } from '@/hooks/api/queryKeys';
import { strings } from '@/constants/strings';
import { useAuthStore } from '@/store/auth.store';
import { useBookingWizardStore } from '@/store/bookingWizardStore';
import { buildLogisticsRows, buildPackageRows, buildServiceBooking } from '@/utils/booking/requestBody';
import { logger } from '@/utils/logger';

export type SubmitOutcome =
  | { status: 'success'; bookingId: string; bookingNo: string }
  /**
   * The booking exists but call 2 or 3 still failed after one retry and couldn't be undone: "contact
   * support with {booking_no}" + "Try again" (resumes; never a second booking).
   */
  | { status: 'partial'; bookingNo: string; message: string }
  | { status: 'error'; message: string };

/**
 * Submit (step 4): the 3 sequential inserts via bookingService.submit, resumable through the wizard
 * store's `submission` (call 1 is never repeated). Double taps: an in-flight ref (the button is also
 * disabled while `submitting`).
 */
export function useSubmitBooking(catalog: { services: readonly CatalogService[] }) {
  const queryClient = useQueryClient();
  const uid = useAuthStore(s => s.user?.id ?? '');
  const inFlight = useRef(false);
  const [submitting, setSubmitting] = useState(false);

  const submit = useCallback(
    async (centre: BookingCentre): Promise<SubmitOutcome | null> => {
      if (inFlight.current) {
        return null;
      }
      inFlight.current = true;
      setSubmitting(true);
      const store = useBookingWizardStore.getState();
      try {
        const v = store;
        const result = await bookingService.submit(
          {
            booking: buildServiceBooking(v, centre),
            packages: id => buildPackageRows(id, v, catalog.services),
            logistics: id => buildLogisticsRows(id, v),
          },
          v.submission,
          p => useBookingWizardStore.getState().setSubmission(p),
        );
        queryClient.invalidateQueries({ queryKey: queryKeys.myBookings(uid) });
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboardCounts(uid) });
        return { status: 'success', ...result };
      } catch (e) {
        if (__DEV__) {
          // Raw error for debugging (dev only; Reactotron isn't set up in this project).
          logger.warn('booking submit failed', e);
        }
        if (e instanceof VehicleBookingInProcessError) {
          // Booked since step 1 (or the server refused it): nothing was created.
          queryClient.invalidateQueries({ queryKey: queryKeys.myBookings(uid) });
          return { status: 'error', message: strings.bookService.vehicle.inProcessMessage };
        }
        if (e instanceof BookingRolledBackError) {
          // Undone on the server: nothing is booked and the progress is reset; the user just submits again.
          return { status: 'error', message: strings.bookService.rolledBack };
        }
        if (e instanceof PartialBookingError) {
          queryClient.invalidateQueries({ queryKey: queryKeys.myBookings(uid) });
          return { status: 'partial', bookingNo: e.bookingNo, message: strings.bookService.partialFailure(e.bookingNo) };
        }
        return { status: 'error', message: toUserError(e, 'booking').userMessage };
      } finally {
        inFlight.current = false;
        setSubmitting(false);
      }
    },
    [catalog.services, queryClient, uid],
  );

  return { submit, submitting };
}
