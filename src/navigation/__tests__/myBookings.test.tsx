import { http, HttpResponse } from 'msw';
import { bookingService } from '@/services/bookingService';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { getSupabase, __resetSupabaseForTests } from '@/api/supabase';
import { strings } from '@/constants/strings';
import { StyleSheet } from 'react-native';
import { BOOKING_STATUSES, BOOKING_STATUS_LABELS, BOOKINGS_SEARCH_MAX_PAGES } from '@/constants/bookingEnums';
import { remainingLabel } from '@/hooks/booking/useAcceptCountdown';
import { BOOKING_ID, BOOKING_NO, bookingBackend } from '../../../test/msw/booking';
import { makeSession, resetMyVehicles, setOnboardingBackend, UID, vehicleRow } from '../../../test/msw/fixtures';
import { server } from '../../../test/msw/server';
import { urls } from '../../../test/msw/urls';
import BookingDetailScreen from '@/screens/app/bookings/BookingDetailScreen';
import BookingDetailsScreen from '@/screens/app/bookings/BookingDetailsScreen';
import { __setBookingDetailPreview } from '@/config/bookingDetail';
import { queryKeys } from '@/hooks/api/queryKeys';
import { BOOKING_DETAIL_SECTIONS } from '@/types/bookingDetail';
import { useAuthStore } from '@/store/auth.store';
import { renderApp, resetAppState } from '../../../test/render';
import { noRetry, renderScreen } from '../../../test/renderScreen';
import { sectionContent, toggleSection } from '../../../test/bookingDetails';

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
  technician_id: null,
  created_at: createdAt,
});

const label = (i: number, over: Record<string, unknown> = {}) => ({
  booking_id: i === 0 ? BOOKING_ID : `b-${i}`,
  vehicle_number: 'TS09EV2345',
  vehicle_label: 'MG ZS EV',
  center_name: 'Kun Hyundai Service Centre',
  branch_name: 'Kondapur',
  ...over,
});

/**
 * The API-backed booking detail (BookingDetailScreen), rendered on its own: a My Bookings card now opens
 * Booking Details (the UI-phase screen, fixtures), so this screen is no longer reached by tapping a card.
 */
async function renderDetail() {
  await getSupabase().auth.setSession(makeSession());
  __resetSupabaseForTests();
  useAuthStore.setState({ user: { id: UID, fullName: 'Test User', phone: '9876543210', roles: ['user'], permissions: [] } });
  await renderScreen(BookingDetailScreen, { id: BOOKING_ID });
}

