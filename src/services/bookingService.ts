import { z } from 'zod';
import { ENDPOINTS } from '@/api/endpoints';
import { ApiError, normalizeError } from '@/api/errors';
import { restError, unwrap } from '@/api/rest';
import { parseOrThrow, Permission } from '@/api/schemas/auth.schemas';
import {
  BookableVehicleIds,
  BookingLabelRow,
  BookingLogisticsRow,
  BookingPackageRow,
  BookingRoles,
  BookingRow,
  BookingVehicleRow,
  CreatedBooking,
  EstimateItem,
  EstimationRow,
  InspectionRow,
  InvoiceRow,
  LatestOdometer,
  MenuRow,
  PackageRow,
  StaffRow,
  StatusHistoryRow,
} from '@/api/schemas/booking';
import { getSupabase } from '@/api/supabase';
import { BOOK_SERVICE_MENU_PATH, BOOKINGS_PAGE_SIZE, MY_BOOKINGS_MENU_PATH, ROLLBACK_INCOMPLETE_BOOKING } from '@/constants/bookingEnums';
import type {
  BookingLogisticsInsert,
  BookingPackageInsert,
  ServiceBookingInsert,
} from '@/utils/booking/requestBody';
import { CLOSED_BOOKING_STATUSES, isBookingInProcess, isOpenBookingRejection } from '@/utils/booking/openBooking';
import { logger } from '@/utils/logger';
import type {
  BookableVehicle,
  BookingDetail,
  BookingListItem,
  BookingPage,
  Estimate,
  Inspection,
  Invoice,
  Loadable,
  StaffMember,
} from './bookingTypes';

const { REST, RPC } = ENDPOINTS.SUPABASE;

const BOOKING_VEHICLE_SELECT =
  'id,vehicle_number,fuel_type,transmission_type,color,current_odometer,last_service_date,make:vehicle_make_master(name),model:vehicle_model_master(name),variant:vehicle_variant_master(variant_name)';

/* ------------------------------------------- Step 1 ------------------------------------------- */

/** Active vehicles that `my_bookable_vehicles` allows (both calls, as the web). */
async function bookableVehicles(): Promise<BookableVehicle[]> {
  const supabase = getSupabase();
  const [vehicles, allowed] = await Promise.all([
    supabase.from(REST.USER_VEHICLES).select(BOOKING_VEHICLE_SELECT).eq('is_active', true).order('create_at'),
    supabase.rpc(RPC.MY_BOOKABLE_VEHICLES, {}),
  ]);
  const rows = parseOrThrow(z.array(BookingVehicleRow), unwrap(vehicles).data ?? [], REST.USER_VEHICLES);
  const ids = new Set(parseOrThrow(BookableVehicleIds, unwrap(allowed).data ?? [], RPC.MY_BOOKABLE_VEHICLES));
  return rows
    .filter(r => ids.has(r.id))
    .map(r => {
      const makeName = r.make?.name ?? '';
      return {
        id: r.id,
        vehicleNumber: r.vehicle_number,
        name: [makeName, r.model?.name, r.variant?.variant_name].filter(Boolean).join(' '),
        makeName,
        fuelType: r.fuel_type,
        transmissionType: r.transmission_type,
        colour: r.color,
        currentOdometer: r.current_odometer,
        lastServiceDate: r.last_service_date,
      };
    });
}

/** "Previous reading": `vehicle_latest_odometer(_vehicle)` (null → 0). */
async function latestOdometer(vehicleId: string): Promise<number> {
  const res = unwrap(await getSupabase().rpc(RPC.VEHICLE_LATEST_ODOMETER, { _vehicle: vehicleId }));
  return parseOrThrow(LatestOdometer, res.data, RPC.VEHICLE_LATEST_ODOMETER) ?? 0;
}

/* ------------------------------------- Open bookings per vehicle ------------------------------------- */

const OpenBookingRow = z.object({ vehicle_id: z.string(), status: z.string().nullable() });

