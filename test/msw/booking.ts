import { http, HttpResponse } from 'msw';
import { ENDPOINTS } from '@/api/endpoints';
import { myVehicles } from './fixtures';
import { urls } from './urls';

const { REST, RPC } = ENDPOINTS.SUPABASE;
const rpc = urls.rpc;

/**
 * Book a Service backend for tests, in the shapes of the web capture (docs/api/web-booking-findings.md §4).
 * Tests change `bookingBackend` (or use server.use) per case; resetBookingBackend() runs before each test.
 */
export const BOOKING_ID = 'booking-uuid-1';
export const BOOKING_NO = 'BK-71390C91';

export const serviceCatalog = [
  { id: 'svc-ac', name: 'AC Filter Replacement', description: null, price: 349, discounted_price: 299, category_id: 'cat-1', category_name: 'ESSENTIAL SERVICES' },
  { id: 'svc-oil', name: 'Engine Oil Replacement', description: null, price: 1299, discounted_price: null, category_id: 'cat-1', category_name: 'ESSENTIAL SERVICES' },
  { id: 'svc-vac', name: 'Interior Vacuuming', description: null, price: 499, discounted_price: null, category_id: 'cat-2', category_name: 'INTERIROR' },
];
export const centreRow = (over: Record<string, unknown> = {}) => ({
  branch_id: 'branch-1',
  vendor_id: 'vendor-1',
  vname: 'Kun Hyundai Service Centre',
  brand_names: ['Hyundai'],
  multibrand: false,
  branch_name: 'Kun Hyundai Kondapur',
  address: 'Road 1, Kondapur, Hyderabad',
  city: 'Hyderabad',
  state: 'Telangana',
  pin_code: '500084',
  main_branch: true,
  latitude: null,
  longitude: null,
  phone: '04012345678',
  ...over,
});
/** Every day 09:30–12:30 (1–7 = Mon–Sun) so any test date has slots. */
export const fullWeekSchedule = { hours: [1, 2, 3, 4, 5, 6, 7].map(d => ({ day_of_week: d, from_time: '09:30:00', to_time: '12:30:00' })), holidays: [] };

type Fail = { status: number; body: object } | null;
export const bookingBackend = {
  /** null → every active vehicle is bookable. */
  bookableIds: null as string[] | null,
  odometer: 1000 as number | null,
  services: serviceCatalog as unknown[],
  centres: [centreRow()] as unknown[],
  schedule: fullWeekSchedule as Record<string, unknown>,
  bookings: [] as Record<string, unknown>[],
  labels: [] as Record<string, unknown>[],
  packageRows: [] as Record<string, unknown>[],
  legs: [] as Record<string, unknown>[],
  history: [] as Record<string, unknown>[],
  /** Read-only detail sections; a { status, body } instead fails that read. */
  estimations: [] as Record<string, unknown>[] | { status: number; body: object },
  inspections: [] as Record<string, unknown>[] | { status: number; body: object },
  invoices: [] as Record<string, unknown>[] | { status: number; body: object },
  /** `booking_package_catalog` rows (the detail's "included services"). */
  packages: [] as Record<string, unknown>[],
  menus: [] as Record<string, unknown>[],
  /** Next N failures of each insert (then success). */
  failBooking: [] as Fail[],
  failPackages: [] as Fail[],
  failLogistics: [] as Fail[],
  inserts: { bookings: 0, packages: 0, logistics: 0 },
  /**
   * The rollback DELETEs (UNVERIFIED on the real backend). true: the deleted rows come back; false: 0 rows,
   * as PostgREST answers when RLS hides the row from a delete.
   */
  deleteAllowed: true,
  deletes: [] as string[],
  /** Every insert attempt in order: `${table}` + its JSON body. */
  calls: [] as { table: string; body: unknown; status: number }[],
  /** Offsets of the service_bookings list requests. */
  listPages: [] as number[],
  /** The `status` param of each list request ('' = none). */
  listStatuses: [] as string[],
  /** The `vehicle_id` param of each open-booking check (step 1 and right before the submit). */
  openChecks: [] as string[],
};
const initial = JSON.parse(JSON.stringify(bookingBackend));
export function resetBookingBackend(): void {
  Object.assign(bookingBackend, JSON.parse(JSON.stringify(initial)));
}

const failOr = async (table: string, request: Request, queue: Fail[], ok: () => Response) => {
  const body = await request.clone().json();
  const f = queue.shift();
  bookingBackend.calls.push({ table, body, status: f ? f.status : 201 });
  return f ? HttpResponse.json(f.body, { status: f.status }) : ok();
};

