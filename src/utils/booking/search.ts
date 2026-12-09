import type { BookingListItem } from '@/services/bookingTypes';

/** Lower case, no spaces: "TS 09 EV 2345" and "ts09ev2345" match each other. */
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

/**
 * My Bookings search (on the device: the vehicle and centre names come from `booking_labels`, which the
 * server can't filter): booking no, plate, vehicle name, centre and branch contain the query. An empty
 * query matches everything.
 */
export function matchesBookingSearch(item: BookingListItem, query: string): boolean {
  const q = norm(query);
  if (!q) {
    return true;
  }
  return [item.bookingNo, item.vehicleNumber, item.vehicleLabel, item.centreName, item.branchName].some(
    f => !!f && norm(f).includes(q),
  );
}