/**
 * Of `vehicleIds`, the ones with a booking still in process (isBookingInProcess: any status except
 * delivered / cancelled / rejected; unknown or missing counts as open). The user's bookings as RLS
 * shows them, filtered on the server by vehicle_id and status.
 */
async function openBookingVehicleIds(vehicleIds: readonly string[]): Promise<Set<string>> {
  if (!vehicleIds.length) {
    return new Set();
  }
  const closed = `(${CLOSED_BOOKING_STATUSES.join(',')})`;
  const res = await getSupabase()
    .from(REST.SERVICE_BOOKINGS)
    .select('vehicle_id,status')
    .in('vehicle_id', [...vehicleIds])
    .or(`status.is.null,status.not.in.${closed}`);
  const rows = parseOrThrow(z.array(OpenBookingRow), unwrap(res).data ?? [], `${REST.SERVICE_BOOKINGS} open`);
  return new Set(rows.filter(r => isBookingInProcess(r.status)).map(r => r.vehicle_id));
}

/** The vehicle already has a booking in process: a new one is refused (by the app or the server). */
export class VehicleBookingInProcessError extends Error {
  constructor(readonly vehicleId: string) {
    super('Vehicle has a booking in process');
    this.name = 'VehicleBookingInProcessError';
  }
}

/* ------------------------------------------- Submit ------------------------------------------- */

/** 1) The booking row: `{ id, booking_no }` (status and customer_id are set by the server). */
async function insertServiceBooking(body: ServiceBookingInsert): Promise<{ id: string; bookingNo: string }> {
  const res = await getSupabase().from(REST.SERVICE_BOOKINGS).insert(body).select('id,booking_no').single();
  const row = parseOrThrow(CreatedBooking, unwrap(res).data, `${REST.SERVICE_BOOKINGS} insert`);
  return { id: row.id, bookingNo: row.booking_no };
}

/** 2) / 3) Array inserts; the web gets 201 with no body. */
async function insertRows(table: string, rows: readonly object[]): Promise<void> {
  if (!rows.length) {
    return;
  }
  const res = await getSupabase().from(table).insert(rows as object[]);
  if (res.error) {
    throw restError(res);
  }
}

export type SubmitProgress = { bookingId: string | null; bookingNo: string | null; packagesDone: boolean; logisticsDone: boolean };

export type SubmitInput = {
  booking: ServiceBookingInsert;
  packages: (bookingId: string) => BookingPackageInsert[];
  logistics: (bookingId: string) => BookingLogisticsInsert[];
};

/** Calls 2 and 3 still failed after one retry: the booking exists, the user is told its number. */
export class PartialBookingError extends Error {
  constructor(
    readonly bookingNo: string,
    readonly failed: 'packages' | 'logistics',
    readonly cause: ApiError,
  ) {
    super(`Booking ${bookingNo} incomplete: ${failed}`);
    this.name = 'PartialBookingError';
  }
}

/**
 * Call 2 or 3 still failed and the booking was undone (ROLLBACK_INCOMPLETE_BOOKING): nothing is booked,
 * the progress is reset, the user can simply submit again.
 */
export class BookingRolledBackError extends Error {
  constructor(
    readonly failed: 'packages' | 'logistics',
    readonly cause: ApiError,
  ) {
    super(`Booking undone after ${failed} failed`);
    this.name = 'BookingRolledBackError';
  }
}

/** Rows a delete removed, as the server reports them (RLS-filtered deletes "succeed" with 0 rows). */
async function deleteReturning(table: string, column: string, value: string): Promise<number | null> {
  try {
    const res = await getSupabase().from(table).delete().eq(column, value).select('id');
    return res.error || !Array.isArray(res.data) ? null : res.data.length;
  } catch {
    return null;
  }
}

/**
 * Best-effort undo of a booking whose call 2 / 3 failed (see ROLLBACK_INCOMPLETE_BOOKING). Its packages go
 * first (in case the FK has no cascade), then the booking. Returns whether the booking is confirmed gone,
 * and whether its packages are (so a failed undo can still be resumed correctly).
 */
