import type { ApiError } from '@/api/errors';
import { statusKey } from './status';

/**
 * A booking is "in process" (the vehicle can't be booked again) while its status is anything except one
 * of these. Unknown or missing statuses count as in process. The ONE place for this rule: the server
 * query (bookingService.openBookingVehicleIds) and the app both use it.
 */
export const CLOSED_BOOKING_STATUSES = ['delivered', 'cancelled', 'rejected'] as const;

export function isBookingInProcess(status: string | null | undefined): boolean {
  return !(CLOSED_BOOKING_STATUSES as readonly string[]).includes(statusKey(status));
}

/**
 * The server refused a new booking because the vehicle already has one open. The backend's exact answer
 * isn't known yet (TODO(backend)): a unique violation (23505, e.g. a partial unique index on open
 * bookings per vehicle) or a raised error whose text says so. Mapped to the same message as the app's
 * own check.
 */
const OPEN_BOOKING_TEXT = /(already|existing|open|active|ongoing|pending).{0,40}booking|booking.{0,40}(already|exists|in process|in progress|open|active)/i;

export function isOpenBookingRejection(e: ApiError): boolean {
  return e.code === '23505' || OPEN_BOOKING_TEXT.test(e.message ?? '');
}
