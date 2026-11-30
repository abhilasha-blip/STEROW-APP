/**
 * Book a Service, integration edges (docs/e2e-test-report.md, BS-*): the real app tree with MSW. Lists that
 * fail or load slowly, submit offline / 5xx / lost response, Close during submit. "BUG" / "GAP" in a name
 * pins current behaviour the report flags. Fake data only.
 */
import { http, HttpResponse, delay } from 'msw';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ENDPOINTS } from '@/api/endpoints';
import { strings } from '@/constants/strings';
import { bookingBackend, BOOKING_ID, BOOKING_NO } from '../../../test/msw/booking';
import { server } from '../../../test/msw/server';
import { urls } from '../../../test/msw/urls';
import { isDisabled, openBookService, step1, step2Service, step3 } from '../../../test/bookingFlow';
import { resetAppState } from '../../../test/render';

const b = strings.bookService;
const SUBMIT = 'book-slot-next';
const { REST, RPC } = ENDPOINTS.SUPABASE;

let alert: jest.SpyInstance;
beforeEach(() => {
  resetAppState();
  alert = jest.spyOn(require('react-native').Alert, 'alert').mockImplementation(() => undefined);
});
afterEach(() => {
  alert.mockRestore();
  resetAppState();
});

const answer = async (label: string) => {
  const buttons = alert.mock.calls.at(-1)[2] as { text: string; onPress?: () => void }[];
  await act(async () => buttons.find(x => x.text === label)?.onPress?.());
};

async function toStep4Ready() {
  await openBookService();
  await step1();
  await step2Service();
  await step3();
  await fireEvent.press((await screen.findAllByTestId(/^date-/))[0]);
  await fireEvent.press((await screen.findAllByTestId(/^slot-\d/))[0]);
  await fireEvent.changeText(screen.getByTestId('pickup-text'), 'Kondapur, Hyderabad');
  await fireEvent.press(screen.getByTestId('drop-later'));
  await waitFor(() => expect(isDisabled(SUBMIT)).toBe(false));
}

describe('BS lists: failure and slow loading', () => {
  it('BS-V-01 vehicle list fails → message + Retry; Retry recovers', async () => {
    let fail = true;
    server.use(http.post(urls.rpc(RPC.MY_BOOKABLE_VEHICLES), () => (fail ? HttpResponse.json({ message: 'denied' }, { status: 403 }) : undefined)));
    await openBookService();
    expect(await screen.findByTestId('book-vehicle-error')).toHaveTextContent(new RegExp(b.vehicle.error));
    fail = false;
    await fireEvent.press(screen.getByText(b.vehicle.retry));
    expect(await screen.findByTestId('book-vehicle-v-1')).toBeTruthy();
  });

  it('BS-V-02 GAP: the previous-reading call fails → error text, Next stays disabled, and there is no Retry for it', async () => {
    server.use(http.post(urls.rpc(RPC.VEHICLE_LATEST_ODOMETER), () => HttpResponse.json({ message: 'x' }, { status: 400 })));
    await openBookService();
    await fireEvent.press(await screen.findByTestId('book-vehicle-v-1'));
    await waitFor(() => expect(screen.getByTestId('book-odometer-previous')).toHaveTextContent(b.vehicle.error));
    await fireEvent.changeText(screen.getByTestId('book-odometer-input'), '5000');
    expect(isDisabled('book-vehicle-next')).toBe(true);
    expect(screen.queryAllByText(b.vehicle.retry)).toHaveLength(0);
  });

  it('BS-V-03 a vehicle with no recorded reading (null) → "Previous reading: 0 km", 0 accepted', async () => {
    bookingBackend.odometer = null;
    await openBookService();
    await fireEvent.press(await screen.findByTestId('book-vehicle-v-1'));
    await screen.findByText(b.vehicle.previousReading('0'));
    await fireEvent.changeText(screen.getByTestId('book-odometer-input'), '0');
    await waitFor(() => expect(isDisabled('book-vehicle-next')).toBe(false));
  });

  it('BS-C-01 centre list fails → error + Retry; slow list shows the spinner first', async () => {
    let mode: 'fail' | 'slow' = 'fail';
    server.use(
      http.post(urls.rpc(RPC.BOOKING_CENTERS), async () => {
        if (mode === 'fail') {
          return HttpResponse.json({ message: 'x' }, { status: 400 });
        }
        await delay(300);
        return undefined;
      }),
    );
    await openBookService();
    await step1();
    await fireEvent.press(screen.getByTestId('service-mode-custom'));
    await fireEvent.press(await screen.findByTestId('service-svc-ac'));
    await fireEvent.press(screen.getByTestId('book-services-next'));
    expect(await screen.findByTestId('centre-error')).toBeTruthy();
    mode = 'slow';
    await fireEvent.press(screen.getByText(b.retry));
    expect(await screen.findByTestId('centre-loading')).toBeTruthy();
    expect(await screen.findByTestId('centre-branch-1', {}, { timeout: 3000 })).toBeTruthy();
  });

  it('BS-C-02 search with regex / SQL special characters never crashes and shows the empty state', async () => {
    await openBookService();
    await step1();
    await step2Service();
    await screen.findByTestId('centre-branch-1');
    for (const q of ['(', '*', '.*', '%', "'; drop", '\\', '[a-', '😀']) {
      await fireEvent.changeText(screen.getByTestId('centre-search'), q);
      expect({ q, empty: !!screen.queryByTestId('centre-empty') }).toEqual({ q, empty: true });
    }
    await fireEvent.changeText(screen.getByTestId('centre-search'), '  KONDAPUR  ');
    expect(screen.getByTestId('centre-branch-1')).toBeTruthy();
  });

  it('BS-SL-07 schedule fails → "couldn\'t load" + Retry; Submit disabled', async () => {
    server.use(http.post(urls.rpc(RPC.BOOKING_BRANCH_SCHEDULE), () => HttpResponse.json({ message: 'x' }, { status: 400 })));
    await openBookService();
    await step1();
    await step2Service();
    await step3();
    expect(await screen.findByTestId('slots-error')).toBeTruthy();
    expect(isDisabled(SUBMIT)).toBe(true);
  });
});