async function rollback(bookingId: string, packagesInserted: boolean): Promise<{ bookingGone: boolean; packagesGone: boolean }> {
  let packagesGone = !packagesInserted;
  if (packagesInserted) {
    const n = await deleteReturning(REST.BOOKING_PACKAGES, 'booking_id', bookingId);
    packagesGone = n !== null && n > 0;
  }
  const n = await deleteReturning(REST.SERVICE_BOOKINGS, 'id', bookingId);
  return { bookingGone: n === 1, packagesGone };
}

async function onceMore(what: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
  } catch (first) {
    if (__DEV__) {
      logger.warn(`booking ${what} failed, retrying once`, normalizeError(first));
    }
    await fn();
  }
}

/**
 * The web's three sequential inserts, resumable: `progress` (kept in the wizard store) says what already
 * succeeded, so a retry never creates a second booking and only repeats the failed call. Calls 2 and 3
 * are retried once each; if one still fails the booking is undone (BookingRolledBackError, progress reset)
 * or, when the server doesn't confirm the undo, a PartialBookingError carries the booking number and the
 * next submit resumes. `onProgress` is called after every step.
 */
async function submit(
  input: SubmitInput,
  progress: SubmitProgress,
  onProgress: (p: SubmitProgress) => void,
): Promise<{ bookingId: string; bookingNo: string }> {
  let p = { ...progress };
  const update = (patch: Partial<SubmitProgress>) => {
    p = { ...p, ...patch };
    onProgress(p);
  };
  if (!p.bookingId || !p.bookingNo) {
    // Re-checked right before the insert: the vehicle may have been booked since step 1.
    const vehicleId = input.booking.vehicle_id;
    if ((await openBookingVehicleIds([vehicleId])).has(vehicleId)) {
      throw new VehicleBookingInProcessError(vehicleId);
    }
    let created: { id: string; bookingNo: string };
    try {
      created = await insertServiceBooking(input.booking);
    } catch (e) {
      // The server's own refusal (if it enforces one): the same message as the app's check.
      throw isOpenBookingRejection(normalizeError(e)) ? new VehicleBookingInProcessError(vehicleId) : e;
    }
    update({ bookingId: created.id, bookingNo: created.bookingNo });
  }
  const bookingId = p.bookingId!;
  const bookingNo = p.bookingNo!;
  // Call 2 / 3 failed twice: undo the booking if the server lets us (no orphan), else keep it resumable.
  const fail = async (failed: 'packages' | 'logistics', e: unknown): Promise<never> => {
    const cause = normalizeError(e);
    if (ROLLBACK_INCOMPLETE_BOOKING) {
      const r = await rollback(bookingId, p.packagesDone);
      if (r.bookingGone) {
        update({ bookingId: null, bookingNo: null, packagesDone: false, logisticsDone: false });
        throw new BookingRolledBackError(failed, cause);
      }
      if (r.packagesGone && p.packagesDone) {
        update({ packagesDone: false });
      }
      if (__DEV__) {
        logger.warn('booking rollback not confirmed; keeping it resumable', { bookingNo, failed });
      }
    }
    throw new PartialBookingError(bookingNo, failed, cause);
  };
  if (!p.packagesDone) {
    try {
      await onceMore('packages', () => insertRows(REST.BOOKING_PACKAGES, input.packages(bookingId)));
    } catch (e) {
      await fail('packages', e);
    }
    update({ packagesDone: true });
  }
  if (!p.logisticsDone) {
    try {
      await onceMore('logistics', () => insertRows(REST.BOOKING_LOGISTICS, input.logistics(bookingId)));
    } catch (e) {
      await fail('logistics', e);
    }
    update({ logisticsDone: true });
  }
  return { bookingId, bookingNo };
}

/* ----------------------------------------- My Bookings ----------------------------------------- */

const asLabels = (data: unknown) =>
  new Map(parseOrThrow(z.array(BookingLabelRow), data ?? [], RPC.BOOKING_LABELS).map(l => [l.booking_id, l]));

