/**
 * Booking Details (UI phase). While the preview is on, useBookingDetailSections returns the typed
 * fixtures in src/mocks/bookingDetailMock.ts (no writes). Debug builds only: a release build is never in
 * preview, so it shows the real booking's vehicle card and Overview and every other section's empty
 * state. `npm run check:preview` fails if this is ever hard-coded to true.
 */
export const BOOKING_DETAIL_PREVIEW: boolean = __DEV__;

let previewOverride: boolean | null = null;

/** Whether the fixtures are in use: never in a release build, whatever the override says. */
export const bookingDetailPreview = (): boolean => __DEV__ && (previewOverride ?? BOOKING_DETAIL_PREVIEW);

/** Tests only: force the preview on / off (null = back to BOOKING_DETAIL_PREVIEW). */
export function __setBookingDetailPreview(on: boolean | null): void {
  previewOverride = on;
}

import type { InvoicePaymentMethod } from '@/types/bookingDetail';

/** The fixture scenarios (src/mocks/bookingDetailMock.ts). */
export type BookingDetailScenario = 'requested' | 'pickupEnRoute' | 'estimateSent' | 'inService' | 'invoiceUnpaid' | 'completed';

/** DEV: the scenario every booking opens with while previewing. Change it to see another state. */
export const BOOKING_DETAIL_SCENARIO: BookingDetailScenario = 'inService';

let override: BookingDetailScenario | null = null;

/** The scenario in use: the QA launch / test override, else BOOKING_DETAIL_SCENARIO. */
export const bookingDetailScenario = (): BookingDetailScenario => override ?? BOOKING_DETAIL_SCENARIO;

/** DEV / tests only: open every booking with `scenario` (null = back to BOOKING_DETAIL_SCENARIO). */
export function __setBookingDetailScenario(scenario: BookingDetailScenario | null): void {
  override = scenario;
}

let qaAlignEnd = false;

/** DEV QA launches only: scroll so the opened section's end (not its start) is on screen, for screenshots. */
export const qaAlignOpenSectionEnd = (): boolean => __DEV__ && qaAlignEnd;

/** DEV / QA launches only: see qaAlignOpenSectionEnd. */
export function __setQaAlignOpenSectionEnd(on: boolean): void {
  qaAlignEnd = on;
}

let payMethodOverride: InvoicePaymentMethod | null = null;

/** The unpaid invoice's preselected payment method: Pay Online (design 11), or a QA launch's choice in DEV. */
export const initialInvoicePaymentMethod = (): InvoicePaymentMethod => (__DEV__ && payMethodOverride) || 'online';

/** DEV / tests only: preselect `method` (QA launch booking-details-12-invoice-unpaid-center); null = Pay Online. */
export function __setInvoicePaymentMethod(method: InvoicePaymentMethod | null): void {
  payMethodOverride = method;
}
