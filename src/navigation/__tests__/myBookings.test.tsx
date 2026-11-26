import { http, HttpResponse } from 'msw';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { getSupabase, __resetSupabaseForTests } from '@/api/supabase';
import { strings } from '@/constants/strings';
import { remainingLabel } from '@/hooks/booking/useAcceptCountdown';
import { BOOKING_ID, BOOKING_NO, bookingBackend } from '../../../test/msw/booking';
import { makeSession, resetMyVehicles, setOnboardingBackend, UID, vehicleRow } from '../../../test/msw/fixtures';
import { server } from '../../../test/msw/server';
import { urls } from '../../../test/msw/urls';
import { renderApp, resetAppState } from '../../../test/render';

const t = strings.myBookings;

beforeEach(resetAppState);
afterEach(resetAppState);

const row = (i: number, status = 'requested', createdAt = new Date().toISOString()) => ({
  id: i === 0 ? BOOKING_ID : `b-${i}`,
  booking_no: i === 0 ? BOOKING_NO : `BK-${String(i).padStart(8, '0')}`,
  customer_id: UID,
  vehicle_id: 'v-1',
  vendor_id: 'vendor-1',
  vbranch_id: 'branch-1',
  status,
  slot_date: '2026-11-30',
  slot_start: '09:30:00',
  slot_end: '10:30:00',
  logistics_mode: 'both',
  payment_preference: 'cod',
  concern_text: null,
  talk_to_technician: false,
  booking_odometer: 1200,
  created_at: createdAt,
});

async function signedIn() {
  setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 1 });
  resetMyVehicles([vehicleRow('v-1', 'TS09EV2345')]);
  await getSupabase().auth.setSession(makeSession());
  __resetSupabaseForTests();
  await renderApp();
  await screen.findByTestId('dashboard-menu');
}

async function openMyBookings() {
  await signedIn();
  await fireEvent.press(screen.getByTestId('dashboard-menu'));
  await fireEvent.press(await screen.findByTestId('drawer-bookings'));
  await screen.findByTestId('my-bookings');
}

