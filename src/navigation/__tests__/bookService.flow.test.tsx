import { http, HttpResponse } from 'msw';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { GOOGLE_PLACES } from '@/api/endpoints';
import { __setPlacesKeyForTests } from '@/services/placesService';
import { requestLog, server } from '../../../test/msw/server';
import { getSupabase, __resetSupabaseForTests } from '@/api/supabase';
import { ITEM_TYPE } from '@/constants/bookingEnums';
import { strings } from '@/constants/strings';
import { BOOKING_ID, BOOKING_NO, bookingBackend, centreRow } from '../../../test/msw/booking';
import { makeSession, resetMyVehicles, setOnboardingBackend, UID, vehicleRow } from '../../../test/msw/fixtures';
import { renderApp, resetAppState } from '../../../test/render';
import { DEBOUNCE_MS as PLACES_DEBOUNCE_MS } from '@/hooks/booking/usePlacesSearch';

const b = strings.bookService;
const disabled = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true;
const V = 'book-vehicle-next';
const S = 'book-services-next';
const C = 'book-centre-next';
const SUBMIT = 'book-slot-next';

beforeEach(resetAppState);
afterEach(resetAppState);

async function openBookService() {
  setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 2 });
  resetMyVehicles([vehicleRow('v-1', 'TS09EV2345'), vehicleRow('v-2', 'TS09AB1234')]);
  await getSupabase().auth.setSession(makeSession());
  __resetSupabaseForTests();
  await renderApp();
  await fireEvent.press(await screen.findByTestId('tile-book-service'));
  await screen.findByTestId('book-vehicle');
}

async function step1(vehicle = 'v-1', reading = '1200') {
  await fireEvent.press(await screen.findByTestId(`book-vehicle-${vehicle}`));
  await screen.findByText(b.vehicle.previousReading('1,000'));
  await fireEvent.changeText(screen.getByTestId('book-odometer-input'), reading);
  await waitFor(() => expect(disabled(V)).toBe(false));
  await fireEvent.press(screen.getByTestId(V));
  await screen.findByTestId('book-services');
}

async function step2Service(id = 'svc-ac') {
  await fireEvent.press(screen.getByTestId('service-mode-custom'));
  await fireEvent.press(await screen.findByTestId(`service-${id}`));
  await fireEvent.press(screen.getByTestId(S));
  await screen.findByTestId('book-centre');
}

async function step3() {
  await fireEvent.press(await screen.findByTestId('centre-branch-1'));
  await fireEvent.press(screen.getByTestId(C));
  await screen.findByTestId('book-slot');
}

async function pickFirstSlot() {
  const firstDate = (await screen.findAllByTestId(/^date-/))[0];
  await fireEvent.press(firstDate);
  await fireEvent.press((await screen.findAllByTestId(/^slot-\d/))[0]);
}

describe('Step 1 – vehicle + odometer', () => {
  it('shows only active vehicles that my_bookable_vehicles allows', async () => {
    bookingBackend.bookableIds = ['v-2'];
    await openBookService();
    expect(await screen.findByTestId('book-vehicle-v-2')).toBeTruthy();
    expect(screen.queryByTestId('book-vehicle-v-1')).toBeNull();
  });

  it('empty state "You have no vehicles yet." + "Add another vehicle"', async () => {
    bookingBackend.bookableIds = [];
    await openBookService();
    expect(await screen.findByText(b.vehicle.emptyTitle)).toBeTruthy();
    expect(screen.getByTestId('book-vehicle-add')).toHaveTextContent(b.vehicle.addVehicle);
  });

  it("previous reading from vehicle_latest_odometer; Next only with a whole reading ≥ it; the web's error text", async () => {
    await openBookService();
    await fireEvent.press(await screen.findByTestId('book-vehicle-v-1'));
    await waitFor(() => expect(screen.getByTestId('book-odometer-previous')).toHaveTextContent('Previous reading: 1,000 km'));
    expect(disabled(V)).toBe(true);
    await fireEvent.changeText(screen.getByTestId('book-odometer-input'), '999');
    await fireEvent(screen.getByTestId('book-odometer-input'), 'blur');
    expect(await screen.findByText('Enter a whole reading of at least 1,000 km.')).toBeTruthy();
    expect(disabled(V)).toBe(true);
    await fireEvent.changeText(screen.getByTestId('book-odometer-input'), '1000');
    await waitFor(() => expect(disabled(V)).toBe(false));
  });
});