async function openDetail() {
  await renderDetail();
  await screen.findByTestId('booking-detail');
}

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
    expect(screen.getByTestId('my-bookings-count')).toHaveTextContent(t.records(0));
    expect(screen.getByTestId('my-bookings')).toHaveTextContent(t.subtitle, { exact: false });
    // Exactly this text (the role sentence is gone).
    expect(screen.getByTestId('my-bookings-subtitle')).toHaveTextContent('Your bookings and their progress.', { exact: true });
  });

  it('cards: booking no, vehicle, centre, booked date + time, slot, status; "N records"; 25 per page with "Load more"', async () => {
    bookingBackend.bookings = Array.from({ length: 30 }, (_, i) => row(i, 'requested', i === 0 ? '2026-12-01T06:00:58Z' : undefined));
    bookingBackend.labels = [{ booking_id: BOOKING_ID, vehicle_number: 'TS09AB1234', vehicle_label: 'Hyundai Verna 1.6 VTVT SX', center_name: 'Kun Hyundai Service Centre', branch_name: 'Kondapur' }];
    await openMyBookings();
    const card = await screen.findByTestId(`booking-${BOOKING_ID}`);
    // Line 1: order ID (booking_no) · plate; line 2: make, model, variant.
    expect(within(card).getByTestId(`booking-${BOOKING_ID}-line1`)).toHaveTextContent('BK-71390C91 · TS09AB1234', { exact: true });
    expect(within(card).getByTestId(`booking-${BOOKING_ID}-line2`)).toHaveTextContent('Hyundai Verna 1.6 VTVT SX', { exact: true });
    expect(card.props.accessibilityLabel).toMatch(/^BK-71390C91 · TS09AB1234, Hyundai Verna 1.6 VTVT SX, Requested, /);
    expect(card).toHaveTextContent(/Kun Hyundai Service Centre - Kondapur/);
    expect(card).toHaveTextContent(/30 Nov 2026 · 9:30 AM – 10:30 AM/);
    expect(within(card).getByTestId(`booking-${BOOKING_ID}-date`)).toHaveTextContent(`${t.date}: 01 Dec 2026, 11:30 AM`); // IST
    expect(within(card).getByTestId(`booking-${BOOKING_ID}-status`)).toHaveTextContent('Requested');
    expect(screen.getByTestId('my-bookings-count')).toHaveTextContent(t.records(30)); // the server's exact count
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

  it('detail: "Center hasn\'t accepted yet" with the countdown, services, legs, staff, the log; Requested actions disabled "Coming soon"', async () => {
    bookingBackend.bookings = [row(0)];
    bookingBackend.labels = [label(0, { branch_address: 'Road 1, Kondapur' })];
    bookingBackend.packageRows = [{ id: 'p1', booking_id: BOOKING_ID, item_type: 'package', package_id: 'pkg-basic', package_name: 'Basic Service', price: 1599 }];
    bookingBackend.packages = [{ id: 'pkg-basic', name: 'Basic Service', description: null, price: 1599, discounted_price: null, service_names: ['Engine oil', 'Oil filter'] }];
    bookingBackend.legs = [
      { booking_id: BOOKING_ID, leg: 'pickup', confirm_later: false, address_text: 'Kondapur, Hyderabad', contact_phone: '9999999999' },
      { booking_id: BOOKING_ID, leg: 'drop', confirm_later: true, address_text: 'To be confirmed after service completion', contact_phone: '9999999999' },
    ];
    bookingBackend.history = [{ id: 'h1', booking_id: BOOKING_ID, from_status: null, to_status: 'requested', note: 'Booking created', created_at: '2026-12-01T06:00:58Z' }];
    await openDetail();
    expect(await screen.findByTestId('booking-waiting')).toHaveTextContent(/Center hasn't accepted yet · \d:\d\d/);
    expect(screen.getByTestId('booking-waiting')).toHaveTextContent(t.waitingHelp, { exact: false });
    expect(screen.getByTestId('booking-detail-services')).toHaveTextContent(/📦 Basic Service₹1,599• Engine oil• Oil filter/);
    // No "Consultation" (Talk to Technician) row.
    expect(screen.getByTestId('booking-detail-services')).not.toHaveTextContent(/Consultation|Talk to Technician/);
    expect(screen.getByTestId('booking-detail')).toHaveTextContent(new RegExp(`${t.odometer}1200 km`));
    expect(screen.getByTestId('booking-detail')).toHaveTextContent(new RegExp(`${t.logisticsSummary}Pickup & Drop`));
    expect(screen.getByTestId('booking-detail-legs')).toHaveTextContent(new RegExp(t.confirmLater));
    expect(screen.getByTestId('booking-detail-legs')).toHaveTextContent(new RegExp(`${t.driver}${t.notAssigned}`));
    expect(screen.getByTestId('booking-detail-timeline')).toHaveTextContent('Requested — Booking created01 Dec 2026, 11:30 AM', { exact: false });
    expect(screen.getByTestId('booking-detail-centre')).toHaveTextContent(/Road 1, Kondapur/);
    // No technician yet: the web's two estimate lines; no invoice section, no progress.
    expect(screen.getByTestId('booking-detail-estimate')).toHaveTextContent(`${t.estimate}${t.estimateNeedsTechnician}${t.noEstimate}`);
    expect(screen.getByTestId('booking-detail-inspections')).toHaveTextContent(t.noInspections, { exact: false });
    expect(screen.queryByTestId('booking-detail-invoice')).toBeNull();
    expect(screen.queryByTestId('booking-detail-progress')).toBeNull();
    for (const action of [t.reschedule, t.changeCentre, t.cancel, t.changeDrop]) {
      expect(screen.getByTestId(`booking-action-${action}`).props.accessibilityState).toMatchObject({ disabled: true });
    }
    expect(screen.getByTestId('booking-actions-soon')).toHaveTextContent(t.comingSoon);
  });

  it('detail (Paid): estimate, service progress, inspections, invoice; the from → to log; only Cancel stays', async () => {
    bookingBackend.bookings = [{ ...row(0, 'paid'), technician_id: 't-1' }];
    bookingBackend.labels = [label(0)];
    bookingBackend.history = [
      { id: 'h1', booking_id: BOOKING_ID, from_status: null, to_status: 'requested', note: 'Booking created', created_at: '2026-11-10T04:00:00Z' },
      { id: 'h2', booking_id: BOOKING_ID, from_status: 'accepted', to_status: 'at_center', note: null, created_at: '2026-11-10T05:00:00Z' },
      { id: 'h3', booking_id: BOOKING_ID, from_status: 'invoiced', to_status: 'paid', note: 'Paid by UPI', created_at: '2026-11-10T09:00:00Z' },
    ];
    bookingBackend.estimations = [
      {
        id: 'e1',
        booking_id: BOOKING_ID,
        items: [{ name: 'Engine oil', price: 1200, status: 'todo' }, { name: 'Brake check', price: '300.5', status: 'in_progress' }],
        labour_amount: 500,
        parts_amount: '2799',
        taxes: 239.68,
        total_amount: '3235.68',
        spare_parts_amount: null,
        status: 'approved',
        notes: 'Tax 8%',
        change_note: 'Revised by customer',
        created_at: '2026-11-10T06:00:00Z',
      },
    ];
    bookingBackend.inspections = [{ id: 'i1', booking_id: BOOKING_ID, stage: 'at_center', odometer: 22010, fuel_level: null, created_at: '2026-11-10T05:30:00Z' }];
    bookingBackend.invoices = [{ id: 'inv1', booking_id: BOOKING_ID, invoice_no: 'INV-C3162310', amount: 3235.68, taxes: 0, total_amount: 3235.68, payment_status: 'paid', payment_method: 'UPI', created_at: '2026-11-10T08:00:00Z' }];
    await openDetail();
    expect(await screen.findByTestId('booking-detail-status')).toHaveTextContent('Paid');
    expect(screen.queryByTestId('booking-waiting')).toBeNull();
    const est = screen.getByTestId('booking-detail-estimate');
    expect(est).toHaveTextContent(/1\. Engine oil₹1,200/);
    expect(est).toHaveTextContent(/2\. Brake check₹300\.50/);
    expect(within(est).getByTestId('booking-detail-estimate-totals')).toHaveTextContent('Services₹2,799Labour₹500Service tax₹239.68Total₹3,235.68');
    expect(est).toHaveTextContent(/Tax 8% · Revised by customer/);
    expect(within(est).getByTestId('booking-detail-estimate-status')).toHaveTextContent('approved');
    expect(screen.getByTestId('booking-detail-progress')).toHaveTextContent(`${t.serviceProgress}Engine oilTodoBrake checkIn progress`);
    expect(screen.getByTestId('booking-detail-inspections')).toHaveTextContent(/At Center.*Odometer 22,010 · Fuel —.*10 Nov 2026, 11:00 AM/);
    const inv = screen.getByTestId('booking-detail-invoice');
    expect(inv).toHaveTextContent(/InvoiceINV-C3162310/);
    expect(inv).toHaveTextContent(/Total₹3,235\.68/);
    expect(within(inv).getByTestId('booking-detail-invoice-inv1-payment')).toHaveTextContent('paid · UPI');
    const log = screen.getByTestId('booking-detail-timeline');
    expect(log).toHaveTextContent(/Accepted → At service center/); // at_center → the web's label
    expect(log).toHaveTextContent(/Invoiced → Paid — Paid by UPI/);
    expect(screen.getByTestId(`booking-action-${t.cancel}`)).toBeTruthy();
    for (const action of [t.reschedule, t.changeCentre, t.changeDrop]) {
      expect(screen.queryByTestId(`booking-action-${action}`)).toBeNull();
    }
  });

  it('detail: a section whose read fails shows its own error; the rest of the booking still loads', async () => {
    bookingBackend.bookings = [row(0)];
    bookingBackend.estimations = { status: 403, body: { code: '42501', message: 'permission denied' } };
    bookingBackend.invoices = { status: 500, body: { message: 'boom' } };
    await openDetail();
    expect(await screen.findByTestId('booking-detail-estimate-error')).toHaveTextContent(t.sectionError, { exact: false });
    expect(screen.getByTestId('booking-detail-invoice-error')).toBeTruthy();
    expect(screen.getByTestId('booking-detail-inspections')).toHaveTextContent(t.noInspections, { exact: false });
    expect(screen.getByTestId('booking-detail-status')).toHaveTextContent('Requested');
  });

  it('detail: no items and no concern → "None"', async () => {
    bookingBackend.bookings = [row(0)];
    await openDetail();
    expect(await screen.findByTestId('booking-detail-services-none')).toHaveTextContent(t.none);
  });

  it('filter: an icon button (label "Filter", >= 44) opens a sheet with a Status multi-select; Apply filters on the server (status=in.(…)); a dot while active; Clear', async () => {
    bookingBackend.bookings = [row(0, 'requested'), row(1, 'paid'), row(2, 'at_center'), row(3, 'cancelled')];
    await openMyBookings();
    await screen.findByTestId(`booking-${BOOKING_ID}`);
    expect(screen.getByTestId('my-bookings-count')).toHaveTextContent(t.records(4));
    // The old "Status" select is gone; the icon button takes its place.
    expect(screen.queryByTestId('my-bookings-status')).toBeNull();
    const button = screen.getByTestId('my-bookings-filter');
    expect(button.props.accessibilityLabel).toBe('Filter');
    expect(button.props.accessibilityRole).toBe('button');
    const box = StyleSheet.flatten(button.props.style);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(screen.queryByTestId('my-bookings-filter-dot')).toBeNull();

    await fireEvent.press(button);
    const sheet = await screen.findByTestId('bookings-filter-sheet');
    expect(within(sheet).getByRole('header', { name: 'Status' })).toBeTruthy();
    // Every status, Cancelled included, in the web's order.
    expect(within(sheet).getAllByRole('checkbox').map(c => c.props.accessibilityLabel)).toEqual(BOOKING_STATUSES.map(s => BOOKING_STATUS_LABELS[s]));
    expect(within(sheet).getByTestId('bookings-filter-status-cancelled')).toHaveTextContent('Cancelled');
    await fireEvent.press(within(sheet).getByTestId('bookings-filter-status-at_center'));
    await fireEvent.press(within(sheet).getByTestId('bookings-filter-status-cancelled'));
    expect(within(sheet).getByTestId('bookings-filter-status-cancelled').props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(within(sheet).getByTestId('bookings-filter-apply'));

    await waitFor(() => expect(screen.getByTestId('my-bookings-count')).toHaveTextContent(t.records(2)));
    expect(bookingBackend.listStatuses).toContain('in.(at_center,cancelled)');
    expect(screen.getByTestId('booking-b-2-status')).toHaveTextContent('At service center');
    expect(screen.getByTestId('booking-b-3-status')).toHaveTextContent('Cancelled');
    expect(screen.queryByTestId(`booking-${BOOKING_ID}`)).toBeNull();
    expect(screen.getByTestId('my-bookings-filter-dot')).toBeTruthy();
    expect(screen.getByTestId('my-bookings-filter').props.accessibilityValue).toEqual({ text: '2 statuses selected' });

    // Reopening shows the applied ticks; closing without Apply changes nothing.
    await fireEvent.press(screen.getByTestId('my-bookings-filter'));
    expect(screen.getByTestId('bookings-filter-status-at_center').props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(screen.getByTestId('bookings-filter-status-paid'));
    await fireEvent.press(screen.getByTestId('bookings-filter-sheet-close'));
    expect(screen.getByTestId('my-bookings-count')).toHaveTextContent(t.records(2));

    // Clear: the whole list again, no dot.
    await fireEvent.press(screen.getByTestId('my-bookings-filter'));
    await fireEvent.press(await screen.findByTestId('bookings-filter-clear'));
    await waitFor(() => expect(screen.getByTestId('my-bookings-count')).toHaveTextContent(t.records(4)));
    expect(screen.queryByTestId('my-bookings-filter-dot')).toBeNull();
  });

  it('filter with no match → "No records" → clear', async () => {
    bookingBackend.bookings = [row(0, 'requested')];
    await openMyBookings();
    await screen.findByTestId(`booking-${BOOKING_ID}`);
    await fireEvent.press(screen.getByTestId('my-bookings-filter'));
    await fireEvent.press(await screen.findByTestId('bookings-filter-status-delivered'));
    await fireEvent.press(screen.getByTestId('bookings-filter-apply'));
    expect(await screen.findByTestId('my-bookings-no-records')).toHaveTextContent(t.noRecords, { exact: false });
    expect(bookingBackend.listStatuses).toContain('in.(delivered)');
    await fireEvent.press(screen.getByTestId('my-bookings-clear'));
    await waitFor(() => expect(screen.getByTestId('my-bookings-count')).toHaveTextContent(t.records(1)));
    expect(screen.queryByTestId('my-bookings-filter-dot')).toBeNull();
  });

  it('search: booking no, plate (spaces ignored), vehicle, centre, branch; covers every page; "No records"', async () => {
    bookingBackend.bookings = Array.from({ length: 30 }, (_, i) => row(i));
    bookingBackend.labels = [label(0), label(29, { vehicle_number: 'KA01AB9999', vehicle_label: 'Honda City', center_name: 'Speedy Motors', branch_name: 'Indiranagar' })];
    await openMyBookings();
    await screen.findByTestId(`booking-${BOOKING_ID}`);
    // b-29 is on page 2 (not loaded yet): searching loads it.
    await fireEvent.changeText(screen.getByTestId('my-bookings-search'), 'ka 01 ab');
    expect(await screen.findByTestId('booking-b-29')).toBeTruthy();
    expect(screen.getByTestId('my-bookings-count')).toHaveTextContent(t.records(1));
    expect(screen.queryByTestId(`booking-${BOOKING_ID}`)).toBeNull();
    for (const q of ['honda', 'speedy', 'INDIRA', 'BK-00000029']) {
      await fireEvent.changeText(screen.getByTestId('my-bookings-search'), q);
      expect(await screen.findByTestId('booking-b-29')).toBeTruthy();
    }
    await fireEvent.changeText(screen.getByTestId('my-bookings-search'), 'kondapur');
    expect(await screen.findByTestId(`booking-${BOOKING_ID}`)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('my-bookings-search'), 'nothing like this');
    expect(await screen.findByTestId('my-bookings-no-records')).toBeTruthy();
    expect(screen.getByTestId('my-bookings-count')).toHaveTextContent(t.records(0));
    expect(screen.queryByTestId('my-bookings-capped')).toBeNull();
    await fireEvent.press(screen.getByTestId('my-bookings-clear'));
    expect(await screen.findByTestId(`booking-${BOOKING_ID}`)).toBeTruthy();
  });

  it(`search loads at most ${BOOKINGS_SEARCH_MAX_PAGES} pages, then says "Showing first N results"`, async () => {
    const n = 25 * BOOKINGS_SEARCH_MAX_PAGES + 5;
    bookingBackend.bookings = Array.from({ length: n }, (_, i) => row(i));
    await openMyBookings();
    await screen.findByTestId(`booking-${BOOKING_ID}`);
    await fireEvent.changeText(screen.getByTestId('my-bookings-search'), 'BK-');
    const capped = await screen.findByTestId('my-bookings-capped', {}, { timeout: 10000 });
    expect(capped).toHaveTextContent(t.searchCapped(25 * BOOKINGS_SEARCH_MAX_PAGES));
    expect(new Set(bookingBackend.listPages).size).toBe(BOOKINGS_SEARCH_MAX_PAGES);
    expect(bookingBackend.listPages).not.toContain(25 * BOOKINGS_SEARCH_MAX_PAGES);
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
    expect(screen.queryByTestId('tile-service-history')).toBeNull(); // opens My Bookings: needs its view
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
    expect(screen.getByTestId('tile-service-history')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('dashboard-menu'));
    // Drawer labels: "Book a Service" (Book a Service flow) and "My Bookings", as the tab.
    expect(await screen.findByTestId('drawer-services')).toHaveTextContent(strings.drawer.myServices);
    expect(strings.drawer.myServices).toBe('Book a Service');
    expect(screen.getByTestId('drawer-bookings')).toHaveTextContent('My Bookings');
    expect(strings.tabs.services).toBe('My Bookings');
    expect(screen.queryByText('My Services')).toBeNull();
    expect(screen.getByTestId('drawer-bookings').props.accessibilityLabel).toBe(strings.tabs.services);
    expect(screen.getByTestId('drawer-services').props.accessibilityLabel).toBe('Book a Service');
    await fireEvent.press(screen.getByTestId('drawer-bookings'));
    // One name: the list opened from the drawer is titled "My Bookings" too (and from the tile: dashboard.test).
    expect(within(await screen.findByTestId('my-bookings')).getByRole('header')).toHaveTextContent('My Bookings');
    expect(t.title).toBe(strings.tabs.services);
  });

  it('no My Bookings view: the My Bookings tab (still in the tab bar) shows the no-access text, no list, no actions', async () => {
    bookingBackend.menus = MENUS;
    server.use(http.post(urls.myPermissions, () => HttpResponse.json([perm('m-book', true, true), perm('m-bookings', false, false)])));
    await signedIn();
    await waitFor(() => expect(screen.queryByTestId('tile-service-history')).toBeNull());
    expect(screen.getByTestId('tab-ServicesTab')).toBeTruthy(); // tab bar unchanged
    await fireEvent.press(screen.getByTestId('tab-ServicesTab'));
    const denied = await screen.findByTestId('services-no-access');
    expect(denied).toHaveTextContent(strings.errors.notAllowed, { exact: false });
    expect(within(denied).getByRole('header')).toHaveTextContent(strings.tabs.services);
    expect(within(denied).queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByTestId('my-bookings')).toBeNull();
  });
});

describe('My Bookings tab (the same list)', () => {
  it('shows the list with search + status filter; a booking opens Booking Details; tabs stay; back returns to the list', async () => {
    bookingBackend.bookings = [row(0), row(1, 'cancelled')];
    bookingBackend.labels = [label(0), label(1)];
    await signedIn();
    await fireEvent.press(screen.getByTestId('tab-ServicesTab'));
    const list = await screen.findByTestId('my-bookings');
    expect(list).toHaveTextContent(t.subtitle, { exact: false });
    expect(within(list).getByRole('header')).toHaveTextContent('My Bookings'); // the same title in the tab
    expect(within(screen.getByTestId('tab-ServicesTab')).getByText('My Bookings')).toBeTruthy();
    expect(await screen.findByTestId(`booking-${BOOKING_ID}`)).toBeTruthy();
    expect(screen.getByTestId('my-bookings-count')).toHaveTextContent(t.records(2));
    expect(screen.getByTestId('tab-bar')).toBeTruthy();

    await fireEvent.press(screen.getByTestId(`booking-${BOOKING_ID}`));
    const detail = await screen.findByTestId('booking-details');
    expect(within(detail).getByRole('header', { name: 'Booking Details' })).toBeTruthy();
    // The header card uses the booking the list already loaded (no extra request).
    expect(screen.getByTestId('booking-details-no')).toHaveTextContent(`#${BOOKING_NO}`);
    expect(screen.getByTestId('tab-ServicesTab').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('tab-bar')).toBeTruthy();
    await fireEvent.press(within(detail).getByTestId('light-screen-back'));
    expect(await screen.findByTestId(`booking-${BOOKING_ID}`)).toBeTruthy();
  });
});

describe('Booking detail title', () => {
  it('"Booking" while the booking loads, then "Booking <number>"; never the list\'s title', async () => {
    bookingBackend.bookings = [row(0)];
    bookingBackend.labels = [label(0)];
    const real = bookingService.bookingDetail;
    let release: () => void = () => undefined;
    // The detail read stays pending until the loading title has been checked.
    jest.spyOn(bookingService, 'bookingDetail').mockImplementationOnce(
      id => new Promise(resolve => (release = () => resolve(real(id)))),
    );
    await renderDetail();
    const header = () => within(screen.getByTestId('booking-detail')).getByRole('header');
    expect(await screen.findByTestId('booking-detail')).toBeTruthy();
    expect(header()).toHaveTextContent(t.detailLoadingTitle);
    expect(header()).not.toHaveTextContent(strings.tabs.services);
    await act(async () => release());
    await waitFor(() => expect(header()).toHaveTextContent(t.detailTitle(BOOKING_NO)));
  });
});

describe('Booking detail: a failing part never blocks the booking', () => {
  it('history refused (403) → the booking shows, with "Couldn\'t load the status history." + Retry; never the list\'s message', async () => {
    bookingBackend.bookings = [row(0)];
    bookingBackend.labels = [label(0)];
    let refuse = true;
    server.use(
      http.get(urls.table('booking_status_history'), () =>
        refuse
          ? HttpResponse.json({ code: '42501', message: 'permission denied for table booking_status_history' }, { status: 403 })
          : HttpResponse.json([{ id: 'h1', booking_id: BOOKING_ID, from_status: null, to_status: 'requested', note: 'Booking created', created_at: '2026-12-01T06:00:58Z' }]),
      ),
    );
    await openDetail();
    expect(screen.getByTestId('booking-detail-status')).toBeTruthy();
    expect(screen.getByTestId('booking-detail-history-failed')).toHaveTextContent(`${t.partFailed.history}${t.retry}`);
    expect(screen.queryByText(t.loadError)).toBeNull();
    refuse = false;
    await fireEvent.press(screen.getByTestId('booking-detail-history-retry'));
    await waitFor(() => expect(screen.queryByTestId('booking-detail-history-failed')).toBeNull());
    expect(screen.getByTestId('booking-detail-timeline')).toHaveTextContent(/Booking created/);
  });

  it('the booking itself missing → "Couldn\'t load this booking." (the list message is only for the list)', async () => {
    bookingBackend.bookings = [row(0)];
    await openMyBookings();
    await screen.findByTestId(`booking-${BOOKING_ID}`);
    bookingBackend.bookings = [];
    await fireEvent.press(screen.getByTestId(`booking-${BOOKING_ID}`));
    expect(await screen.findByTestId('booking-detail-error')).toHaveTextContent(`${t.detailLoadError}${t.retry}`);
    expect(screen.queryByText(t.loadError)).toBeNull();
  });
});

/** Booking Details with the preview off: what every release build shows (the real booking, no fixtures). */
describe('Booking Details outside the preview (release builds)', () => {
  const EMPTY_IDS: Record<string, string> = {
    services: 'services-empty',
    estimations: 'estimation-empty',
    pickupDrop: 'pickup-drop-empty',
    inspections: 'inspections-empty',
    track: 'track-empty',
    gallery: 'gallery-empty',
    invoice: 'invoice-empty',
    logs: 'logs-empty',
  };

  async function renderLive() {
    __setBookingDetailPreview(false);
    await getSupabase().auth.setSession(makeSession());
    __resetSupabaseForTests();
    useAuthStore.setState({ user: { id: UID, fullName: 'Test User', phone: '9876543210', roles: ['user'], permissions: [] } });
    noRetry(queryKeys.bookingDetail(UID, BOOKING_ID));
    await renderScreen(BookingDetailsScreen, { bookingId: BOOKING_ID });
  }

  afterEach(() => __setBookingDetailPreview(null));

  it('the vehicle card and Overview show the real booking; every other section its empty state; no fixture data', async () => {
    bookingBackend.bookings = [row(0, 'in_service')];
    bookingBackend.labels = [label(0)];
    bookingBackend.legs = [{ booking_id: BOOKING_ID, leg: 'pickup', confirm_later: false, address_text: 'Kondapur, Hyderabad', contact_phone: '9999999999' }];
    await renderLive();
    expect(await screen.findByTestId('booking-details-no')).toHaveTextContent(`#${BOOKING_NO}`);
    expect(screen.getByTestId('booking-details-status')).toHaveTextContent('In service');
    expect(screen.getByTestId('booking-details-vehicle-name')).toHaveTextContent('MG ZS EV');
    expect(screen.getByTestId('booking-details-registration')).toHaveTextContent('TS09EV2345');
    expect(screen.getByTestId('booking-details-odometer')).toHaveTextContent(/1,200 km/);
    expect(screen.getByTestId('overview-slot')).toHaveTextContent(/30 Nov 2026.*9:30 AM – 10:30 AM/);
    expect(screen.getByTestId('overview-centre')).toHaveTextContent(/Kun Hyundai Service Centre/);
    expect(screen.getByTestId('overview-driver')).toHaveTextContent(/Yes/);
    expect(screen.getByTestId('overview-technician')).toHaveTextContent(/Not assigned/);
    expect(screen.getByTestId('booking-details')).not.toHaveTextContent(/LD-1028|Creta|AutoCare|Ramesh/);
    for (const key of BOOKING_DETAIL_SECTIONS.filter(k => k !== 'overview')) {
      await act(async () => toggleSection(key));
      expect(within(sectionContent(key)).getByTestId(EMPTY_IDS[key])).toBeTruthy();
    }
  });

  it('a booking that cannot be read: an error with Try again, never the fixtures', async () => {
    bookingBackend.bookings = [];
    await renderLive();
    expect(await screen.findByTestId('booking-details-error')).toHaveTextContent(/Couldn't load this booking/);
    expect(screen.queryByTestId('booking-details-header')).toBeNull();
    expect(screen.getByText('Try again')).toBeTruthy();
  });
});
