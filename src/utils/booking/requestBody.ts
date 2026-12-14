import {
  DROP_CONFIRM_LATER_TEXT,
  ITEM_TYPE,
  LEG,
  LOGISTICS_MODE_VALUE,
  modeHasDrop,
  modeHasPickup,
  PAYMENT_PREFERENCE_COD,
} from '@/constants/bookingEnums';
import type { BookingCentre, CatalogService } from '@/services/bookingTypes';
import type { WizardValues } from '@/store/bookingWizardStore';
import { effectivePrice } from './price';
import { parseOdometer } from './odometer';

/**
 * The three inserts, built exactly as the web builds them (docs/api/web-booking-findings.md §4). Key order
 * follows the web's bodies; nothing the server sets (status, customer_id) is ever sent.
 */

export type ServiceBookingInsert = {
  vehicle_id: string;
  booking_odometer: number;
  vendor_id: string;
  vbranch_id: string;
  concern_text: string | null;
  talk_to_technician: boolean;
  slot_date: string;
  slot_start: string;
  slot_end: string;
  logistics_mode: string;
  payment_preference: string;
};

export type BookingPackageInsert = {
  booking_id: string;
  item_type: string;
  package_id: string | null;
  package_name: string;
  price: number;
  service_id?: string;
};

export type BookingLogisticsInsert = {
  booking_id: string;
  leg: string;
  confirm_later: boolean;
  address_text: string;
  contact_phone: string;
  address_id: null;
};

export class IncompleteBookingError extends Error {}

const need = <T,>(v: T | null | undefined, what: string): T => {
  if (v === null || v === undefined || v === '') {
    throw new IncompleteBookingError(`Missing ${what}`);
  }
  return v;
};

/**
 * 1) service_bookings. The concern is sent only for "Describe Your Concern" (null otherwise, as the web).
 * "Talk to Technician" is no longer offered: `talk_to_technician` is always false, so the request body
 * keeps the same columns.
 */
export function buildServiceBooking(v: WizardValues, centre: BookingCentre): ServiceBookingInsert {
  const concern = v.requestType === 'concern' ? v.concernText.trim() : '';
  return {
    vehicle_id: need(v.vehicleId, 'vehicle'),
    booking_odometer: parseOdometer(need(v.odometer, 'odometer')),
    vendor_id: centre.vendorId,
    vbranch_id: centre.branchId,
    concern_text: concern || null,
    talk_to_technician: false,
    slot_date: need(v.slotDate, 'slot date'),
    slot_start: need(v.slotStart, 'slot start'),
    slot_end: need(v.slotEnd, 'slot end'),
    logistics_mode: LOGISTICS_MODE_VALUE[v.logisticsMode],
    // Cash on delivery only.
    payment_preference: PAYMENT_PREFERENCE_COD,
  };
}

/**
 * 2) booking_packages: one row per selected custom service (item_type ITEM_TYPE.service + service_id:
 * UNVERIFIED, see bookingEnums). A concern-only booking has no rows (the concern lives on the booking).
 * Price = discounted ?? price, client-sent as the web does. (Packages are no longer offered by the app.)
 */
export function buildPackageRows(bookingId: string, v: WizardValues, services: readonly CatalogService[]): BookingPackageInsert[] {
  if (v.requestType === 'custom') {
    return v.serviceIds.flatMap(id => {
      const s = services.find(x => x.id === id);
      return s
        ? [{ booking_id: bookingId, item_type: ITEM_TYPE.service, package_id: null, package_name: s.name, price: effectivePrice(s), service_id: s.id }]
        : [];
    });
  }
  return [];
}

/**
 * 3) booking_logistics: a pickup leg when the mode includes pickup, a drop leg when it includes drop
 * ("Self drop & collect" → none). Drop: confirm later → the web's placeholder text and the pickup phone;
 * same as pickup → the pickup's text and phone; otherwise its own. No coordinates (the web sends none).
 */
export function buildLogisticsRows(bookingId: string, v: WizardValues): BookingLogisticsInsert[] {
  const rows: BookingLogisticsInsert[] = [];
  const hasPickup = modeHasPickup(v.logisticsMode);
  if (hasPickup) {
    rows.push({
      booking_id: bookingId,
      leg: LEG.pickup,
      confirm_later: false,
      address_text: v.pickup.text.trim(),
      contact_phone: v.pickup.phone,
      address_id: null,
    });
  }
  if (modeHasDrop(v.logisticsMode)) {
    const d = v.drop;
    const fromPickup = hasPickup && d.sameAsPickup;
    rows.push({
      booking_id: bookingId,
      leg: LEG.drop,
      confirm_later: d.confirmLater,
      address_text: d.confirmLater ? DROP_CONFIRM_LATER_TEXT : fromPickup ? v.pickup.text.trim() : d.text.trim(),
      contact_phone: (d.confirmLater || fromPickup) && hasPickup ? v.pickup.phone : d.phone,
      address_id: null,
    });
  }
  return rows;
}