describe('Step 2 – service', () => {
  it('only two request types (no Packages); "Describe Your Concern" is the default; custom: discounted price + struck list price, or the price alone', async () => {
    await openBookService();
    await step1();
    expect(screen.getAllByTestId(/^service-mode-(concern|custom)$/).map(n => n.props.testID)).toEqual([
      'service-mode-concern',
      'service-mode-custom',
    ]);
    // The cards: "Describe Your Concern" with the mic, "Select Service" with the list icon.
    expect(screen.getByTestId('service-mode-concern')).toHaveTextContent(/^Describe Your Concern/);
    expect(screen.getByTestId('service-mode-custom')).toHaveTextContent(/^Select Service/);
    expect(screen.getByTestId('service-mode-concern-icon')).toBeTruthy();
    expect(screen.getByTestId('service-mode-custom-icon')).toBeTruthy();
    expect(screen.queryByTestId('service-mode-packages')).toBeNull();
    expect(screen.queryByTestId('packages-panel')).toBeNull();
    expect(screen.getByTestId('service-mode-concern').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('concern-panel')).toBeTruthy();
    // The package catalogue is never requested.
    expect(requestLog.some(r => r.url.includes('booking_package_catalog'))).toBe(false);
    await fireEvent.press(screen.getByTestId('service-mode-custom'));
    expect(await screen.findByTestId('service-svc-ac-price')).toHaveTextContent('₹299');
    expect(screen.getByTestId('service-svc-ac-strike')).toHaveTextContent('₹349');
    expect(screen.getByTestId('service-svc-oil-price')).toHaveTextContent('₹1,299');
    expect(screen.queryByTestId('service-svc-oil-strike')).toBeNull();
  });

  it('custom services grouped by title-cased category ("INTERIROR" → "Interior")', async () => {
    await openBookService();
    await step1();
    await fireEvent.press(screen.getByTestId('service-mode-custom'));
    expect(await screen.findByTestId('category-Essential Services')).toBeTruthy();
    expect(screen.getByTestId('category-Interior')).toBeTruthy();
    expect(disabled(S)).toBe(true);
    await fireEvent.press(screen.getByTestId('service-svc-ac'));
    expect(screen.getByTestId('booking-summary-total')).toHaveTextContent('₹299');
    expect(disabled(S)).toBe(false);
  });

  it('concern: no duplicate "Describe Your Concern" heading; required text, 0/500 live counter, the web placeholder; summary shows the request type', async () => {
    await openBookService();
    await step1();
    await fireEvent.press(screen.getByTestId('service-mode-concern'));
    const input = await screen.findByTestId('concern-input');
    expect(input.props.placeholder).toBe('e.g. Brakes squeak, AC not cooling...');
    expect(input.props.maxLength).toBe(500);
    expect(screen.getByTestId('concern-counter')).toHaveTextContent('0/500');
    // The card is the only "Describe Your Concern" option: the panel has no heading of its own (the
    // other match is the summary's "Request type" value).
    expect(screen.getAllByText('Describe Your Concern').map(n => n.props.testID ?? 'card')).toEqual(['card', 'booking-summary-type']);
    expect(screen.queryAllByRole('header').filter(n => /Describe Your Concern/i.test(String(n.props.children)))).toHaveLength(0);
    expect(screen.getByTestId('concern-panel')).not.toHaveTextContent(/Describe Your Concern/i);
    // No speech recogniser in tests: no Speak button.
    expect(screen.queryByTestId('concern-speak')).toBeNull();
    expect(screen.getByTestId('booking-summary-type')).toHaveTextContent(b.service.concernCard);
    expect(disabled(S)).toBe(true);
    await fireEvent.changeText(input, '   ');
    expect(disabled(S)).toBe(true);
    await fireEvent.changeText(input, 'Brakes squeak');
    expect(screen.getByTestId('concern-counter')).toHaveTextContent('13/500');
    expect(screen.getByTestId('booking-summary-concern')).toHaveTextContent('Brakes squeak');
    expect(screen.queryByTestId('booking-summary-total')).toBeNull();
    expect(disabled(S)).toBe(false);
  });

  it('custom: multi-select with a running subtotal (discounted ?? price); the summary note', async () => {
    await openBookService();
    await step1();
    await fireEvent.press(screen.getByTestId('service-mode-custom'));
    expect(screen.getByTestId('booking-summary-type')).toHaveTextContent(b.service.customCard);
    await fireEvent.press(await screen.findByTestId('service-svc-ac'));
    expect(screen.getByTestId('booking-summary')).toHaveTextContent(/Subtotal₹299/);
    await fireEvent.press(screen.getByTestId('service-svc-oil'));
    expect(screen.getByTestId('booking-summary-total')).toHaveTextContent('₹1,598');
    await fireEvent.press(screen.getByTestId('service-svc-ac'));
    expect(screen.getByTestId('booking-summary-total')).toHaveTextContent('₹1,299');
    expect(screen.getByTestId('booking-summary')).toHaveTextContent(b.service.summaryNote, { exact: false });
  });
});

