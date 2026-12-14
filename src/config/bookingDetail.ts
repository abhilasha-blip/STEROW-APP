/**
 * Booking Details (UI phase). While BOOKING_DETAIL_PREVIEW is true, useBookingDetailSections returns the
 * typed fixtures in src/mocks/bookingDetailMock.ts (no network calls, no writes); the next phase sets it
 * to false and reads the booking_* tables instead.
 */
export const BOOKING_DETAIL_PREVIEW = true;

/** The fixture scenarios (src/mocks/bookingDetailMock.ts). */
export type BookingDetailScenario = 'requested' | 'pickupEnRoute' | 'estimateSent' | 'inService' | 'completed';

/** DEV: the scenario every booking opens with while previewing. Change it to see another state. */
export const BOOKING_DETAIL_SCENARIO: BookingDetailScenario = 'inService';

let override: BookingDetailScenario | null = null;

/** The scenario in use: the QA launch / test override, else BOOKING_DETAIL_SCENARIO. */
export const bookingDetailScenario = (): BookingDetailScenario => override ?? BOOKING_DETAIL_SCENARIO;

/** DEV / tests only: open every booking with `scenario` (null = back to BOOKING_DETAIL_SCENARIO). */
export function __setBookingDetailScenario(scenario: BookingDetailScenario | null): void {
  override = scenario;
}
