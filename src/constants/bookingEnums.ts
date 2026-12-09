/**
 * Every backend value the Book a Service flow sends or reads. Source: docs/api/web-booking-findings.md
 * (the web capture of 2026-11-26). Only what the capture SAW is verified; everything else is a best guess
 * marked UNVERIFIED with a TODO(backend) and listed in docs/qa/book-service-gaps.md. Never send an
 * UNVERIFIED value in a live test.
 */

/* ----------------------------------------- logistics_mode ----------------------------------------- */

/** The four web options, in the web's order. */
export const LOGISTICS_MODES = ['self', 'both', 'pickup', 'drop'] as const;
export type LogisticsMode = (typeof LOGISTICS_MODES)[number];

/** The DB value sent for each option. Only `both` (Pickup & Drop) was observed. */
export const LOGISTICS_MODE_VALUE: Record<LogisticsMode, string> = {
  /** TODO(backend): UNVERIFIED best guess for "Self drop & collect". */
  self: 'self',
  /** Verified (web capture: "Pickup & Drop" → `both`). */
  both: 'both',
  /** TODO(backend): UNVERIFIED best guess for "Pickup only". */
  pickup: 'pickup',
  /** TODO(backend): UNVERIFIED best guess for "Drop only". */
  drop: 'drop',
};
export const VERIFIED_LOGISTICS_MODES: readonly LogisticsMode[] = ['both'];

export const modeHasPickup = (m: LogisticsMode) => m === 'both' || m === 'pickup';
export const modeHasDrop = (m: LogisticsMode) => m === 'both' || m === 'drop';

/* --------------------------------------- payment_preference --------------------------------------- */

export const PAYMENT_PREFERENCES = ['online', 'cod'] as const;
export type PaymentPreference = (typeof PAYMENT_PREFERENCES)[number];
export const PAYMENT_PREFERENCE_VALUE: Record<PaymentPreference, string> = {
  /** TODO(backend): UNVERIFIED best guess for "Pay online". Not used in the live test. */
  online: 'online',
  /** Verified (web capture). */
  cod: 'cod',
};
export const VERIFIED_PAYMENT_PREFERENCES: readonly PaymentPreference[] = ['cod'];

/* ------------------------------------- booking_packages.item_type ------------------------------------ */

export const ITEM_TYPE = {
  /** Verified (web capture): the ONLY item_type observed. The app no longer sends it (Packages removed). */
  package: 'package',
  /**
   * TODO(backend): UNVERIFIED best guess for a custom service row. This is the single place the value is
   * defined; change it here once the backend confirms. Only 'package' is verified. The row also sends
   * `service_id` and `package_id: null`, both unconfirmed.
   * DO NOT submit a custom-service booking against the demo backend until the backend confirms this value.
   */
  service: 'service',
} as const;

/* ---------------------------------------- input_method ---------------------------------------- */

/**
 * TODO(backend): UNVERIFIED. A `booking_packages.input_method` column exists, but the web sent no concern
 * row (the concern lives in `service_bookings.concern_text`), so the app tracks text vs voice locally and
 * sends nothing until the backend says where it goes.
 */
export const INPUT_METHOD = { text: 'text', voice: 'voice' } as const;
export type InputMethod = keyof typeof INPUT_METHOD;

/* ------------------------------------------ submit rollback ------------------------------------------ */

/**
 * TODO(backend): UNVERIFIED. When call 2 or 3 still fails after its retry, the app deletes what it created
 * (`DELETE booking_packages?booking_id=eq.<id>`, then `DELETE service_bookings?id=eq.<id>`, each asking for
 * the deleted rows back) so no orphan booking is left. The web never deletes.
 *
 * This cleanup only works if RLS gives the customer DELETE access to their own just-created
 * `service_bookings` / `booking_packages` rows (and the server-side "Booking created" history row doesn't
 * block it by FK). Neither is confirmed. When the server doesn't confirm the delete (error, or 0 rows: RLS),
 * the booking stays and the app keeps the fallback: "contact support with booking number BK-…" plus a
 * resumable "Try again" that never creates a second booking. Set to false to disable the cleanup.
 *
 * The proper fix is server-side: one RPC that creates the booking, its items and its legs in a single
 * transaction (backend ask 2), which removes both the orphan and the need for a client delete.
 */