describe('Step 3 – centre', () => {
  beforeEach(() => {
    bookingBackend.centres = [
      centreRow(),
      centreRow({
        branch_id: 'branch-2',
        vendor_id: 'vendor-2',
        vname: 'Bosch Car Service',
        branch_name: 'Madhapur',
        brand_names: ['Hyundai', 'MG'],
        multibrand: true,
        main_branch: false,
        pin_code: '500081',
        latitude: 17.448,
        longitude: 78.391,
      }),
    ];
  });

  it('search (name / area / pincode), sort, the centre name only (no brands), Head office, "No ratings yet", "—" without coordinates', async () => {
    await openBookService();
    await step1();
    await step2Service();
    const kun = await screen.findByTestId('centre-branch-1');
    expect(kun).toHaveTextContent(/^Kun Hyundai Service Centre/);
    expect(kun).not.toHaveTextContent(/ - Kun Hyundai Kondapur/);
    // No car brand names / chips on the card.
    expect(screen.getByTestId('centre-branch-2')).not.toHaveTextContent(/MG/);
    expect(screen.getByTestId('centre-branch-1-head-office')).toHaveTextContent(b.centre.headOffice);
    expect(kun).toHaveTextContent(new RegExp(b.centre.noRatings));
    expect(screen.getByTestId('centre-branch-1-distance')).toHaveTextContent('—');
    // The vehicle is an MG: no brand filter or ordering (Best Match: head office first) and no hint.
    expect(screen.queryByTestId('centre-branch-1-other-make')).toBeNull();
    const order = () => screen.getAllByTestId(/^centre-branch-\d$/).map(n => n.props.testID);
    expect(order()).toEqual(['centre-branch-1', 'centre-branch-2']);
    await fireEvent.changeText(screen.getByTestId('centre-search'), '500084');
    expect(order()).toEqual(['centre-branch-1']);
    await fireEvent.changeText(screen.getByTestId('centre-search'), 'madhapur');
    expect(order()).toEqual(['centre-branch-2']);
    await fireEvent.changeText(screen.getByTestId('centre-search'), 'zzz');
    expect(screen.getByTestId('centre-empty')).toHaveTextContent(/No service centers found\./);
    expect(screen.getByTestId('centre-empty')).toHaveTextContent(/You can compare distance and service options\./);
    expect(disabled(C)).toBe(true);
  });

  it('My Location → km for centres with coordinates; Nearest sorts by it', async () => {
    await openBookService();
    await step1();
    await step2Service();
    await screen.findByTestId('centre-branch-1');
    await fireEvent.press(screen.getByTestId('centre-my-location'));
    await waitFor(() => expect(screen.getByTestId('centre-branch-2-distance')).toHaveTextContent(/km/));
    expect(screen.getByTestId('centre-branch-1-distance')).toHaveTextContent('—');
    await fireEvent.press(screen.getByTestId('centre-sort-nearest'));
    expect(screen.getByTestId('centre-sort-nearest').props.accessibilityState.checked).toBe(true);
  });

  it('location denied → "Allow location access to see distances." and Best Match stays', async () => {
    const geo = require('@react-native-community/geolocation').default;
    geo.requestAuthorization.mockImplementationOnce((_ok: () => void, err: (e: { code: number }) => void) => err({ code: 1 }));
    await openBookService();
    await step1();
    await step2Service();
    await screen.findByTestId('centre-branch-1');
    await fireEvent.press(screen.getByTestId('centre-my-location'));
    expect(await screen.findByTestId('centre-location-denied')).toHaveTextContent(b.centre.locationDenied);
    expect(screen.getByTestId('centre-sort-best').props.accessibilityState.checked).toBe(true);
  });

  it('Talk to Technician: only after a centre is chosen; off by default; tap toggles on and off; shown in the summary', async () => {
    await openBookService();
    await step1();
    await step2Service();
    expect(screen.queryByTestId('talk-to-technician')).toBeNull();
    await fireEvent.press(await screen.findByTestId('centre-branch-1'));
    const radio = () => screen.getByTestId('talk-to-technician');
    expect(radio().props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.queryByTestId('booking-summary-technician')).toBeNull();
    await fireEvent.press(radio());
    expect(radio().props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('booking-summary-technician')).toHaveTextContent(`${b.service.talkToTechnician}${b.service.summaryTechnicianOn}`);
    await fireEvent.press(radio());
    expect(radio().props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.queryByTestId('booking-summary-technician')).toBeNull();
  });

  it('Talk to Technician with a custom service → talk_to_technician true, item_type from the one constant', async () => {
    await openBookService();
    await step1();
    await fireEvent.press(screen.getByTestId('service-mode-custom'));
    await fireEvent.press(await screen.findByTestId('service-svc-ac'));
    await fireEvent.press(screen.getByTestId(S));
    await fireEvent.press(await screen.findByTestId('centre-branch-1'));
    await fireEvent.press(screen.getByTestId('talk-to-technician'));
    await fireEvent.press(screen.getByTestId(C));
    await screen.findByTestId('book-slot');
    expect(screen.getByTestId('booking-summary-technician')).toBeTruthy();
    await pickFirstSlot();
    await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Kondapur, Hyderabad');
    await fireEvent.press(screen.getByTestId('drop-later'));
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByTestId('booking-success')).toBeTruthy();
    expect(bookingBackend.calls[0].body).toMatchObject({ talk_to_technician: true, concern_text: null });
    expect(bookingBackend.calls[1].body).toEqual([
      { booking_id: BOOKING_ID, item_type: ITEM_TYPE.service, package_id: null, package_name: 'AC Filter Replacement', price: 299, service_id: 'svc-ac' },
    ]);
  });

  it('a concern booking sends concern_text and no booking_packages call', async () => {
    await openBookService();
    await step1();
    await fireEvent.press(screen.getByTestId('service-mode-concern'));
    await fireEvent.changeText(await screen.findByTestId('concern-input'), '  AC not cooling  ');
    await fireEvent.press(screen.getByTestId(S));
    await step3();
    await pickFirstSlot();
    await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Kondapur, Hyderabad');
    await fireEvent.press(screen.getByTestId('drop-later'));
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByTestId('booking-success')).toBeTruthy();
    expect(bookingBackend.calls.map(c => c.table)).toEqual(['service_bookings', 'booking_logistics']);
    expect(bookingBackend.calls[0].body).toMatchObject({ concern_text: 'AC not cooling', talk_to_technician: false });
  });

  it('Next needs a chosen centre', async () => {
    await openBookService();
    await step1();
    await step2Service();
    await screen.findByTestId('centre-branch-1');
    expect(disabled(C)).toBe(true);
    await fireEvent.press(screen.getByTestId('centre-branch-1'));
    expect(disabled(C)).toBe(false);
  });
});