function toListItem(r: z.infer<typeof BookingRow>, label: z.infer<typeof BookingLabelRow> | undefined): BookingListItem {
  return {
    id: r.id,
    bookingNo: r.booking_no,
    status: r.status,
    vehicleId: r.vehicle_id,
    vehicleNumber: label?.vehicle_number ?? null,
    vehicleLabel: label?.vehicle_label ?? null,
    centreName: label?.center_name ?? null,
    branchName: label?.branch_name ?? null,
    branchAddress: label?.branch_address ?? null,
    slotDate: r.slot_date,
    slotStart: r.slot_start?.slice(0, 5) ?? null,
    slotEnd: r.slot_end?.slice(0, 5) ?? null,
    createdAt: r.created_at,
  };
}

/**
 * One page (25) of the user's bookings, newest first, with their labels (vehicle, centre) and the exact
 * count for the filter (`Prefer: count=exact`, as the web). `statuses`: DB values (BOOKING_STATUSES) to
 * keep (`status=in.(…)`); empty = all.
 */
async function listBookings(uid: string, page: number, statuses: readonly string[] = []): Promise<BookingPage> {
  const from = page * BOOKINGS_PAGE_SIZE;
  const supabase = getSupabase();
  let q = supabase.from(REST.SERVICE_BOOKINGS).select('*', { count: 'exact' }).eq('customer_id', uid);
  if (statuses.length) {
    q = q.in('status', [...statuses]);
  }
  const [rows, labels] = await Promise.all([
    q.order('created_at', { ascending: false }).range(from, from + BOOKINGS_PAGE_SIZE - 1),
    supabase.rpc(RPC.BOOKING_LABELS, {}),
  ]);
  const res = unwrap(rows);
  const list = parseOrThrow(z.array(BookingRow), res.data ?? [], REST.SERVICE_BOOKINGS);
  const byId = asLabels(unwrap(labels).data);
  return {
    items: list.map(r => toListItem(r, byId.get(r.id))),
    hasMore: list.length === BOOKINGS_PAGE_SIZE,
    total: typeof res.count === 'number' ? res.count : null,
  };
}

/** A section read on its own: an error or an unreadable shape is logged and only fails that section. */
function section<T, R>(what: string, res: { data: unknown; error: unknown }, schema: z.ZodType<T>, map: (rows: T) => R): Loadable<R> {
  if (res.error) {
    logger.warn(`${what} failed`, res.error);
    return { ok: false };
  }
  const parsed = schema.safeParse(res.data ?? []);
  if (!parsed.success) {
    logger.warn(`${what}: unexpected shape`);
    return { ok: false };
  }
  return { ok: true, data: map(parsed.data) };
}

function toEstimate(r: z.infer<typeof EstimationRow>): Estimate {
  const lines = r.items.flatMap(raw => {
    const p = EstimateItem.safeParse(raw);
    if (!p.success) {
      return [];
    }
    const i = p.data;
    const name = i.name ?? i.service_name ?? i.title ?? i.description ?? '';
    return name ? [{ name, price: i.price ?? i.amount, status: i.status }] : [];
  });
  return {
    id: r.id,
    lines,
    services: r.parts_amount,
    labour: r.labour_amount,
    serviceTax: r.taxes,
    spareParts: r.spare_parts_amount,
    partsTax: r.spare_parts_tax,
    platformFee: r.platform_fee,
    total: r.total_amount,
    notes: r.notes,
    changeNote: r.change_note,
    status: r.status,
    createdAt: r.created_at,
  };
}

const toInspection = (r: z.infer<typeof InspectionRow>): Inspection => ({
  id: r.id,
  stage: r.stage,
  odometer: r.odometer,
  fuelLevel: r.fuel_level,
  notes: r.notes,
  at: r.created_at,
});

const toInvoice = (r: z.infer<typeof InvoiceRow>): Invoice => ({
  id: r.id,
  invoiceNo: r.invoice_no,
  amount: r.amount,
  taxes: r.taxes,
  spareParts: r.spare_parts_amount,
  partsTax: r.spare_parts_tax,
  platformFee: r.platform_fee,
  total: r.total_amount,
  paymentStatus: r.payment_status,
  paymentMethod: r.payment_method,
  paidAt: r.paid_at,
});