export const ROLLBACK_INCOMPLETE_BOOKING = true;

/* ----------------------------------------- logistics legs ----------------------------------------- */

/** Verified (web capture). */
export const LEG = { pickup: 'pickup', drop: 'drop' } as const;
/** Verified: the drop leg's address_text when "Confirm drop address after service completion" is ticked. */
export const DROP_CONFIRM_LATER_TEXT = 'To be confirmed after service completion';

/* ---------------------------------------------- status ---------------------------------------------- */

/**
 * service_bookings.status: the DB values from docs/api/ENDPOINTS.md row 102 (= docs/api/openapi.json), in
 * that order, which is also the web's Status filter order; paired with the web's labels. Only `requested`
 * has been seen in live data (TODO(backend): confirm the rest, especially `at_center`, see
 * docs/qa/book-service-gaps.md). The app WRITES none of these except `requested` (on submit).
 * Unknown values are shown title-cased.
 */
export const BOOKING_STATUSES = [
  'requested',
  'accepted',
  'rejected',
  'picked_up',
  'at_center',
  'estimate_sent',
  'estimate_approved',
  'estimate_rejected',
  'in_service',
  'service_completed',
  'invoiced',
  'paid',
  'out_for_delivery',
  'delivered',
  'cancelled',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_STATUS_LABELS: Readonly<Record<BookingStatus, string>> = {
  requested: 'Requested',
  accepted: 'Accepted',
  rejected: 'Rejected',
  picked_up: 'Picked up',
  at_center: 'At service center',
  estimate_sent: 'Estimate sent',
  estimate_approved: 'Estimate approved',
  estimate_rejected: 'Estimate rejected',
  in_service: 'In service',
  service_completed: 'Service completed',
  invoiced: 'Invoiced',
  paid: 'Paid',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

/**
 * booking_estimations.items[].status (docs/api/ENDPOINTS.md row 104) → the web's "Service progress" labels.
 * Only "Todo" was seen on the web; the others are the snake_case values' plain labels.
 */
export const ESTIMATE_ITEM_STATUS_LABELS: Readonly<Record<string, string>> = {
  todo: 'Todo',
  in_progress: 'In progress',
  on_hold: 'On hold',
  done: 'Done',
  to_be_discussed: 'To be discussed',
};

export const VERIFIED_STATUSES: readonly string[] = ['requested'];
export const STATUS_REQUESTED = 'requested';

/* ------------------------------------------ time / slots ------------------------------------------ */

/** TODO(backend): confirm the booking horizon (the web showed only days within ~10 days). */
export const BOOKING_HORIZON_DAYS = 7;
/** The web cuts opening hours into 1-hour windows (no slot ids exist). */
export const SLOT_MINUTES = 60;
/** Slots are local to India: Asia/Kolkata is UTC+05:30 all year (no DST). */
export const BOOKING_TIMEZONE = 'Asia/Kolkata';
export const BOOKING_TZ_OFFSET_MINUTES = 330;
/**
 * TODO(backend): `day_of_week` convention unconfirmed. The capture had 1 = Monday, 2 = Tuesday; Sunday may
 * be 0 or 7, so both are accepted.
 */
export const SUNDAY_DAY_OF_WEEK = [0, 7] as const;

/** The web's client-side "waiting for the center" countdown (TODO(backend): enforced on the server?). */
export const ACCEPT_WINDOW_MINUTES = 10;

/* ---------------------------------------------- limits ---------------------------------------------- */

export const CONCERN_MAX_LENGTH = 500;
export const PICKUP_TEXT_MIN_LENGTH = 5;
export const BOOKINGS_PAGE_SIZE = 25;
/** My Bookings search loads at most this many pages (500 bookings), then shows "Showing first N results". */
export const BOOKINGS_SEARCH_MAX_PAGES = 20;

/** Menu paths (rows of `menus`) whose permissions gate the two entries. */
export const BOOK_SERVICE_MENU_PATH = '/my-services/book-service';
export const MY_BOOKINGS_MENU_PATH = '/my-services/my-bookings';

/** "INTERIROR" → "Interior" (the site's typo is fixed for display only). */
export const CATEGORY_LABEL_FIXES: Readonly<Record<string, string>> = { INTERIROR: 'INTERIOR' };
