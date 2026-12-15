/**
 * Booking detail: only the booking row is required. Any optional lookup (labels, packages, logistics,
 * history, staff) failing or arriving in an unexpected shape used to fail the whole screen with the list's
 * "Couldn't load your bookings"; now it loads with that part flagged as failed.
 */
import { http, HttpResponse } from 'msw';
import { getSupabase, __resetSupabaseForTests } from '@/api/supabase';
import { ENDPOINTS } from '@/api/endpoints';
import { bookingService } from '@/services/bookingService';
import { BOOKING_ID, bookingBackend } from '../../../test/msw/booking';
import { makeSession, UID } from '../../../test/msw/fixtures';
import { server } from '../../../test/msw/server';
import { urls } from '../../../test/msw/urls';
import { resetAppState } from '../../../test/render';
const { REST, RPC } = ENDPOINTS.SUPABASE;
const rpc = (n: string) => `${urls.table('').replace('/rest/v1/', '/rest/v1/rpc/')}${n}`;
const row = { id: BOOKING_ID, booking_no: 'BK-1', customer_id: UID, vehicle_id: 'v-1', vendor_id: 'vendor-1', vbranch_id: 'branch-1', slot_date: '2026-12-16', slot_start: '09:30:00', slot_end: '10:30:00', logistics_mode: 'both', payment_preference: 'cod', status: 'requested', concern_text: null, talk_to_technician: false, booking_odometer: 1200, technician_id: null, created_at: '2026-12-15T04:00:00Z', updated_at: '2026-12-15T04:00:00Z', deleted_at: null, deleted_by: null };
const pkg = { id: 'p1', booking_id: BOOKING_ID, item_type: 'service', package_id: null, package_name: 'AC Filter Replacement', concern_text: null, input_method: null, price: 299, created_at: 'x', updated_at: 'x', service_id: 's1' };
const leg = { id: 'l1', booking_id: BOOKING_ID, leg: 'pickup', confirm_later: false, address_text: 'Kondapur', contact_phone: '9999999999', address_id: null, status: 'pending' };
const hist = { id: 'h1', booking_id: BOOKING_ID, from_status: null, to_status: 'requested', changed_by: UID, note: 'Booking created', created_at: 'x' };
beforeEach(async () => { resetAppState(); __resetSupabaseForTests(); await getSupabase().auth.setSession(makeSession()); Object.assign(bookingBackend, { bookings: [row], packageRows: [pkg], legs: [leg], history: [hist], labels: [{ booking_id: BOOKING_ID, vehicle_number: 'TS09', vehicle_label: 'MG', customer_name: 'A', customer_phone: '9', center_name: 'C', branch_name: 'B', branch_address: 'X' }] }); });
const err = (s: number, b: object) => () => HttpResponse.json(b, { status: s });
const denied = err(403, { code: '42501', message: 'permission denied' });
const NONE = { labels: false, items: false, legs: false, history: false, staff: false };

it.each<[string, () => void]>([
  ['a normal booking', () => undefined],
  ['no packages', () => (bookingBackend.packageRows = [])],
  ['no logistics rows', () => (bookingBackend.legs = [])],
  ['no status history', () => (bookingBackend.history = [])],
  ['null staff (RPC answers null)', () => server.use(http.post(rpc(RPC.BOOKING_STAFF), () => HttpResponse.json(null)))],
  ['vehicle / centre fields null', () => (bookingBackend.labels = [{ booking_id: BOOKING_ID, vehicle_number: null, vehicle_label: null, customer_name: null, customer_phone: null, center_name: null, branch_name: null, branch_address: null }])],
])('missing optional data loads: %s', async (_name, arrange) => {
  arrange();
  const d = await bookingService.bookingDetail(BOOKING_ID);
  expect(d.id).toBe(BOOKING_ID);
  expect(d.failed).toEqual(NONE);
});

it.each<[keyof typeof NONE, () => void]>([
  ['labels', () => server.use(http.post(rpc(RPC.BOOKING_LABELS), err(404, { code: 'PGRST202', message: 'Could not find the function' })))],
  ['items', () => server.use(http.get(urls.table(REST.BOOKING_PACKAGES), denied))],
  ['legs', () => server.use(http.get(urls.table(REST.BOOKING_LOGISTICS), denied))],
  ['history', () => server.use(http.get(urls.table(REST.BOOKING_STATUS_HISTORY), denied))],
  ['staff', () => server.use(http.post(rpc(RPC.BOOKING_STAFF), denied))],
  ['history', () => (bookingBackend.history = [{ unexpected: true }])],
])('the regression: %s failing no longer blocks the booking; only that part is flagged', async (part, arrange) => {
  arrange();
  const d = await bookingService.bookingDetail(BOOKING_ID);
  expect(d.bookingNo).toBe('BK-1');
  expect(d.failed).toEqual({ ...NONE, [part]: true });
});

it.each<[string, () => void, string]>([
  ['0 rows', () => (bookingBackend.bookings = []), 'PGRST116'],
  ['401', () => server.use(http.get(urls.table(REST.SERVICE_BOOKINGS), err(401, { code: 'PGRST301', message: 'JWT expired' }))), 'PGRST301'],
  ['400', () => server.use(http.get(urls.table(REST.SERVICE_BOOKINGS), err(400, { code: '22P02', message: 'invalid input syntax for type uuid' }))), '22P02'],
])('the booking row itself: %s → throws (the screen shows its own error)', async (_name, arrange, code) => {
  arrange();
  await expect(bookingService.bookingDetail(BOOKING_ID)).rejects.toMatchObject({ code });
});
