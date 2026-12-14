/**
 * Item 10: a vehicle with a booking in process (any status except delivered / cancelled / rejected) can't
 * be booked again: badge + message on Choose Vehicle, a re-check right before the insert, and the
 * server's own refusal mapped to the same message. MSW only.
 */
import { http, HttpResponse } from 'msw';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ENDPOINTS } from '@/api/endpoints';
import { strings } from '@/constants/strings';
import { bookingBackend } from '../../../test/msw/booking';
import { server } from '../../../test/msw/server';
import { urls } from '../../../test/msw/urls';
import { isDisabled, openBookService, step1, step2Service, step3 } from '../../../test/bookingFlow';
import { resetAppState } from '../../../test/render';

const t = strings.bookService.vehicle;
const SUBMIT = 'book-slot-next';
const { REST } = ENDPOINTS.SUPABASE;

beforeEach(() => resetAppState());
afterEach(() => resetAppState());

const booking = (id: string, vehicle_id: string, status: string | null) => ({ id, booking_no: `BK-${id}`, vehicle_id, status, customer_id: 'u-1' });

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

describe('Choose Vehicle: a vehicle with a booking in process', () => {
  it('shows "Booking in process", can\'t be selected, and a tap explains why; a closed booking does not block', async () => {
    bookingBackend.bookings = [booking('a', 'v-1', 'picked_up'), booking('b', 'v-2', 'delivered'), booking('c', 'v-2', 'cancelled')];
    await openBookService();
    expect(await screen.findByTestId('book-vehicle-v-1-in-process')).toHaveTextContent(t.inProcessBadge);
    expect(screen.queryByTestId('book-vehicle-v-2-in-process')).toBeNull();
    // Filtered on the server by vehicle_id and status.
    expect(bookingBackend.openChecks.at(-1)).toBe('in.(v-1,v-2)');

    const card = screen.getByTestId('book-vehicle-v-1');
    expect(card.props.accessibilityState).toMatchObject({ selected: false });
    expect(card.props.accessibilityLabel).toContain(t.inProcessBadge);
    expect(card.props.accessibilityHint).toBe(t.inProcessMessage);
    expect(screen.queryByTestId('book-vehicle-in-process-message')).toBeNull();
    await fireEvent.press(card);
    expect(screen.getByTestId('book-vehicle-in-process-message')).toHaveTextContent(t.inProcessMessage);
    expect(screen.getByTestId('book-vehicle-v-1').props.accessibilityState).toMatchObject({ selected: false });
    expect(screen.queryByTestId('book-odometer')).toBeNull();
    expect(isDisabled('book-vehicle-next')).toBe(true);

    // The other vehicle (only closed bookings) is bookable as usual; the message goes away.
    await step1('v-2');
    expect(screen.queryByTestId('book-vehicle-in-process-message')).toBeNull();
  });

  it('an unknown or missing status counts as in process', async () => {
    bookingBackend.bookings = [booking('a', 'v-1', 'on_hold'), booking('b', 'v-2', null)];
    await openBookService();
    expect(await screen.findByTestId('book-vehicle-v-1-in-process')).toBeTruthy();
    expect(screen.getByTestId('book-vehicle-v-2-in-process')).toBeTruthy();
  });

  it('a single vehicle with a booking in process is not preselected', async () => {
    bookingBackend.bookableIds = ['v-1'];
    bookingBackend.bookings = [booking('a', 'v-1', 'requested')];
    await openBookService();
    expect(await screen.findByTestId('book-vehicle-v-1-in-process')).toBeTruthy();
    expect(screen.getByTestId('book-vehicle-v-1').props.accessibilityState).toMatchObject({ selected: false });
    expect(screen.queryByTestId('book-odometer')).toBeNull();
  });
});

describe('Submit: re-checked right before the insert', () => {
  it('booked since step 1 → the same message, and no booking is inserted', async () => {
    await toStep4Ready();
    bookingBackend.bookings = [booking('z', 'v-1', 'requested')];
    const checksBefore = bookingBackend.openChecks.length;
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByText(t.inProcessMessage)).toBeTruthy();
    expect(bookingBackend.openChecks.slice(checksBefore)).toContain('in.(v-1)');
    expect(bookingBackend.calls.filter(c => c.table === REST.SERVICE_BOOKINGS)).toHaveLength(0);
    expect(bookingBackend.inserts.bookings).toBe(0);
  });

  it('the server refuses it (unique violation) → the same message', async () => {
    bookingBackend.failBooking = [{ status: 409, body: { code: '23505', message: 'duplicate key value violates unique constraint "one_open_booking_per_vehicle"' } }];
    await toStep4Ready();
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByText(t.inProcessMessage)).toBeTruthy();
    expect(bookingBackend.inserts.bookings).toBe(0);
  });

  it('the server refuses it with a message saying so → the same message', async () => {
    bookingBackend.failBooking = [{ status: 400, body: { code: 'P0001', message: 'Vehicle already has an active booking' } }];
    await toStep4Ready();
    await fireEvent.press(screen.getByTestId(SUBMIT));
    expect(await screen.findByText(t.inProcessMessage)).toBeTruthy();
  });

  it('the re-check itself fails → the submit stops with the usual error (never inserts blind)', async () => {
    await toStep4Ready();
    server.use(
      http.get(urls.table(REST.SERVICE_BOOKINGS), ({ request }) =>
        new URL(request.url).searchParams.get('vehicle_id') ? HttpResponse.json({ message: 'boom' }, { status: 500 }) : undefined,
      ),
    );
    await fireEvent.press(screen.getByTestId(SUBMIT));
    await waitFor(() => expect(screen.getByTestId(SUBMIT).props.accessibilityState?.busy).not.toBe(true));
    expect(screen.queryByTestId('booking-success')).toBeNull();
    expect(bookingBackend.inserts.bookings).toBe(0);
  });
});
