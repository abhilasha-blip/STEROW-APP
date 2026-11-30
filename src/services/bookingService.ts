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
  LatestOdometer,
  MenuRow,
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
import { logger } from '@/utils/logger';
import type { BookableVehicle, BookingDetail, BookingListItem, StaffMember } from './bookingTypes';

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
    const created = await insertServiceBooking(input.booking);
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

/** One page (25) of the user's bookings, newest first, with their labels (vehicle, centre). */
async function listBookings(uid: string, page: number): Promise<{ items: BookingListItem[]; hasMore: boolean }> {
  const from = page * BOOKINGS_PAGE_SIZE;
  const supabase = getSupabase();
  const [rows, labels] = await Promise.all([
    supabase
      .from(REST.SERVICE_BOOKINGS)
      .select('*')
      .eq('customer_id', uid)
      .order('created_at', { ascending: false })
      .range(from, from + BOOKINGS_PAGE_SIZE - 1),
    supabase.rpc(RPC.BOOKING_LABELS, {}),
  ]);
  const list = parseOrThrow(z.array(BookingRow), unwrap(rows).data ?? [], REST.SERVICE_BOOKINGS);
  const byId = asLabels(unwrap(labels).data);
  return { items: list.map(r => toListItem(r, byId.get(r.id))), hasMore: list.length === BOOKINGS_PAGE_SIZE };
}

function staffOf(rows: z.infer<typeof StaffRow>[], bookingId: string): StaffMember[] {
  return rows
    .filter(s => !s.booking_id || s.booking_id === bookingId)
    .map(s => ({ role: s.role ?? '', name: s.name ?? s.full_name ?? '', phone: s.phone }))
    .filter(s => s.name);
}

/** Booking detail: the row + labels + items + legs + status history (oldest first) + staff (best effort). */
async function bookingDetail(id: string): Promise<BookingDetail> {
  const supabase = getSupabase();
  const [row, labels, items, legs, history, staff] = await Promise.all([
    supabase.from(REST.SERVICE_BOOKINGS).select('*').eq('id', id).single(),
    supabase.rpc(RPC.BOOKING_LABELS, {}),
    supabase.from(REST.BOOKING_PACKAGES).select('*').eq('booking_id', id).order('created_at'),
    supabase.from(REST.BOOKING_LOGISTICS).select('*').eq('booking_id', id),
    supabase.from(REST.BOOKING_STATUS_HISTORY).select('*').eq('booking_id', id).order('created_at', { ascending: true }),
    supabase.rpc(RPC.BOOKING_STAFF, {}),
  ]);
  const r = parseOrThrow(BookingRow, unwrap(row).data, REST.SERVICE_BOOKINGS);
  const base = toListItem(r, asLabels(unwrap(labels).data).get(r.id));
  let staffRows: z.infer<typeof StaffRow>[] = [];
  if (staff.error) {
    logger.warn('booking_staff failed', staff.error);
  } else {
    const parsed = z.array(StaffRow).safeParse(staff.data ?? []);
    staffRows = parsed.success ? parsed.data : [];
  }
  return {
    ...base,
    vendorId: r.vendor_id,
    branchId: r.vbranch_id,
    logisticsMode: r.logistics_mode,
    paymentPreference: r.payment_preference,
    concernText: r.concern_text,
    talkToTechnician: r.talk_to_technician,
    odometer: r.booking_odometer,
    items: parseOrThrow(z.array(BookingPackageRow), unwrap(items).data ?? [], REST.BOOKING_PACKAGES).map(i => ({
      id: i.id,
      type: i.item_type,
      name: i.package_name ?? '',
      price: i.price,
    })),
    legs: parseOrThrow(z.array(BookingLogisticsRow), unwrap(legs).data ?? [], REST.BOOKING_LOGISTICS).map(l => ({
      leg: l.leg,
      confirmLater: l.confirm_later,
      addressText: l.address_text,
      contactPhone: l.contact_phone,
      status: l.status,
    })),
    history: parseOrThrow(z.array(StatusHistoryRow), unwrap(history).data ?? [], REST.BOOKING_STATUS_HISTORY).map(h => ({
      id: h.id,
      from: h.from_status,
      to: h.to_status,
      note: h.note,
      at: h.created_at,
    })),
    staff: staffOf(staffRows, id),
  };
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
  submit,
  listBookings,
  bookingDetail,
  bookingRoles,
  bookingAccess,
};