describe('BS submit failures', () => {
  it('BS-SUB-01 offline on call 1 → the network message, still on step 4, nothing else sent', async () => {
    await toStep4Ready();
    server.use(http.post(urls.table(REST.SERVICE_BOOKINGS), () => HttpResponse.error()));
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByText(strings.errors.network)).toBeTruthy();
    expect(screen.getByTestId('book-slot')).toBeTruthy();
    expect(bookingBackend.calls).toEqual([]);
  });

  it('BS-SUB-02 5xx on call 1 → a readable message (no raw code), still on step 4', async () => {
    bookingBackend.failBooking = [{ status: 503, body: { code: 'PGRST000', message: 'connection pool exhausted' } }];
    await toStep4Ready();
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByText(strings.errors.generic)).toBeTruthy();
    expect(screen.queryByText(/PGRST|pool/)).toBeNull();
    expect(bookingBackend.calls.map(c => c.table)).toEqual(['service_bookings']);
  });

  it('BS-SUB-03 BUG: call 1 is saved but its response is lost → a second Submit creates a SECOND booking', async () => {
    await toStep4Ready();
    let first = true;
    server.use(
      http.post(urls.table(REST.SERVICE_BOOKINGS), async () => {
        bookingBackend.inserts.bookings += 1; // the server committed the row…
        if (first) {
          first = false;
          return HttpResponse.error(); // …but the app never hears back (timeout / dropped connection)
        }
        return HttpResponse.json({ id: BOOKING_ID, booking_no: BOOKING_NO }, { status: 201 });
      }),
    );
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByText(strings.errors.network)).toBeTruthy();
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByTestId('booking-success')).toBeTruthy();
    expect(bookingBackend.inserts.bookings).toBe(2); // no idempotency key: two bookings for one intent
  });

  it('BS-SUB-04 double tap on Submit → one booking', async () => {
    await toStep4Ready();
    server.use(
      http.post(urls.table(REST.SERVICE_BOOKINGS), async () => {
        await delay(200);
        return undefined;
      }),
    );
    await fireEvent.press(screen.getByTestId(SUBMIT));
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByTestId('booking-success', {}, { timeout: 3000 })).toBeTruthy();
    expect(bookingBackend.inserts.bookings).toBe(1);
  });

  it('BS-SUB-05 UX: Close during submit offers "Leave … progress will be lost", yet the booking completes and Congratulations replaces the dashboard', async () => {
    await toStep4Ready();
    let release!: () => void;
    const gate = new Promise<void>(r => (release = r));
    server.use(
      http.post(urls.table(REST.SERVICE_BOOKINGS), async () => {
        await gate;
        return undefined;
      }),
    );
    await fireEvent.press(screen.getByTestId(SUBMIT));
    await waitFor(() => expect(screen.getByTestId(SUBMIT).props.accessibilityState).toMatchObject({ busy: true }));
    // Close stays enabled while submitting and asks the usual "Leave booking? Your progress will be lost."
    await fireEvent.press(screen.getByTestId('booking-close'));
    expect(alert).toHaveBeenCalledWith(b.leaveTitle, b.leaveBody, expect.any(Array));
    await answer(b.leaveConfirm);
    expect(await screen.findByTestId('dashboard')).toBeTruthy();
    await act(async () => {
      release();
    });
    // The request was not cancelled: the booking exists and the user is pulled to Congratulations.
    expect(await screen.findByTestId('booking-success')).toBeTruthy();
    expect(bookingBackend.inserts.bookings).toBe(1);
  });

  it('BS-SUB-06 403 RLS on call 1 → the permission message', async () => {
    bookingBackend.failBooking = [{ status: 403, body: { code: '42501', message: 'new row violates row-level security policy' } }];
    await toStep4Ready();
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByText(strings.errors.notAllowed)).toBeTruthy();
  });
});

describe('BS state reset', () => {
  it('BS-NAV-01 after Leave, re-opening starts empty (no vehicle, odometer, concern)', async () => {
    await openBookService();
    await step1();
    await fireEvent.press(screen.getByTestId('booking-close'));
    await answer(b.leaveConfirm);
    await fireEvent.press(await screen.findByTestId('tile-book-service'));
    await screen.findByTestId('book-vehicle');
    expect(screen.getByTestId('book-vehicle-v-1').props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.queryByTestId('book-odometer-input')?.props.value ?? '').toBe('');
  });
});
