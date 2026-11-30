/**
 * Book a Service against the demo backend with the fixed test login ONLY (9999999999).
 *
 *   npx tsx scripts/booking-live.ts check          # READ-ONLY: preconditions (vehicle, centre, package, slot)
 *   npx tsx scripts/booking-live.ts book --yes     # THE ONE approved test booking (3 inserts), then verify
 *
 * The bodies are built with the app's own builders (src/utils/booking/requestBody.ts), so the request is
 * exactly what the app sends (call 2 is the exception: the app no longer offers Packages, so the script
 * builds the web's VERIFIED package row itself rather than the app's UNVERIFIED custom-service row).
 * Booking: Basic Service, logistics "both", payment "cod", pickup in Hyderabad,
 * phone 9999999999, drop "confirm later". Never cancels / reschedules. Results (ids / phones / tokens
 * redacted) go to docs/api/examples/booking.live-*.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ENDPOINTS } from '../src/api/endpoints';
import { ITEM_TYPE } from '../src/constants/bookingEnums';
import type { BookingCentre, CatalogItem } from '../src/services/bookingTypes';
import { effectivePrice } from '../src/utils/booking/price';
import { initialWizardValues, type WizardValues } from '../src/store/bookingWizardStore';
import { buildLogisticsRows, buildServiceBooking, type BookingPackageInsert } from '../src/utils/booking/requestBody';

type CatalogPackage = CatalogItem & { serviceNames: string[] };
import { generateSlotDays } from '../src/utils/booking/slots';

const ROOT = path.resolve(__dirname, '..');
const env = Object.fromEntries(
  fs
    .readFileSync(path.join(ROOT, '.env.development'), 'utf8')
    .split('\n')
    .map(l => l.match(/^\s*([\w.]+)\s*=\s*['"]?(.*?)['"]?\s*$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map(m => [m[1], m[2]]),
);
if (env.TEST_PHONE !== '9999999999' || !env.TEST_OTP) {
  throw new Error('Only with the fixed test login (TEST_PHONE=9999999999).');
}
const mode = process.argv[2];
if (mode !== 'check' && !(mode === 'book' && process.argv.includes('--yes'))) {
  throw new Error('Usage: check | book --yes (the booking is a live write: approved separately).');
}
const { REST, RPC } = ENDPOINTS.SUPABASE;
const TEST_VEHICLE = 'TEST0001';
const PICKUP = 'Kondapur, Hyderabad, Telangana, India';
const PHONE = '9999999999';

let uidForRedaction = '';
const redact = (v: unknown): unknown =>
  JSON.parse(
    JSON.stringify(v ?? null)
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, m => (m === uidForRedaction ? '<my uid>' : '<uuid>'))
      .replace(/\b[6-9]\d{9}\b/g, '<phone>'),
  );
const save = (name: string, data: unknown) =>
  fs.writeFileSync(path.join(ROOT, `docs/api/examples/booking.live-${name}.json`), JSON.stringify(redact(data), null, 2) + '\n');

async function postApp(p: string, body: unknown) {
  const res = await fetch(`${env.APP_API_BASE_URL}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return (await res.json()) as { data?: Record<string, unknown> };
}

async function signIn(): Promise<{ sb: SupabaseClient; uid: string }> {
  const req = await postApp(ENDPOINTS.APP.AUTH.OTP_REQUEST, { phone: env.TEST_PHONE, purpose: 'signin' });
  const ver = await postApp(ENDPOINTS.APP.AUTH.OTP_VERIFY, { requestId: req.data?.requestId, otp: env.TEST_OTP, purpose: 'signin' });
  const sb = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data, error } = await sb.auth.setSession({ access_token: String(ver.data?.access_token), refresh_token: String(ver.data?.refresh_token) });
  if (error || !data.user) {
    throw error ?? new Error('sign-in failed');
  }
  return { sb, uid: data.user.id };
}

type Pre = {
  vehicle: { id: string; vehicle_number: string } | null;
  bookable: boolean;
  previous: number | null;
  centre: BookingCentre | null;
  basic: CatalogPackage | null;
  slot: { date: string; start: string; end: string } | null;
};

async function preconditions(sb: SupabaseClient): Promise<{ pre: Pre; raw: Record<string, unknown> }> {
  const vehicles = await sb.from(REST.USER_VEHICLES).select('id,vehicle_number,is_active').eq('is_active', true);
  const bookable = await sb.rpc(RPC.MY_BOOKABLE_VEHICLES, {});
  const centres = await sb.rpc(RPC.BOOKING_CENTERS, {});
  const packages = await sb.rpc(RPC.BOOKING_PACKAGE_CATALOG, {});
  const vehicle = (vehicles.data ?? []).find(v => v.vehicle_number === TEST_VEHICLE) ?? null;
  const bookableIds = (bookable.data ?? []) as string[];
  const previous = vehicle ? ((await sb.rpc(RPC.VEHICLE_LATEST_ODOMETER, { _vehicle: vehicle.id })).data as number | null) : null;
  const c = ((centres.data ?? []) as Record<string, unknown>[])[0];
  const centre: BookingCentre | null = c
    ? {
        branchId: String(c.branch_id), vendorId: String(c.vendor_id), vendorName: String(c.vname), branchName: String(c.branch_name ?? ''),
        brandNames: (c.brand_names as string[]) ?? [], multibrand: !!c.multibrand, address: null, city: null, state: null, pinCode: null,
        mainBranch: !!c.main_branch, latitude: null, longitude: null, phone: null,
      }
    : null;
  const p = ((packages.data ?? []) as Record<string, unknown>[]).find(x => x.name === 'Basic Service');
  const basic: CatalogPackage | null = p
    ? { id: String(p.id), name: String(p.name), description: null, price: Number(p.price), discountedPrice: p.discounted_price === null ? null : Number(p.discounted_price), serviceNames: [] }
    : null;
  let slot: Pre['slot'] = null;
  let schedule: unknown = null;
  if (centre) {
    const s = await sb.rpc(RPC.BOOKING_BRANCH_SCHEDULE, { _branch: centre.branchId });
    schedule = s.data;
    const raw = (s.data ?? {}) as { hours?: { day_of_week: number; from_time: string; to_time: string }[]; holidays?: string[] };
    const days = generateSlotDays(
      { hours: (raw.hours ?? []).map(h => ({ dayOfWeek: h.day_of_week, from: h.from_time.slice(0, 5), to: h.to_time.slice(0, 5) })), holidays: (raw.holidays ?? []).filter(x => typeof x === 'string') },
      new Date(),
    );
    const d = days[0];
    slot = d ? { date: d.date, start: d.slots[0].start, end: d.slots[0].end } : null;
  }
  return {
    pre: { vehicle, bookable: !!vehicle && bookableIds.includes(vehicle.id), previous, centre, basic, slot },
    raw: {
      activeVehicles: (vehicles.data ?? []).map(v => v.vehicle_number),
      bookableCount: bookableIds.length,
      latestOdometer: previous,
      centres: ((centres.data ?? []) as Record<string, unknown>[]).map(x => ({ vname: x.vname, branch_name: x.branch_name, brand_names: x.brand_names, multibrand: x.multibrand, main_branch: x.main_branch, latitude: x.latitude, longitude: x.longitude })),
      packages: ((packages.data ?? []) as Record<string, unknown>[]).map(x => ({ name: x.name, price: x.price, discounted_price: x.discounted_price })),
      schedule,
      chosenSlot: slot,
      errors: [vehicles.error, bookable.error, centres.error, packages.error].filter(Boolean),
    },
  };
}

async function main() {
  const { sb, uid } = await signIn();
  uidForRedaction = uid;
  const { pre, raw } = await preconditions(sb);
  const ready = !!pre.vehicle && pre.bookable && !!pre.centre && !!pre.basic && !!pre.slot && pre.previous !== null;
  console.log(JSON.stringify(redact({ ...raw, ready }), null, 2));
  if (mode === 'check') {
    save('check', { ...raw, ready });
    return;
  }
  if (!ready) {
    throw new Error('Preconditions not met: nothing was written.');
  }
  const v: WizardValues = {
    ...initialWizardValues,
    vehicleId: pre.vehicle!.id,
    odometer: String(pre.previous ?? 0),
    // No app request type for packages any more: call 1 is the same for any non-concern request.
    requestType: 'custom',
    centerId: pre.centre!.branchId,
    slotDate: pre.slot!.date,
    slotStart: pre.slot!.start,
    slotEnd: pre.slot!.end,
    logisticsMode: 'both',
    pickup: { text: PICKUP, phone: PHONE, lat: null, lng: null, placeId: null },
    drop: { sameAsPickup: false, confirmLater: true, text: '', phone: PHONE },
    paymentPreference: 'cod',
  };
  const out: Record<string, unknown> = {};
  const booking = buildServiceBooking(v, pre.centre!);
  const r1 = await sb.from(REST.SERVICE_BOOKINGS).insert(booking).select('id,booking_no').single();
  out.call1 = { request: booking, status: r1.status, body: r1.data, error: r1.error };
  if (r1.error || !r1.data) {
    save('book', out);
    throw new Error(`call 1 failed: ${r1.status} ${r1.error?.message}`);
  }
  const id = r1.data.id as string;
  // The web's verified call 2 body (docs/api/web-booking-findings.md §4).
  const pkgRows: BookingPackageInsert[] = [
    { booking_id: id, item_type: ITEM_TYPE.package, package_id: pre.basic!.id, package_name: pre.basic!.name, price: effectivePrice(pre.basic!) },
  ];
  const r2 = await sb.from(REST.BOOKING_PACKAGES).insert(pkgRows);
  out.call2 = { request: pkgRows, status: r2.status, error: r2.error };
  const legs = buildLogisticsRows(id, v);
  const r3 = await sb.from(REST.BOOKING_LOGISTICS).insert(legs);
  out.call3 = { request: legs, status: r3.status, error: r3.error };
  // Verify (reads).
  const row = await sb.from(REST.SERVICE_BOOKINGS).select('*').eq('id', id).single();
  const list = await sb.from(REST.SERVICE_BOOKINGS).select('id,booking_no,status').eq('customer_id', uid).order('created_at', { ascending: false }).limit(25);
  const history = await sb.from(REST.BOOKING_STATUS_HISTORY).select('*').eq('booking_id', id);
  const items = await sb.from(REST.BOOKING_PACKAGES).select('*').eq('booking_id', id);
  const legsBack = await sb.from(REST.BOOKING_LOGISTICS).select('*').eq('booking_id', id);
  const labels = await sb.rpc(RPC.BOOKING_LABELS, {});
  out.verify = {
    bookingNo: r1.data.booking_no,
    status: row.data?.status,
    customerIdIsMe: row.data?.customer_id === uid,
    inMyBookingsList: (list.data ?? []).some(b => b.id === id),
    statusHistory: history.data,
    items: items.data,
    legs: legsBack.data,
    labels: ((labels.data ?? []) as Record<string, unknown>[]).filter(l => l.booking_id === id),
    row: row.data,
    errors: [row.error, list.error, history.error, items.error, legsBack.error, labels.error].filter(Boolean),
  };
  save('book', out);
  console.log(JSON.stringify(redact(out), null, 2));
}

main().catch(e => {
  console.error(String(e));
  process.exit(1);
});
