import { z } from 'zod';

/**
 * Book a Service responses (docs/api/web-booking-findings.md). Strict where the app depends on a value,
 * lenient (nullable / optional) where the capture saw nulls or didn't see the field at all.
 */

const num = z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]);
const nullableNum = num.nullable().optional().transform(v => v ?? null);
const nullableStr = z.string().nullable().optional().transform(v => v ?? null);
const named = (key: string) => z.object({ [key]: z.string().nullable().optional() }).nullable().optional();

/** `user_vehicles` select of Step 1. */
export const BookingVehicleRow = z.object({
  id: z.string(),
  vehicle_number: z.string(),
  fuel_type: nullableStr,
  transmission_type: nullableStr,
  color: nullableStr,
  current_odometer: nullableNum,
  last_service_date: nullableStr,
  make: named('name'),
  model: named('name'),
  variant: named('variant_name'),
});
export type BookingVehicleRow = z.infer<typeof BookingVehicleRow>;

/** `rpc/my_bookable_vehicles` → uuid[] (PostgREST may also wrap scalars as objects). */
export const BookableVehicleIds = z.array(
  z.union([z.string(), z.object({ my_bookable_vehicles: z.string() }).transform(o => o.my_bookable_vehicles)]),
);

/** `rpc/vehicle_latest_odometer` → number (or null when nothing is recorded). */
export const LatestOdometer = num.nullable();

export const PackageRow = z.object({
  id: z.string(),
  name: z.string(),
  description: nullableStr,
  price: num,
  discounted_price: nullableNum,
  service_names: z.array(z.string()).nullable().optional().transform(v => v ?? []),
});
export type PackageRow = z.infer<typeof PackageRow>;

export const ServiceRow = z.object({
  id: z.string(),
  name: z.string(),
  description: nullableStr,
  price: num,
  discounted_price: nullableNum,
  category_id: nullableStr,
  category_name: nullableStr,
});
export type ServiceRow = z.infer<typeof ServiceRow>;

export const CentreRow = z.object({
  branch_id: z.string(),
  vendor_id: z.string(),
  vname: z.string(),
  brand_names: z.array(z.string()).nullable().optional().transform(v => v ?? []),
  multibrand: z.boolean().nullable().optional().transform(v => v ?? false),
  branch_name: z.string().nullable().optional().transform(v => v ?? ''),
  address: nullableStr,
  city: nullableStr,
  state: nullableStr,
  pin_code: nullableStr,
  main_branch: z.boolean().nullable().optional().transform(v => v ?? false),
  latitude: nullableNum,
  longitude: nullableNum,
  phone: nullableStr,
});
export type CentreRow = z.infer<typeof CentreRow>;

const Time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);
export const BranchScheduleResponse = z.object({
  hours: z
    .array(z.object({ day_of_week: num, from_time: Time, to_time: Time }))
    .nullable()
    .optional()
    .transform(v => v ?? []),
  /** Holidays: dates, or rows carrying a date (shape unseen: the capture had `[]`). */
  holidays: z
    .array(z.union([z.string(), z.record(z.string(), z.unknown())]))
    .nullable()
    .optional()
    .transform(v => v ?? []),
});
export type BranchScheduleResponse = z.infer<typeof BranchScheduleResponse>;

/** `insert service_bookings … select id, booking_no` (single). */
export const CreatedBooking = z.object({ id: z.string(), booking_no: z.string() });

export const BookingRow = z.object({
  id: z.string(),
  booking_no: z.string(),
  customer_id: nullableStr,
  vehicle_id: nullableStr,
  vendor_id: nullableStr,
  vbranch_id: nullableStr,
  slot_date: nullableStr,
  slot_start: nullableStr,
  slot_end: nullableStr,
  logistics_mode: nullableStr,
  payment_preference: nullableStr,
  status: z.string().nullable().optional().transform(v => v ?? ''),
  concern_text: nullableStr,
  talk_to_technician: z.boolean().nullable().optional().transform(v => v ?? false),
  booking_odometer: nullableNum,
  technician_id: nullableStr,
  created_at: z.string(),
});
export type BookingRow = z.infer<typeof BookingRow>;