export const bookingHandlers = [
  http.post(rpc(RPC.MY_BOOKABLE_VEHICLES), () => HttpResponse.json(bookingBackend.bookableIds ?? myVehicles.map(v => v.id))),
  http.post(rpc(RPC.VEHICLE_LATEST_ODOMETER), () => HttpResponse.json(bookingBackend.odometer)),
  http.post(rpc(RPC.BOOKING_SERVICE_CATALOG), () => HttpResponse.json(bookingBackend.services)),
  http.post(rpc(RPC.BOOKING_CENTERS), () => HttpResponse.json(bookingBackend.centres)),
  http.post(rpc(RPC.BOOKING_BRANCH_SCHEDULE), () => HttpResponse.json(bookingBackend.schedule)),
  http.post(rpc(RPC.BOOKING_LABELS), () => HttpResponse.json(bookingBackend.labels)),
  http.post(rpc(RPC.MY_BOOKING_ROLES), () => HttpResponse.json({ admin: false, driver_ids: [], vendor_ids: [], technician_ids: [] })),
  http.post(rpc(RPC.BOOKING_STAFF), () => HttpResponse.json([])),
  http.get(urls.table(REST.MENUS), () => HttpResponse.json(bookingBackend.menus)),
  http.post(urls.table(REST.SERVICE_BOOKINGS), ({ request }) =>
    failOr(REST.SERVICE_BOOKINGS, request, bookingBackend.failBooking, () => {
      bookingBackend.inserts.bookings += 1;
      return HttpResponse.json({ id: BOOKING_ID, booking_no: BOOKING_NO }, { status: 201 });
    }),
  ),
  http.post(urls.table(REST.BOOKING_PACKAGES), ({ request }) =>
    failOr(REST.BOOKING_PACKAGES, request, bookingBackend.failPackages, () => {
      bookingBackend.inserts.packages += 1;
      return new HttpResponse(null, { status: 201 });
    }),
  ),
  http.post(urls.table(REST.BOOKING_LOGISTICS), ({ request }) =>
    failOr(REST.BOOKING_LOGISTICS, request, bookingBackend.failLogistics, () => {
      bookingBackend.inserts.logistics += 1;
      return new HttpResponse(null, { status: 201 });
    }),
  ),
  http.delete(urls.table(REST.BOOKING_PACKAGES), ({ request }) => {
    const id = new URL(request.url).searchParams.get('booking_id');
    bookingBackend.deletes.push(`${REST.BOOKING_PACKAGES}?booking_id=${id}`);
    return HttpResponse.json(bookingBackend.deleteAllowed && bookingBackend.inserts.packages > 0 ? [{ id: 'pkg-row-1' }] : []);
  }),
  http.delete(urls.table(REST.SERVICE_BOOKINGS), ({ request }) => {
    const id = new URL(request.url).searchParams.get('id');
    bookingBackend.deletes.push(`${REST.SERVICE_BOOKINGS}?id=${id}`);
    return HttpResponse.json(bookingBackend.deleteAllowed ? [{ id: id?.replace('eq.', '') }] : []);
  }),
  http.get(urls.table(REST.SERVICE_BOOKINGS), ({ request }) => {
    const u = new URL(request.url);
    const id = u.searchParams.get('id')?.replace('eq.', '');
    if (id) {
      const row = bookingBackend.bookings.find(b => b.id === id);
      return row ? HttpResponse.json(row) : HttpResponse.json({ code: 'PGRST116', message: 'not found' }, { status: 406 });
    }
    // The open-bookings check: `vehicle_id=in.(a,b)` + `or=(status.is.null,status.not.in.(…closed))`.
    const vehicleIn = u.searchParams.get('vehicle_id');
    if (vehicleIn) {
      bookingBackend.openChecks.push(vehicleIn);
      const ids = vehicleIn.replace(/^in\.\(|\)$/g, '').split(',');
      const closed = /status\.not\.in\.\(([^)]*)\)/.exec(u.searchParams.get('or') ?? '')?.[1]?.split(',') ?? [];
      return HttpResponse.json(
        bookingBackend.bookings
          .filter(b => ids.includes(String(b.vehicle_id)) && (b.status == null || !closed.includes(String(b.status))))
          .map(b => ({ vehicle_id: b.vehicle_id, status: b.status ?? null })),
      );
    }
    // supabase-js .range(from, to) → offset / limit; `status=eq.x` / `status=in.(x,y)` filter; count=exact → Content-Range.
    const offset = Number(u.searchParams.get('offset') ?? 0);
    const limit = Number(u.searchParams.get('limit') ?? 1000);
    const status = u.searchParams.get('status') ?? '';
    bookingBackend.listPages.push(offset);
    bookingBackend.listStatuses.push(status);
    const keep = status.startsWith('in.(') ? status.slice(4, -1).split(',') : status.startsWith('eq.') ? [status.slice(3)] : null;
    const rows = keep ? bookingBackend.bookings.filter(b => keep.includes(String(b.status))) : bookingBackend.bookings;
    const page = rows.slice(offset, offset + limit);
    const range = page.length ? `${offset}-${offset + page.length - 1}/${rows.length}` : `*/${rows.length}`;
    return HttpResponse.json(page, { headers: { 'Content-Range': range } });
  }),
  http.get(urls.table(REST.BOOKING_PACKAGES), () => HttpResponse.json(bookingBackend.packageRows)),
  http.get(urls.table(REST.BOOKING_LOGISTICS), () => HttpResponse.json(bookingBackend.legs)),
  http.get(urls.table(REST.BOOKING_STATUS_HISTORY), () => HttpResponse.json(bookingBackend.history)),
  ...(
    [
      [REST.BOOKING_ESTIMATIONS, 'estimations'],
      [REST.BOOKING_INSPECTIONS, 'inspections'],
      [REST.BOOKING_INVOICES_PAYMENTS, 'invoices'],
    ] as const
  ).map(([table, key]) =>
    http.get(urls.table(table), () => {
      const v = bookingBackend[key];
      return Array.isArray(v) ? HttpResponse.json(v) : HttpResponse.json(v.body, { status: v.status });
    }),
  ),
  http.post(rpc(RPC.BOOKING_PACKAGE_CATALOG), () => HttpResponse.json(bookingBackend.packages)),
];