describe('Step 4 – slot, pickup / drop, submit', () => {
  it('no slots → "No slots available for this centre. Choose another centre."', async () => {
    bookingBackend.schedule = { hours: [], holidays: [] };
    await openBookService();
    await step1();
    await step2Service();
    await step3();
    expect(await screen.findByTestId('slots-empty')).toHaveTextContent(b.slot.noSlots, { exact: false });
  });

  it('modes show the right sections; Submit needs a slot and valid pickup / drop', async () => {
    await openBookService();
    await step1();
    await step2Service();
    await step3();
    await pickFirstSlot();
    // Default "Pickup & Drop": pickup + drop sections, phone prefilled from the user.
    expect(screen.getByTestId('pickup-section')).toBeTruthy();
    expect(screen.getByTestId('drop-section')).toBeTruthy();
    expect(screen.getByTestId('pickup-phone').props.value).toBe('9999999999');
    expect(disabled(SUBMIT)).toBe(true);
    await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Kond');
    expect(screen.getByTestId('pickup-text-error')).toHaveTextContent(b.slot.addressTooShort);
    await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Kondapur, Hyderabad');
    await fireEvent.press(screen.getByTestId('drop-later'));
    expect(disabled(SUBMIT)).toBe(false);
    await fireEvent.press(screen.getByTestId('mode-self'));
    expect(screen.queryByTestId('pickup-section')).toBeNull();
    expect(screen.queryByTestId('drop-section')).toBeNull();
    await fireEvent.press(screen.getByTestId('mode-drop'));
    expect(screen.queryByTestId('pickup-section')).toBeNull();
    expect(screen.queryByTestId('drop-same')).toBeNull();
    await fireEvent.press(screen.getByTestId('mode-pickup'));
    expect(screen.getByTestId('pickup-section')).toBeTruthy();
    expect(screen.queryByTestId('drop-section')).toBeNull();
    expect(screen.getByTestId(SUBMIT)).toHaveTextContent(b.submit);
  });

  it('end to end: AC Filter (custom), both, cod, drop later → the 3 calls → Congratulations → My Bookings', async () => {
    bookingBackend.bookings = [
      { id: BOOKING_ID, booking_no: BOOKING_NO, customer_id: UID, status: 'requested', slot_date: '2026-11-30', slot_start: '09:30:00', slot_end: '10:30:00', created_at: new Date().toISOString() },
    ];
    bookingBackend.labels = [
      { booking_id: BOOKING_ID, vehicle_number: 'TS09EV2345', vehicle_label: 'MG ZS EV', center_name: 'Kun Hyundai Service Centre', branch_name: 'Kun Hyundai Kondapur' },
    ];
    await openBookService();
    await step1();
    await step2Service('svc-ac');
    await step3();
    await pickFirstSlot();
    await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Kondapur, Hyderabad, Telangana, India');
    await fireEvent.press(screen.getByTestId('drop-later'));
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByTestId('booking-success')).toBeTruthy();
    expect(screen.getByTestId('booking-success-body')).toHaveTextContent(
      `Booking successfully completed. Your booking number is ${BOOKING_NO}. Kun Hyundai Service Centre will review it shortly.`,
    );
    expect(bookingBackend.calls.map(c => c.table)).toEqual(['service_bookings', 'booking_packages', 'booking_logistics']);
    expect(bookingBackend.calls[0].body).toMatchObject({
      vehicle_id: 'v-1',
      booking_odometer: 1200,
      vendor_id: 'vendor-1',
      vbranch_id: 'branch-1',
      logistics_mode: 'both',
      payment_preference: 'cod',
      concern_text: null,
      talk_to_technician: false,
    });
    expect(bookingBackend.calls[1].body).toEqual([
      { booking_id: BOOKING_ID, item_type: ITEM_TYPE.service, package_id: null, package_name: 'AC Filter Replacement', price: 299, service_id: 'svc-ac' },
    ]);
    expect(bookingBackend.calls[0].body).not.toHaveProperty('status');
    expect(bookingBackend.calls[0].body).not.toHaveProperty('customer_id');
    expect(bookingBackend.calls[2].body).toEqual([
      { booking_id: BOOKING_ID, leg: 'pickup', confirm_later: false, address_text: 'Kondapur, Hyderabad, Telangana, India', contact_phone: '9999999999', address_id: null },
      { booking_id: BOOKING_ID, leg: 'drop', confirm_later: true, address_text: 'To be confirmed after service completion', contact_phone: '9999999999', address_id: null },
    ]);
    expect(screen.getByTestId('booking-success-my-bookings')).toHaveTextContent(b.success.myBookings);
    expect(screen.getByTestId('booking-success-book-another')).toHaveTextContent(b.success.bookAnother);
    await fireEvent.press(screen.getByTestId('booking-success-my-bookings'));
    const card = await screen.findByTestId(`booking-${BOOKING_ID}`);
    expect(card).toHaveTextContent(new RegExp(BOOKING_NO));
    expect(within(card).getByTestId(`booking-${BOOKING_ID}-status`)).toHaveTextContent('Requested');
  });

  it('call 2 keeps failing → the booking is deleted, "nothing was booked" toast, the user stays on step 4', async () => {
    bookingBackend.failPackages = [
      { status: 500, body: { message: 'x' } },
      { status: 500, body: { message: 'x' } },
    ];
    await openBookService();
    await step1();
    await step2Service();
    await step3();
    await pickFirstSlot();
    await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Kondapur, Hyderabad');
    await fireEvent.press(screen.getByTestId('drop-later'));
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByText(b.rolledBack)).toBeTruthy();
    expect(screen.getByTestId('book-slot')).toBeTruthy();
    expect(screen.queryByTestId('booking-partial')).toBeNull();
    expect(bookingBackend.deletes).toEqual([`service_bookings?id=eq.${BOOKING_ID}`]);
  });

  it('call 2 keeps failing and the delete is refused → the support message with the booking number; "Try again" sends only the failed calls', async () => {
    bookingBackend.deleteAllowed = false;
    bookingBackend.failPackages = [
      { status: 500, body: { message: 'x' } },
      { status: 500, body: { message: 'x' } },
    ];
    await openBookService();
    await step1();
    await step2Service();
    await step3();
    await pickFirstSlot();
    await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Kondapur, Hyderabad');
    await fireEvent.press(screen.getByTestId('drop-later'));
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByTestId('booking-partial-message')).toHaveTextContent(
      `We couldn't finish your booking. Please contact support with booking number ${BOOKING_NO}.`,
    );
    await act(async () => {
      await fireEvent.press(screen.getByTestId('booking-partial-action'));
    });
    expect(await screen.findByTestId('booking-success')).toBeTruthy();
    expect(bookingBackend.inserts.bookings).toBe(1);
    expect(bookingBackend.calls.map(c => `${c.table}:${c.status}`)).toEqual([
      'service_bookings:201',
      'booking_packages:500',
      'booking_packages:500',
      'booking_packages:201',
      'booking_logistics:201',
    ]);
  });

  it('Places: hidden without a key; with one, search → pick fills the Address (coordinates kept, not sent)', async () => {
    await openBookService();
    await step1();
    await step2Service();
    await step3();
    await pickFirstSlot();
    expect(screen.queryByTestId('pickup-search')).toBeNull();
    expect(screen.getByTestId('pickup-current-location')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('mode-self'));
    __setPlacesKeyForTests('test-key');
    const tokens: (string | null)[] = [];
    const regions: unknown[] = [];
    const keys: (string | null)[] = [];
    server.use(
      http.post(GOOGLE_PLACES.AUTOCOMPLETE, async ({ request }) => {
        const body = (await request.json()) as { sessionToken: string; includedRegionCodes: string[] };
        tokens.push(body.sessionToken);
        regions.push(body.includedRegionCodes);
        keys.push(request.headers.get('X-Goog-Api-Key'));
        return HttpResponse.json({ suggestions: [{ placePrediction: { placeId: 'ChIJ1', text: { text: 'Kondapur, Hyderabad, Telangana, India' } } }] });
      }),
      http.get(`${GOOGLE_PLACES.DETAILS}/:placeId`, ({ request, params }) => {
        expect(params.placeId).toBe('ChIJ1');
        tokens.push(new URL(request.url).searchParams.get('sessionToken'));
        keys.push(request.headers.get('X-Goog-Api-Key'));
        return HttpResponse.json({ formattedAddress: 'Kondapur, Hyderabad, Telangana 500084, India', location: { latitude: 17.47, longitude: 78.36 } });
      }),
    );
    await fireEvent.press(screen.getByTestId('mode-both'));
    // The search debounce (300 ms of real time) ran inside the next findBy's 1000 ms (G-16, ISS-27): the
    // debounce timer still runs, on the next tick instead. Other timers keep their delay.
    const realSetTimeout = globalThis.setTimeout;
    jest.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void, ms?: number) =>
      realSetTimeout(fn, ms === PLACES_DEBOUNCE_MS ? 0 : ms)) as typeof setTimeout);
    await fireEvent.changeText(await screen.findByTestId('pickup-search'), 'Kondapur');
    await fireEvent.press(await screen.findByTestId('pickup-suggestion-ChIJ1'));
    await waitFor(() => expect(screen.getByTestId('pickup-text').props.value).toBe('Kondapur, Hyderabad, Telangana 500084, India'));
    // One session token for the search and the details.
    expect(tokens.length).toBeGreaterThanOrEqual(2);
    expect(new Set(tokens).size).toBe(1);
    expect(regions[0]).toEqual(['in']);
    expect(new Set(keys)).toEqual(new Set(['test-key']));
  });
});