export const BookingLabelRow = z.object({
  booking_id: z.string(),
  vehicle_number: nullableStr,
  vehicle_label: nullableStr,
  customer_name: nullableStr,
  customer_phone: nullableStr,
  center_name: nullableStr,
  branch_name: nullableStr,
  branch_address: nullableStr,
});
export type BookingLabelRow = z.infer<typeof BookingLabelRow>;

export const BookingPackageRow = z.object({
  id: z.string(),
  booking_id: z.string(),
  item_type: nullableStr,
  package_id: nullableStr,
  package_name: nullableStr,
  service_id: nullableStr,
  concern_text: nullableStr,
  input_method: nullableStr,
  price: nullableNum,
});
export type BookingPackageRow = z.infer<typeof BookingPackageRow>;

export const BookingLogisticsRow = z.object({
  id: z.string().optional(),
  booking_id: z.string(),
  leg: z.string(),
  confirm_later: z.boolean().nullable().optional().transform(v => v ?? false),
  address_text: nullableStr,
  contact_phone: nullableStr,
  status: nullableStr,
});
export type BookingLogisticsRow = z.infer<typeof BookingLogisticsRow>;

export const StatusHistoryRow = z.object({
  id: z.string(),
  booking_id: z.string(),
  from_status: nullableStr,
  to_status: z.string(),
  note: nullableStr,
  created_at: z.string(),
});
export type StatusHistoryRow = z.infer<typeof StatusHistoryRow>;

/**
 * Read-only detail sections (columns from the web capture of 2026-12-04). Amounts may come back as numeric
 * strings (Postgres numeric), so they're read leniently; anything unreadable is null, never a crash.
 */
const amount = z.union([z.number(), z.string()]).nullable().optional().transform(v => {
  if (v === null || v === undefined || v === '') {
    return null;
  }
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
});

/** `booking_estimations.items[]`: shape not captured (only `status`, per ENDPOINTS.md row 104). */
export const EstimateItem = z
  .object({
    name: nullableStr,
    service_name: nullableStr,
    title: nullableStr,
    description: nullableStr,
    price: amount,
    amount,
    status: nullableStr,
  })
  .passthrough();

export const EstimationRow = z.object({
  id: z.string(),
  booking_id: z.string(),
  items: z.array(z.unknown()).nullable().optional().transform(v => v ?? []),
  labour_amount: amount,
  parts_amount: amount,
  taxes: amount,
  total_amount: amount,
  spare_parts_amount: amount,
  spare_parts_tax: amount,
  platform_fee: amount,
  notes: nullableStr,
  change_note: nullableStr,
  status: nullableStr,
  created_at: z.string(),
});
export type EstimationRow = z.infer<typeof EstimationRow>;

export const InspectionRow = z.object({
  id: z.string(),
  booking_id: z.string(),
  stage: nullableStr,
  odometer: amount,
  fuel_level: z.union([z.string(), z.number()]).nullable().optional().transform(v => (v === null || v === undefined || v === '' ? null : String(v))),
  notes: nullableStr,
  created_at: z.string(),
});
export type InspectionRow = z.infer<typeof InspectionRow>;

export const InvoiceRow = z.object({
  id: z.string(),
  booking_id: z.string(),
  invoice_no: nullableStr,
  amount,
  taxes: amount,
  total_amount: amount,
  spare_parts_amount: amount,
  spare_parts_tax: amount,
  platform_fee: amount,
  payment_status: nullableStr,
  payment_method: nullableStr,
  paid_at: nullableStr,
  created_at: z.string(),
});
export type InvoiceRow = z.infer<typeof InvoiceRow>;

/** `rpc/booking_staff`: shape unseen (`[]` until assigned): anything with a role and a name. */
export const StaffRow = z
  .object({ booking_id: nullableStr, role: nullableStr, name: nullableStr, full_name: nullableStr, phone: nullableStr })
  .passthrough();
export type StaffRow = z.infer<typeof StaffRow>;

export const BookingRoles = z.object({
  admin: z.boolean().optional().default(false),
  driver_ids: z.array(z.string()).optional().default([]),
  vendor_ids: z.array(z.string()).optional().default([]),
  technician_ids: z.array(z.string()).optional().default([]),
});

export const MenuRow = z.object({ id: z.string(), path: nullableStr, route_path: nullableStr });