/** Package id → its services (`booking_package_catalog`, the web's call); best effort, {} on any failure. */
async function packageServices(): Promise<Map<string, string[]>> {
  const res = await getSupabase().rpc(RPC.BOOKING_PACKAGE_CATALOG, {});
  const parsed = z.array(PackageRow).safeParse(res.data ?? []);
  if (res.error || !parsed.success) {
    logger.warn('booking_package_catalog failed', res.error ?? undefined);
    return new Map();
  }
  return new Map(parsed.data.map(p => [p.id, p.service_names]));
}

function staffOf(rows: z.infer<typeof StaffRow>[], bookingId: string): StaffMember[] {
  return rows
    .filter(s => !s.booking_id || s.booking_id === bookingId)
    .map(s => ({ role: s.role ?? '', name: s.name ?? s.full_name ?? '', phone: s.phone }))
    .filter(s => s.name);
}

/**
 * Booking detail: the row + labels + items + legs + status history (oldest first) + staff (best effort),
 * and the read-only Estimate (newest), Inspections and Invoice & payment, each failing on its own.
 */
async function bookingDetail(id: string): Promise<BookingDetail> {
  const supabase = getSupabase();
  const [row, labels, items, legs, history, staff, estimations, inspections, invoices] = await Promise.all([
    supabase.from(REST.SERVICE_BOOKINGS).select('*').eq('id', id).single(),
    supabase.rpc(RPC.BOOKING_LABELS, {}),
    supabase.from(REST.BOOKING_PACKAGES).select('*').eq('booking_id', id).order('created_at'),
    supabase.from(REST.BOOKING_LOGISTICS).select('*').eq('booking_id', id),
    supabase.from(REST.BOOKING_STATUS_HISTORY).select('*').eq('booking_id', id).order('created_at', { ascending: true }),
    supabase.rpc(RPC.BOOKING_STAFF, {}),
    supabase.from(REST.BOOKING_ESTIMATIONS).select('*').eq('booking_id', id).order('created_at', { ascending: false }),
    supabase.from(REST.BOOKING_INSPECTIONS).select('*').eq('booking_id', id).order('created_at', { ascending: true }),
    supabase.from(REST.BOOKING_INVOICES_PAYMENTS).select('*').eq('booking_id', id).order('created_at', { ascending: true }),
  ]);
  // Only the booking itself is required; everything else is optional (see `optional`).
  if (row.error) {
    detailFailure(REST.SERVICE_BOOKINGS, row);
  }
  const r = parseOrThrow(BookingRow, unwrap(row).data, REST.SERVICE_BOOKINGS);
  const labelRows = optional(RPC.BOOKING_LABELS, labels, z.array(BookingLabelRow));
  const base = toListItem(r, new Map(labelRows.data.map(l => [l.booking_id, l])).get(r.id));
  const staffRows = optional(RPC.BOOKING_STAFF, staff, z.array(StaffRow));
  const itemRows = optional(REST.BOOKING_PACKAGES, items, z.array(BookingPackageRow));
  const legRows = optional(REST.BOOKING_LOGISTICS, legs, z.array(BookingLogisticsRow));
  const historyRows = optional(REST.BOOKING_STATUS_HISTORY, history, z.array(StatusHistoryRow));
  const includes = itemRows.data.some(i => i.package_id) ? await packageServices() : new Map<string, string[]>();
  return {
    ...base,
    vendorId: r.vendor_id,
    branchId: r.vbranch_id,
    logisticsMode: r.logistics_mode,
    paymentPreference: r.payment_preference,
    concernText: r.concern_text,
    odometer: r.booking_odometer,
    technicianId: r.technician_id,
    items: itemRows.data.map(i => ({
      id: i.id,
      type: i.item_type,
      name: i.package_name ?? '',
      price: i.price,
      includes: (i.package_id && includes.get(i.package_id)) || [],
    })),
    legs: legRows.data.map(l => ({
      leg: l.leg,
      confirmLater: l.confirm_later,
      addressText: l.address_text,
      contactPhone: l.contact_phone,
      status: l.status,
    })),
    history: historyRows.data.map(h => ({
      id: h.id,
      from: h.from_status,
      to: h.to_status,
      note: h.note,
      at: h.created_at,
    })),
    staff: staffOf(staffRows.data, id),
    failed: { labels: labelRows.failed, items: itemRows.failed, legs: legRows.failed, history: historyRows.failed, staff: staffRows.failed },
    estimate: section(REST.BOOKING_ESTIMATIONS, estimations, z.array(EstimationRow), rows => (rows[0] ? toEstimate(rows[0]) : null)),
    inspections: section(REST.BOOKING_INSPECTIONS, inspections, z.array(InspectionRow), rows => rows.map(toInspection)),
    invoices: section(REST.BOOKING_INVOICES_PAYMENTS, invoices, z.array(InvoiceRow), rows => rows.map(toInvoice)),
  };
}