/* ------------------------------ "Use my current location" (pickup + drop) ------------------------------ */

describe('Step 4 – "Use my current location"', () => {
  const geo = () => require('@react-native-community/geolocation').default;
  const GEOCODED = 'Plot 12, Kondapur, Hyderabad, Telangana 500084, India';
  let geocodeCalls: URL[];
  const withGeocoder = (status = 'OK') => {
    __setPlacesKeyForTests('test-key');
    server.use(
      http.get(GOOGLE_PLACES.GEOCODE, ({ request }) => {
        geocodeCalls.push(new URL(request.url));
        return HttpResponse.json(status === 'OK' ? { status, results: [{ formatted_address: GEOCODED }] } : { status, error_message: 'nope' });
      }),
    );
  };
  beforeEach(() => {
    geocodeCalls = [];
  });

  async function toStep4() {
    await openBookService();
    await step1();
    await step2Service();
    await step3();
    await pickFirstSlot();
  }

  it('pickup: permission → position → reverse geocode → the editable Address; Submit enables exactly as for typing', async () => {
    withGeocoder();
    await toStep4();
    await fireEvent.press(screen.getByTestId('drop-later'));
    expect(disabled(SUBMIT)).toBe(true);
    await fireEvent.press(screen.getByTestId('pickup-current-location'));
    await waitFor(() => expect(screen.getByTestId('pickup-text').props.value).toBe(GEOCODED));
    expect(geocodeCalls[0].searchParams.get('latlng')).toBe('17.4486,78.3908');
    expect(screen.queryByTestId(/^pickup-location-/)).toBeNull();
    expect(disabled(SUBMIT)).toBe(false);
    // Still editable, still validated like typing.
    await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Kond');
    expect(disabled(SUBMIT)).toBe(true);
    await fireEvent.changeText(screen.getByTestId('pickup-text'), GEOCODED);
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByTestId('booking-success')).toBeTruthy();
    const legs = bookingBackend.calls.find(c => c.table === 'booking_logistics')!.body as { leg: string; address_text: string }[];
    expect(legs[0]).toMatchObject({ leg: 'pickup', address_text: GEOCODED });
    // No coordinates are sent (the web sends none).
    expect(JSON.stringify(legs)).not.toMatch(/"(lat|lng|latitude|longitude)"/);
  });

  it('the old bug: a position but no address (no Places key) → a clear message, the cursor in Address; typing then enables Submit', async () => {
    __setPlacesKeyForTests(null);
    await toStep4();
    await fireEvent.press(screen.getByTestId('drop-later'));
    await fireEvent.press(screen.getByTestId('pickup-current-location'));
    expect(await screen.findByTestId('pickup-location-noAddress')).toHaveTextContent(b.slot.locationNoAddress);
    expect(screen.getByTestId('pickup-text').props.value).toBe('');
    expect(disabled(SUBMIT)).toBe(true);
    await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Kondapur, Hyderabad');
    expect(disabled(SUBMIT)).toBe(false);
  });

  it('a Google error is the same "type it below" fallback, never a silent failure', async () => {
    withGeocoder('REQUEST_DENIED');
    await toStep4();
    await fireEvent.press(screen.getByTestId('pickup-current-location'));
    expect(await screen.findByTestId('pickup-location-noAddress')).toBeTruthy();
    expect(screen.getByTestId('pickup-text').props.value).toBe('');
  });

  it('permission denied → message + "Open Settings"; manual entry still works', async () => {
    withGeocoder();
    geo().requestAuthorization.mockImplementationOnce((_ok: () => void, err: (e: { code: number }) => void) => err({ code: 1 }));
    await toStep4();
    await fireEvent.press(screen.getByTestId('drop-later'));
    await fireEvent.press(screen.getByTestId('pickup-current-location'));
    expect(await screen.findByTestId('pickup-location-denied')).toHaveTextContent(b.slot.locationDenied, { exact: false });
    expect(screen.getByTestId('pickup-location-settings')).toHaveTextContent(b.slot.openSettings);
    expect(geocodeCalls).toHaveLength(0);
    await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Kondapur, Hyderabad');
    expect(disabled(SUBMIT)).toBe(false);
  });

  it('no fix in time → the timeout message', async () => {
    withGeocoder();
    geo().getCurrentPosition.mockImplementationOnce((_ok: unknown, err: (e: { code: number; message: string }) => void) => err({ code: 3, message: 'timeout' }));
    await toStep4();
    await fireEvent.press(screen.getByTestId('pickup-current-location'));
    expect(await screen.findByTestId('pickup-location-timeout')).toHaveTextContent(b.slot.locationTimeout);
  });

  it('drop: its own "Use my current location" fills the drop Address and enables Submit', async () => {
    withGeocoder();
    await toStep4();
    await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Madhapur, Hyderabad');
    expect(disabled(SUBMIT)).toBe(true);
    await fireEvent.press(screen.getByTestId('drop-current-location'));
    await waitFor(() => expect(screen.getByTestId('drop-text').props.value).toBe(GEOCODED));
    // Contact number for the drop leg.
    await fireEvent.changeText(screen.getByTestId('drop-phone'), '9876543210');
    await waitFor(() => expect(disabled(SUBMIT)).toBe(false));
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByTestId('booking-success')).toBeTruthy();
    const legs = bookingBackend.calls.find(c => c.table === 'booking_logistics')!.body as { leg: string; address_text: string }[];
    expect(legs).toEqual([
      expect.objectContaining({ leg: 'pickup', address_text: 'Madhapur, Hyderabad' }),
      expect.objectContaining({ leg: 'drop', address_text: GEOCODED, confirm_later: false }),
    ]);
  });

  it('"Same as pickup" after a current-location pickup enables Submit and copies the located address', async () => {
    withGeocoder();
    await toStep4();
    await fireEvent.press(screen.getByTestId('pickup-current-location'));
    await waitFor(() => expect(screen.getByTestId('pickup-text').props.value).toBe(GEOCODED));
    expect(disabled(SUBMIT)).toBe(true);
    await fireEvent.press(screen.getByTestId('drop-same'));
    expect(screen.queryByTestId('drop-text')).toBeNull();
    expect(disabled(SUBMIT)).toBe(false);
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByTestId('booking-success')).toBeTruthy();
    const legs = bookingBackend.calls.find(c => c.table === 'booking_logistics')!.body as { leg: string; address_text: string }[];
    expect(legs.map(l => l.address_text)).toEqual([GEOCODED, GEOCODED]);
  });

  it('"Confirm drop address after service completion" after a current-location pickup enables Submit', async () => {
    withGeocoder();
    await toStep4();
    await fireEvent.press(screen.getByTestId('pickup-current-location'));
    await waitFor(() => expect(screen.getByTestId('pickup-text').props.value).toBe(GEOCODED));
    await fireEvent.press(screen.getByTestId('drop-later'));
    expect(disabled(SUBMIT)).toBe(false);
  });
});

