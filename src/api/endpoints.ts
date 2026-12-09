/**
 * THE single registry of every backend path the app calls, grouped by server.
 * Base URLs live in `src/config/env.ts`; no other file may contain a URL or path string
 * (enforced by `npm run check:urls`).
 *
 * NEVER add the website's internal server-function routes: their hashes change with every web
 * build (check:urls rejects them).
 */
export const ENDPOINTS = {
  /** STEROW app server (`APP_API_BASE_URL`): `{ data }` / `{ error: { code, message } }`. */
  APP: {
    AUTH: {
      OTP_REQUEST: '/auth/otp/request',
      OTP_VERIFY: '/auth/otp/verify',
    },
    /**
     * Smart OCR (Bearer). Body `{ image: "data:<mime>;base64,…" }` (+ `table` for DOCUMENT); see
     * docs/api/ocr-findings.md. Called only from ocrService, behind the OCR_ENABLED flag.
     */
    OCR: {
      DRIVING_LICENSE: '/ocr/driving-license',
      RC: '/ocr/rc',
      DOCUMENT: '/ocr/document',
    },
  },
  /** Supabase (`SUPABASE_URL`), called through supabase-js: table, RPC and storage names only. */
  SUPABASE: {
    REST: {
      USER_DETAILS: 'user_details',
      USER_ROLES: 'user_roles',
      /** One row per user: update by id, else insert (no upsert: `user_id` has no unique constraint, 42P10). */
      USER_DRIVING_LICENSES: 'user_driving_licenses',
      /** Vehicles owned by or shared with the user (RLS). */
      USER_VEHICLES: 'user_vehicles',
      VEHICLE_MAKES: 'vehicle_make_master',
      VEHICLE_MODELS: 'vehicle_model_master',
      VEHICLE_VARIANTS: 'vehicle_variant_master',
      /** Vehicle documents, one table per type; files in STORAGE.VEHICLE_DOCS. */
      VDOCS_RC: 'vdocs_regcertificate',
      VDOCS_INSURANCE: 'vdocs_insurance',
      VDOCS_POLLUTION: 'vdocs_pollution',
      VDOCS_FASTAG: 'vdocs_fastag',
      /** Vehicle shares (Share Access): member_role owner/family/driver/guest. */
      VEHICLE_SHARES: 'vehicle_shares',
      /** Book a Service: the booking row (insert returns `{ id, booking_no }`), then its items and legs. */
      SERVICE_BOOKINGS: 'service_bookings',
      BOOKING_PACKAGES: 'booking_packages',
      BOOKING_LOGISTICS: 'booking_logistics',
      BOOKING_STATUS_HISTORY: 'booking_status_history',
      /** Booking detail, read-only (the web's Estimate / Service progress, Inspections, Invoice & payment). */
      BOOKING_ESTIMATIONS: 'booking_estimations',
      BOOKING_INSPECTIONS: 'booking_inspections',
      BOOKING_INVOICES_PAYMENTS: 'booking_invoices_payments',
      /** Menu rows (`id`, `path`): my_permissions rows refer to them by `menu_id`. */
      MENUS: 'menus',
    },
    RPC: {
      MY_PERMISSIONS: 'my_permissions',
      /** `{}` → vehicle ids the user may book for. */
      MY_BOOKABLE_VEHICLES: 'my_bookable_vehicles',
      /** `{ _vehicle }` → number ("Previous reading"). */
      VEHICLE_LATEST_ODOMETER: 'vehicle_latest_odometer',
      BOOKING_PACKAGE_CATALOG: 'booking_package_catalog',
      BOOKING_SERVICE_CATALOG: 'booking_service_catalog',
      BOOKING_CENTERS: 'booking_centers',
      /** `{ _branch }` → `{ hours: [{ day_of_week, from_time, to_time }], holidays }`. */
      BOOKING_BRANCH_SCHEDULE: 'booking_branch_schedule',
      /** `{}` → per booking: vehicle_number, vehicle_label, center_name, branch_name, branch_address, … */
      BOOKING_LABELS: 'booking_labels',
      MY_BOOKING_ROLES: 'my_booking_roles',
      /** `{}` → driver / technician rows ([] until assigned). */
      BOOKING_STAFF: 'booking_staff',
    },
    /** Private buckets; the first path segment is the owner's uid. Viewed through signed URLs. */
    STORAGE: {
      /** `<uid>/<timestamp>-<name>` (profile photo). */
      AVATARS: 'avatars',
      /** `<uid>/<timestamp>-<sanitised name>` (DL photo / PDF). */
      DRIVING_LICENSES: 'driving-licenses',
      /** `<uid>/<uuid>.<ext>` (RC attached to user_vehicles.rc_document). */
      VEHICLE_RC: 'vehicle-rc',
      /** `<uid>/<table>/<uuid>.<ext>` (vdocs_*.document_path). */
      VEHICLE_DOCS: 'vehicle-docs',
      /** Booking photos / videos (seen on the web's booking detail). Path layout unknown. */
      BOOKING_FILES: 'booking-files',
    },
  },
} as const;

/**
 * Google Places (New API is not used: the classic JSON endpoints, as the web's server function). Called
 * from placesService only, and only when GOOGLE_PLACES_API_KEY is set (never committed).
 */
export const GOOGLE_PLACES = {
  /** Places API (New): POST, key in the X-Goog-Api-Key header. */
  AUTOCOMPLETE: 'https://places.googleapis.com/v1/places:autocomplete',
  /** Places API (New): GET `${DETAILS}/{placeId}` with an X-Goog-FieldMask header. */
  DETAILS: 'https://places.googleapis.com/v1/places',
  /** Reverse geocode for "Use my current location". */
  GEOCODE: 'https://maps.googleapis.com/maps/api/geocode/json',
} as const;

/** Storage object names: anything but letters, digits, `.`, `_`, `-` becomes `_` (as the web does). */
export const sanitiseFileName = (name: string): string => name.replace(/[^\w.-]/g, '_');

/**
 * Object paths inside the STORAGE buckets (same layout as the web). The first segment is always the
 * owner's uid: the bucket policies key on it.
 */
export const STORAGE_PATHS = {
  /** `avatars`: `<uid>/<timestamp>-<name>`. */
  avatar: (uid: string, timestamp: number, fileName: string) => `${uid}/${timestamp}-${sanitiseFileName(fileName)}`,
  /** `driving-licenses`: `<uid>/<timestamp>-<sanitised name>`. */
  drivingLicense: (uid: string, timestamp: number, fileName: string) =>
    `${uid}/${timestamp}-${sanitiseFileName(fileName)}`,
  /** `vehicle-docs`: `<uid>/<vdocs table>/<uuid>.<ext>` (as the web's My Documents). */
  vehicleDocument: (uid: string, table: string, id: string, extension: string) =>
    `${uid}/${table}/${id}.${sanitiseFileName(extension)}`,
} as const;

export type OtpPurpose = 'signin' | 'signup';
