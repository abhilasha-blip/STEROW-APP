import type { BookingStatus } from '@/constants/bookingEnums';
import { BOOKING_DETAIL_SECTIONS, type BookingDetailSectionKey, type SectionVisibilityMap } from '@/types/bookingDetail';
import { statusKey } from './status';

type Key = BookingDetailSectionKey;

/** Shown for every known status: what the customer booked, the plan for the vehicle, the activity log. */
const BASE: readonly Key[] = ['overview', 'services', 'pickupDrop', 'logs'];
const INSPECTED: readonly Key[] = [...BASE, 'inspections'];
const ESTIMATED: readonly Key[] = [...INSPECTED, 'estimations'];
const SERVICING: readonly Key[] = [...ESTIMATED, 'track', 'gallery'];
const INVOICED: readonly Key[] = [...SERVICING, 'invoice'];

/**
 * Which sections have real content at each booking status (display rule only: the backend's state
 * machine is unverified). Requested / Accepted: booking basics only. Picked up / At centre: + inspections.
 * Estimate sent / approved / rejected: + estimations (approved also starts Track Service and the gallery).
 * In service / Service completed: + track and gallery. Invoiced onwards: + invoice. Rejected / Cancelled:
 * booking basics only.
 */
const CONTENT_BY_STATUS: Readonly<Record<BookingStatus, readonly Key[]>> = {
  requested: BASE,
  accepted: BASE,
  rejected: BASE,
  cancelled: BASE,
  picked_up: INSPECTED,
  at_center: INSPECTED,
  estimate_sent: ESTIMATED,
  estimate_rejected: ESTIMATED,
  estimate_approved: SERVICING,
  in_service: SERVICING,
  service_completed: SERVICING,
  invoiced: INVOICED,
  paid: INVOICED,
  out_for_delivery: INVOICED,
  delivered: INVOICED,
};

/**
 * Each section → 'content' or 'empty' for a booking status (matched like statusLabel: case / spaces /
 * dashes ignored). An unknown or missing status shows every section's empty state except the overview
 * (it always has the booking's own fields); it never throws.
 */
export function statusToSectionVisibility(status: string | null | undefined): SectionVisibilityMap {
  const content = (CONTENT_BY_STATUS as Readonly<Record<string, readonly Key[]>>)[statusKey(status)] ?? ['overview'];
  return Object.fromEntries(BOOKING_DETAIL_SECTIONS.map(k => [k, content.includes(k) ? 'content' : 'empty'])) as Record<Key, 'content' | 'empty'>;
}
