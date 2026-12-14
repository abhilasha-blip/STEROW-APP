import { ITEM_TYPE } from '@/constants/bookingEnums';
import { initialWizardValues, type WizardValues } from '@/store/bookingWizardStore';
import type { BookingCentre, CatalogService } from '@/services/bookingTypes';
import { buildLogisticsRows, buildPackageRows, buildServiceBooking, IncompleteBookingError } from '@/utils/booking/requestBody';
import { canContinueService, canSubmitBooking, slotStepErrors } from '@/utils/booking/rules';

const CENTRE: BookingCentre = {
  branchId: 'branch-uuid',
  vendorId: 'vendor-uuid',
  vendorName: 'Kun Hyundai Service Centre',
  branchName: 'Kun Hyundai Kondapur',
  brandNames: ['Hyundai'],
  multibrand: false,
  address: null,
  city: 'Hyderabad',
  state: 'Telangana',
  pinCode: null,
  mainBranch: true,
  latitude: null,
  longitude: null,
  phone: null,
};
const SERVICES: CatalogService[] = [
  { id: 'svc-ac', name: 'AC Filter Replacement', description: null, price: 349, discountedPrice: 299, categoryId: 'c', categoryName: 'ESSENTIAL SERVICES' },
  { id: 'svc-oil', name: 'Engine Oil Replacement', description: null, price: 1299, discountedPrice: null, categoryId: 'c', categoryName: 'ESSENTIAL SERVICES' },
];

/**
 * The web's booking (docs/api/web-booking-findings.md §4: both, cod, drop confirm later), with a custom
 * service in place of the web's package (the app no longer offers Packages).
 */
const WEB: WizardValues = {
  ...initialWizardValues,
  vehicleId: 'vehicle-uuid',
  odometer: '1200',
  requestType: 'custom',
  serviceIds: ['svc-ac'],
  centerId: 'branch-uuid',
  slotDate: '2026-11-30',
  slotStart: '09:30',
  slotEnd: '10:30',
  logisticsMode: 'both',
  pickup: { text: 'Kondapur, Hyderabad, Telangana, India', phone: '9999999999', lat: 17.47, lng: 78.36, placeId: 'ChIJ' },
  drop: { sameAsPickup: false, confirmLater: true, text: '', phone: '9999999999' },
  paymentPreference: 'cod',
};