/* ---------------------------------- full screen: no tabs, leave confirm ---------------------------------- */

describe('Book a Service runs without the tab bar', () => {
  let alert: jest.SpyInstance;
  /** Presses a button of the last Alert by its label. */
  const answer = async (label: string) => {
    const buttons = alert.mock.calls.at(-1)[2] as { text: string; onPress?: () => void }[];
    await act(async () => buttons.find(x => x.text === label)?.onPress?.());
  };
  beforeEach(() => {
    alert = jest.spyOn(require('react-native').Alert, 'alert').mockImplementation(() => undefined);
  });
  afterEach(() => alert.mockRestore());

  it('no tab bar on any step; Back on step 1 asks "Leave booking?" — Stay keeps the step, Leave returns to the dashboard with the tabs', async () => {
    await openBookService();
    expect(screen.queryByTestId('tab-bar')).toBeNull();
    await step1();
    expect(screen.queryByTestId('tab-bar')).toBeNull();
    await step2Service();
    expect(screen.queryByTestId('tab-bar')).toBeNull();
    await step3();
    expect(screen.queryByTestId('tab-bar')).toBeNull();
    // Back between steps doesn't ask.
    await fireEvent.press(screen.getByTestId('book-slot-back'));
    await screen.findByTestId('book-centre');
    await fireEvent.press(screen.getByTestId('book-centre-back'));
    await fireEvent.press(await screen.findByTestId('book-services-back'));
    await screen.findByTestId('book-vehicle');
    expect(alert).not.toHaveBeenCalled();
    // Leaving the flow does.
    await fireEvent.press(screen.getByTestId('light-screen-back'));
    expect(alert).toHaveBeenCalledWith(b.leaveTitle, b.leaveBody, expect.any(Array));
    await answer(b.leaveStay);
    expect(screen.getByTestId('book-vehicle')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('light-screen-back'));
    await answer(b.leaveConfirm);
    expect(await screen.findByTestId('dashboard')).toBeTruthy();
    expect(screen.getByTestId('tab-bar')).toBeTruthy();
  });

  it('an untouched step 1 leaves without asking; once a vehicle is chosen, it asks', async () => {
    await openBookService();
    await fireEvent.press(screen.getByTestId('light-screen-back'));
    expect(await screen.findByTestId('dashboard')).toBeTruthy();
    expect(alert).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('tile-book-service'));
    await fireEvent.press(await screen.findByTestId('book-vehicle-v-2'));
    await fireEvent.press(screen.getByTestId('booking-close'));
    expect(alert).toHaveBeenCalledWith(b.leaveTitle, b.leaveBody, expect.any(Array));
  });

  it('the only vehicle, picked automatically, is not a user choice: no confirm', async () => {
    bookingBackend.bookableIds = ['v-1'];
    await openBookService();
    await waitFor(() => expect(screen.getByTestId('book-vehicle-v-1').props.accessibilityState).toMatchObject({ checked: true }));
    await fireEvent.press(screen.getByTestId('booking-close'));
    expect(await screen.findByTestId('dashboard')).toBeTruthy();
    expect(alert).not.toHaveBeenCalled();
  });

  it('Close (X) on any step uses the same confirm', async () => {
    await openBookService();
    await step1();
    await step2Service();
    await fireEvent.press(screen.getByTestId('booking-close'));
    expect(alert).toHaveBeenCalledWith(b.leaveTitle, b.leaveBody, expect.any(Array));
    expect(alert.mock.calls[0][2].map((x: { text: string }) => x.text)).toEqual([b.leaveStay, b.leaveConfirm]);
    await answer(b.leaveStay);
    expect(screen.getByTestId('book-centre')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('booking-close'));
    await answer(b.leaveConfirm);
    expect(await screen.findByTestId('dashboard')).toBeTruthy();
    expect(screen.getByTestId('tab-bar')).toBeTruthy();
  });

  it('success: no confirm, no tabs, no back / close, exactly "Go to My Bookings" and "Book another"; the tabs return on My Bookings', async () => {
    await openBookService();
    await step1();
    await step2Service();
    await step3();
    await pickFirstSlot();
    await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Kondapur, Hyderabad');
    await fireEvent.press(screen.getByTestId('drop-later'));
    await fireEvent.press(screen.getByTestId(SUBMIT));
    const success = await screen.findByTestId('booking-success');
    expect(alert).not.toHaveBeenCalled();
    expect(screen.queryByTestId('tab-bar')).toBeNull();
    expect(within(success).queryByTestId('light-screen-back')).toBeNull();
    expect(within(success).queryByTestId('booking-close')).toBeNull();
    expect(within(success).getAllByRole('button').map(n => n.props.testID)).toEqual(['booking-success-my-bookings', 'booking-success-book-another']);
    expect(screen.getByTestId('booking-success-book-another')).toHaveTextContent(b.success.bookAnother);
    await fireEvent.press(screen.getByTestId('booking-success-my-bookings'));
    await screen.findByTestId('my-bookings');
    expect(screen.getByTestId('tab-bar')).toBeTruthy();
  });

  it('"Book another" starts a fresh flow, still without tabs', async () => {
    await openBookService();
    await step1();
    await step2Service();
    await step3();
    await pickFirstSlot();
    await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Kondapur, Hyderabad');
    await fireEvent.press(screen.getByTestId('drop-later'));
    await fireEvent.press(screen.getByTestId(SUBMIT));
    await fireEvent.press(await screen.findByTestId('booking-success-book-another'));
    expect(await screen.findByTestId('book-vehicle')).toBeTruthy();
    expect(screen.queryByTestId('tab-bar')).toBeNull();
  });
});