describe('My Bookings', () => {
  it('empty state', async () => {
    await openMyBookings();
    expect(await screen.findByTestId('my-bookings-empty')).toHaveTextContent(t.emptyTitle, { exact: false });
  });

  it('cards: booking no, vehicle, centre, date + slot, status; 25 per page with "Load more"', async () => {
    bookingBackend.bookings = Array.from({ length: 30 }, (_, i) => row(i));
    bookingBackend.labels = [{ booking_id: BOOKING_ID, vehicle_number: 'TS09EV2345', vehicle_label: 'MG ZS EV', center_name: 'Kun Hyundai Service Centre', branch_name: 'Kondapur' }];
    await openMyBookings();
    const card = await screen.findByTestId(`booking-${BOOKING_ID}`);
    expect(card).toHaveTextContent(/BK-71390C91/);
    expect(card).toHaveTextContent(/TS09EV2345 · MG ZS EV/);
    expect(card).toHaveTextContent(/Kun Hyundai Service Centre - Kondapur/);
    expect(card).toHaveTextContent(/30 Nov 2026 · 9:30 AM – 10:30 AM/);
    expect(within(card).getByTestId(`booking-${BOOKING_ID}-status`)).toHaveTextContent('Requested');
    await fireEvent.press(screen.getByTestId('my-bookings-more'));
    // Page 2 starts at 25 and is the last one (5 rows): no more "Load more".
    await waitFor(() => expect(screen.queryByTestId('my-bookings-more')).toBeNull());
    expect(bookingBackend.listPages).toContain(25);
  });

  it('an unknown status is shown title-cased (no crash)', async () => {
    bookingBackend.bookings = [row(0, 'awaiting_parts')];
    await openMyBookings();
    expect(await screen.findByTestId(`booking-${BOOKING_ID}-status`)).toHaveTextContent('Awaiting Parts');
  });

  it('detail: waiting banner with countdown, services, legs, staff, the status log; actions disabled "Coming soon"', async () => {
    bookingBackend.bookings = [row(0)];
    bookingBackend.labels = [{ booking_id: BOOKING_ID, vehicle_number: 'TS09EV2345', vehicle_label: 'MG ZS EV', center_name: 'Kun Hyundai Service Centre', branch_name: 'Kondapur', branch_address: 'Road 1, Kondapur' }];
    bookingBackend.packageRows = [{ id: 'p1', booking_id: BOOKING_ID, item_type: 'package', package_id: 'pkg-basic', package_name: 'Basic Service', price: 1599 }];
    bookingBackend.legs = [
      { booking_id: BOOKING_ID, leg: 'pickup', confirm_later: false, address_text: 'Kondapur, Hyderabad', contact_phone: '9999999999' },
      { booking_id: BOOKING_ID, leg: 'drop', confirm_later: true, address_text: 'To be confirmed after service completion', contact_phone: '9999999999' },
    ];
    bookingBackend.history = [{ id: 'h1', booking_id: BOOKING_ID, from_status: null, to_status: 'requested', note: 'Booking created', created_at: new Date().toISOString() }];
    await openMyBookings();
    await fireEvent.press(await screen.findByTestId(`booking-${BOOKING_ID}`));
    await screen.findByTestId('booking-detail');
    expect(await screen.findByTestId('booking-waiting')).toHaveTextContent(/Waiting for the center to accept · \d:\d\d/);
    expect(screen.getByTestId('booking-detail-services')).toHaveTextContent(/Basic Service₹1,599/);
    expect(screen.getByTestId('booking-detail-services')).toHaveTextContent(new RegExp(`${t.consultation}${t.notRequested}`));
    expect(screen.getByTestId('booking-detail-legs')).toHaveTextContent(new RegExp(t.confirmLater));
    expect(screen.getByTestId('booking-detail-legs')).toHaveTextContent(new RegExp(`${t.driver}${t.notAssigned}`));
    expect(screen.getByTestId('booking-detail-timeline')).toHaveTextContent(/RequestedBooking created/);
    expect(screen.getByTestId('booking-detail-centre')).toHaveTextContent(/Road 1, Kondapur/);
    for (const label of [t.reschedule, t.cancel, t.changeDrop]) {
      expect(screen.getByTestId(`booking-action-${label}`).props.accessibilityState).toMatchObject({ disabled: true });
    }
    expect(screen.getByTestId('booking-actions-soon')).toHaveTextContent(t.comingSoon);
  });

  it('countdown: created_at + 10 minutes, then gone', () => {
    const created = '2026-11-26T07:54:39Z';
    const at = (s: number) => Date.parse(created) + s * 1000;
    expect(remainingLabel(created, at(57))).toBe('9:03');
    expect(remainingLabel(created, at(599))).toBe('0:01');
    expect(remainingLabel(created, at(600))).toBeNull();
    expect(remainingLabel('nonsense', at(0))).toBeNull();
  });
});

describe('permissions (my_permissions via menus)', () => {
  const MENUS = [
    { id: 'm-book', path: '/my-services/book-service', route_path: null },
    { id: 'm-bookings', path: '/my-services/my-bookings', route_path: null },
  ];
  const perm = (menu_id: string, can_view: boolean, can_create: boolean) => ({ menu_id, can_view, can_create, can_edit: false, can_delete: false });

  it('Book Service needs view + create, My Bookings view; denied → hidden', async () => {
    bookingBackend.menus = MENUS;
    server.use(http.post(urls.myPermissions, () => HttpResponse.json([perm('m-book', true, false), perm('m-bookings', false, false)])));
    await signedIn();
    await waitFor(() => expect(screen.queryByTestId('tile-book-service')).toBeNull());
    await fireEvent.press(screen.getByTestId('dashboard-menu'));
    await screen.findByTestId('drawer');
    expect(screen.queryByTestId('drawer-services')).toBeNull();
    expect(screen.queryByTestId('drawer-bookings')).toBeNull();
  });

  it('allowed (the web capture: Book Service view + create, My Bookings view) → shown', async () => {
    bookingBackend.menus = MENUS;
    server.use(http.post(urls.myPermissions, () => HttpResponse.json([perm('m-book', true, true), perm('m-bookings', true, false)])));
    await signedIn();
    expect(await screen.findByTestId('tile-book-service')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('dashboard-menu'));
    expect(await screen.findByTestId('drawer-services')).toBeTruthy();
    expect(screen.getByTestId('drawer-bookings')).toBeTruthy();
  });
});