describe('request bodies = the web\'s, exactly', () => {
  it('1) service_bookings (custom service): concern null, talk_to_technician false, no status / customer_id', () => {
    const body = buildServiceBooking(WEB, CENTRE);
    expect(JSON.stringify(body)).toBe(
      JSON.stringify({
        vehicle_id: 'vehicle-uuid',
        booking_odometer: 1200,
        vendor_id: 'vendor-uuid',
        vbranch_id: 'branch-uuid',
        concern_text: null,
        talk_to_technician: false,
        slot_date: '2026-11-30',
        slot_start: '09:30',
        slot_end: '10:30',
        logistics_mode: 'both',
        payment_preference: 'cod',
      }),
    );
  });

  it('2) booking_packages: one row per custom service, in the order chosen, price = discounted ?? price', () => {
    expect(buildPackageRows('b', { ...WEB, serviceIds: ['svc-oil', 'svc-ac'] }, SERVICES).map(r => [r.service_id, r.price])).toEqual([
      ['svc-oil', 1299],
      ['svc-ac', 299],
    ]);
  });

  it('3) booking_logistics: pickup + drop "confirm later" (the web\'s placeholder text, the pickup phone, no coordinates)', () => {
    expect(JSON.stringify(buildLogisticsRows('booking-uuid', WEB))).toBe(
      JSON.stringify([
        { booking_id: 'booking-uuid', leg: 'pickup', confirm_later: false, address_text: 'Kondapur, Hyderabad, Telangana, India', contact_phone: '9999999999', address_id: null },
        { booking_id: 'booking-uuid', leg: 'drop', confirm_later: true, address_text: 'To be confirmed after service completion', contact_phone: '9999999999', address_id: null },
      ]),
    );
  });

  it('concern: concern_text trimmed + talk_to_technician; NO booking_packages row', () => {
    const v: WizardValues = { ...WEB, requestType: 'concern', concernText: '  Brakes squeak  ', talkToTechnician: true };
    expect(buildServiceBooking(v, CENTRE)).toMatchObject({ concern_text: 'Brakes squeak', talk_to_technician: true });
    expect(buildPackageRows('b', v, SERVICES)).toEqual([]);
    // Talk to Technician alone: no text → null.
    expect(buildServiceBooking({ ...v, concernText: '' }, CENTRE)).toMatchObject({ concern_text: null, talk_to_technician: true });
  });

  it('a concern typed before switching to Select Service is not sent', () => {
    const v: WizardValues = { ...WEB, concernText: 'left over' };
    expect(buildServiceBooking(v, CENTRE)).toMatchObject({ concern_text: null, talk_to_technician: false });
  });

  it('Talk to Technician (step 3) is sent with every request type', () => {
    for (const requestType of ['concern', 'custom'] as const) {
      const v: WizardValues = { ...WEB, requestType, concernText: 'Brakes squeak', serviceIds: ['svc-ac'], talkToTechnician: true };
      expect(buildServiceBooking(v, CENTRE).talk_to_technician).toBe(true);
      expect(buildServiceBooking({ ...v, talkToTechnician: false }, CENTRE).talk_to_technician).toBe(false);
    }
  });

  it('custom services: item_type from the ONE constant (ITEM_TYPE.service, UNVERIFIED) + service_id, package_id null', () => {
    expect(buildPackageRows('b', WEB, SERVICES)).toStrictEqual([
      { booking_id: 'b', item_type: ITEM_TYPE.service, package_id: null, package_name: 'AC Filter Replacement', price: 299, service_id: 'svc-ac' },
    ]);
    // Services deselected after switching to a concern are not sent.
    expect(buildPackageRows('b', { ...WEB, requestType: 'concern' }, SERVICES)).toEqual([]);
  });

  it('modes: self → no legs; pickup → pickup leg only; drop → drop leg with its own address; same as pickup', () => {
    expect(buildLogisticsRows('b', { ...WEB, logisticsMode: 'self' })).toEqual([]);
    expect(buildLogisticsRows('b', { ...WEB, logisticsMode: 'pickup' }).map(r => r.leg)).toEqual(['pickup']);
    const dropOnly = buildLogisticsRows('b', { ...WEB, logisticsMode: 'drop', drop: { sameAsPickup: false, confirmLater: false, text: ' Hitec City ', phone: '9876543210' } });
    expect(dropOnly).toEqual([{ booking_id: 'b', leg: 'drop', confirm_later: false, address_text: 'Hitec City', contact_phone: '9876543210', address_id: null }]);
    const same = buildLogisticsRows('b', { ...WEB, drop: { sameAsPickup: true, confirmLater: false, text: '', phone: '' } });
    expect(same[1]).toEqual({ ...same[0], leg: 'drop' });
    expect(buildServiceBooking({ ...WEB, logisticsMode: 'self' }, CENTRE).logistics_mode).toBe('self');
  });

  it('online payment value is the (UNVERIFIED) "online"', () => {
    expect(buildServiceBooking({ ...WEB, paymentPreference: 'online' }, CENTRE).payment_preference).toBe('online');
  });

  it('refuses to build without a slot / vehicle / odometer', () => {
    expect(() => buildServiceBooking({ ...WEB, slotStart: null }, CENTRE)).toThrow(IncompleteBookingError);
    expect(() => buildServiceBooking({ ...WEB, vehicleId: null }, CENTRE)).toThrow(IncompleteBookingError);
    expect(() => buildServiceBooking({ ...WEB, odometer: '' }, CENTRE)).toThrow(IncompleteBookingError);
  });
});

describe('step rules', () => {
  it('step 2 Next per request type', () => {
    const base = { serviceIds: [], concernText: '' };
    expect(canContinueService({ ...base, requestType: 'custom' })).toBe(false);
    expect(canContinueService({ ...base, requestType: 'custom', serviceIds: ['s'] })).toBe(true);
    expect(canContinueService({ ...base, requestType: 'concern' })).toBe(false);
    expect(canContinueService({ ...base, requestType: 'concern', concernText: '   ' })).toBe(false);
    expect(canContinueService({ ...base, requestType: 'concern', concernText: 'x' })).toBe(true);
    expect(canContinueService({ ...base, requestType: 'concern', concernText: 'x'.repeat(501) })).toBe(false);
    // Talk to Technician moved to step 3: it no longer stands in for a concern.
    expect(canContinueService({ ...base, requestType: 'concern', talkToTechnician: true } as Parameters<typeof canContinueService>[0])).toBe(false);
  });

  it('step 4: slot, pickup text ≥ 5 + 10-digit phone, drop address / same / later', () => {
    expect(canSubmitBooking(WEB)).toBe(true);
    expect(slotStepErrors({ ...WEB, slotStart: null })).toEqual({ slot: true });
    expect(slotStepErrors({ ...WEB, pickup: { ...WEB.pickup, text: 'abcd' } })).toEqual({ pickupText: true });
    expect(slotStepErrors({ ...WEB, pickup: { ...WEB.pickup, phone: '12345' } })).toEqual({ pickupPhone: true });
    expect(slotStepErrors({ ...WEB, drop: { sameAsPickup: false, confirmLater: false, text: '', phone: '9999999999' } })).toEqual({ dropText: true });
    expect(slotStepErrors({ ...WEB, drop: { sameAsPickup: true, confirmLater: false, text: '', phone: '' } })).toEqual({});
    expect(slotStepErrors({ ...WEB, logisticsMode: 'self', pickup: { ...WEB.pickup, text: '' } })).toEqual({});
    // Drop only: "same as pickup" means nothing without a pickup.
    expect(slotStepErrors({ ...WEB, logisticsMode: 'drop', drop: { sameAsPickup: true, confirmLater: false, text: '', phone: '' } })).toEqual({
      dropText: true,
      dropPhone: true,
    });
  });
});