type Res = { data: unknown; error: ({ message: string; code?: string } & object) | null; status: number };

/** DEV ONLY: which stage of the booking detail failed, with the server's status, code and message. */
function logDetailStage(stage: string, res: Res, reason: 'error' | 'shape') {
  logger.warn('[booking detail]', { stage, reason, status: res.status, code: res.error?.code ?? null, message: res.error?.message ?? null });
}

/** The booking row itself failed: log the stage (dev), then throw the normalised error. */
function detailFailure(stage: string, res: Res): never {
  logDetailStage(stage, res, 'error');
  throw restError(res as Parameters<typeof restError>[0]);
}

/** An optional lookup of the detail: on an error or an unexpected shape, empty + failed (never throws). */
function optional<T>(stage: string, res: Res, schema: z.ZodType<T[]>): { data: T[]; failed: boolean } {
  if (res.error) {
    logDetailStage(stage, res, 'error');
    return { data: [], failed: true };
  }
  const parsed = schema.safeParse(res.data ?? []);
  if (!parsed.success) {
    logDetailStage(stage, res, 'shape');
    return { data: [], failed: true };
  }
  return { data: parsed.data, failed: false };
}

async function bookingRoles() {
  const res = unwrap(await getSupabase().rpc(RPC.MY_BOOKING_ROLES, {}));
  return parseOrThrow(BookingRoles, res.data ?? {}, RPC.MY_BOOKING_ROLES);
}

/* ------------------------------------------ Permissions ------------------------------------------ */

export type MenuAccess = { view: boolean; create: boolean } | null;
export type BookingAccess = { bookService: MenuAccess; myBookings: MenuAccess };

/**
 * Book Service / My Bookings access from `my_permissions` (already loaded with the user) joined to the
 * `menus` rows by path. null = unknown (no row / menus unreadable): the entry stays visible, as a
 * permissions hiccup never locks the user out.
 */
async function bookingAccess(permissions: readonly Permission[]): Promise<BookingAccess> {
  const res = await getSupabase().from(REST.MENUS).select('id,path,route_path');
  if (res.error) {
    logger.warn('menus failed', res.error);
    return { bookService: null, myBookings: null };
  }
  const menus = parseOrThrow(z.array(MenuRow), res.data ?? [], REST.MENUS);
  const access = (path: string): MenuAccess => {
    const menu = menus.find(m => m.path === path || m.route_path === path);
    const perm = menu && permissions.find(p => p.menu_id === menu.id);
    return perm ? { view: perm.can_view, create: perm.can_create } : null;
  };
  return { bookService: access(BOOK_SERVICE_MENU_PATH), myBookings: access(MY_BOOKINGS_MENU_PATH) };
}

export const bookingService = {
  bookableVehicles,
  latestOdometer,
  openBookingVehicleIds,
  submit,
  listBookings,
  bookingDetail,
  bookingRoles,
  bookingAccess,
};
