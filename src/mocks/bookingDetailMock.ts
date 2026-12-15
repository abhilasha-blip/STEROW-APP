/**
 * Booking Details fixtures (UI phase: BOOKING_DETAIL_PREVIEW). Typed like the backend tables
 * (src/types/bookingDetail.ts). Times are built relative to `now` in Asia/Kolkata, so "Today" / "Tomorrow"
 * read as in the designs whenever the screen is opened; tests pass a fixed `now`.
 *
 * Scenarios (BOOKING_DETAIL_SCENARIO in src/config/bookingDetail.ts):
 * - requested: just booked; services editable; no estimate, no inspections, no activity yet.
 * - pickupEnRoute: accepted; the driver is on the way to pick the vehicle up (map preview).
 * - estimateSent: at the centre; estimate waiting for the customer (Accept / Revise).
 * - inService: estimate accepted; inspections 3/8; Track Service in progress; 5 gallery items.
 * - invoiceUnpaid: service done, invoice issued and not paid yet (designs 11 / 12: Pay Online / Pay at Center).
 * - completed: invoice paid; all inspections; every service completed; the full log.
 * Media `uri`s are null: no sample files ship, the tiles draw placeholders.
 */
import type { BookingDetailScenario } from '@/config/bookingDetail';
import type {
  BookingDetailHeader,
  BookingEstimation,
  BookingGallery,
  BookingInspections,
  BookingInvoice,
  BookingLogEntry,
  BookingOverview,
  BookingPackageItem,
  BookingPickupDrop,
  BookingServices,
  BookingTrackService,
  InspectionSlot,
  LogisticsLeg,
  TrackServiceItem,
} from '@/types/bookingDetail';
import { BOOKING_TZ_OFFSET_MINUTES } from '@/constants/bookingEnums';
import { addDays, istParts, toMinutes } from '@/utils/booking/time';

/** Every section filled for its scenario; useBookingDetailSections hides what the status doesn't show. */
export type BookingDetailFixture = {
  header: BookingDetailHeader;
  overview: BookingOverview;
  services: BookingServices;
  estimation: BookingEstimation | null;
  pickupDrop: BookingPickupDrop;
  inspections: BookingInspections | null;
  track: BookingTrackService | null;
  gallery: BookingGallery | null;
  invoice: BookingInvoice | null;
  logs: BookingLogEntry[];
};

export const BOOKING_DETAIL_SCENARIOS: readonly BookingDetailScenario[] = ['requested', 'pickupEnRoute', 'estimateSent', 'inService', 'invoiceUnpaid', 'completed'];

const STATUS: Record<BookingDetailScenario, string> = {
  requested: 'requested',
  pickupEnRoute: 'accepted',
  estimateSent: 'estimate_sent',
  inService: 'in_service',
  invoiceUnpaid: 'invoiced',
  completed: 'paid',
};

/** ISO instant of `HH:MM` Asia/Kolkata, `dayOffset` days from `now`'s IST date. */
export function istAt(now: Date, dayOffset: number, hhmm: string): string {
  const [y, m, d] = addDays(istParts(now).date, dayOffset).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + (toMinutes(hhmm) - BOOKING_TZ_OFFSET_MINUTES) * 60_000).toISOString();
}

const CENTRE = 'AutoCare Garage, Gachibowli';
const CENTRE_SHORT = 'AutoCare Garage';
const PICKUP_ADDRESS = 'Flat 502, Sri Sai Residency, Gachibowli, Hyderabad – 500032';
const DRIVER = { name: 'Ramesh Kumar', phone: '9876543210', avatarUri: null };

/** booking_packages as booked (02). */
const PACKAGES: BookingPackageItem[] = [
  { id: 'p1', itemType: 'package', name: 'Engine Oil & Filter Change', price: 1800 },
  { id: 'p2', itemType: 'package', name: 'Air Filter Cleaning / Replacement', price: 450 },
  { id: 'p3', itemType: 'package', name: 'AC Filter Cleaning', price: 600 },
  { id: 'p4', itemType: 'package', name: 'Brake Inspection & Cleaning', price: 500 },
  { id: 'p5', itemType: 'package', name: 'General Health Check (40 point)', price: 0 },
];

/** Design 10: two lines set aside for later (not in the totals). */
const SAVED_FOR_LATER: BookingEstimation['savedForLater'] = [
  { id: 'e-wheel', name: 'Wheel Alignment & Balancing', amount: 1600, kind: 'service' },
  { id: 'e-battery', name: 'Battery Health Check', amount: 300, kind: 'service' },
];

/** 03 / 10: 7 lines, ₹7,300 + 18% GST ₹1,314 = ₹8,614; `saved` adds the two Saved for Later lines. */
const estimation = (status: BookingEstimation['status'], now: Date, saved = false): BookingEstimation => ({
  id: 'est-1',
  status,
  lines: [
    ...PACKAGES.map(p => ({ id: `e-${p.id}`, name: p.name, amount: p.price ?? 0, kind: 'service' as const })),
    { id: 'e-labour', name: 'Labour Charges', amount: 1200, kind: 'labour' },
    { id: 'e-parts', name: 'Spare Parts (Estimated)', amount: 2750, kind: 'parts' },
  ],
  savedForLater: saved ? SAVED_FOR_LATER : [],
  subtotal: 7300,
  taxRatePercent: 18,
  taxAmount: 1314,
  totalAmount: 8614,
  createdAt: istAt(now, 0, '14:40'),
});

const pickupLeg = (status: LogisticsLeg['status'], tracking: boolean): LogisticsLeg => ({
  leg: 'pickup',
  addressText: PICKUP_ADDRESS,
  confirmLater: false,
  contactPhone: '9876543210',
  status,
  driver: status === 'pending' ? null : DRIVER,
  tracking: tracking ? { driverDistanceKm: 2.3, etaMinutes: 26, routeDistanceKm: 10.8 } : null,
});

const dropLeg = (confirmLater: boolean): LogisticsLeg => ({
  leg: 'drop',
  addressText: confirmLater ? '' : PICKUP_ADDRESS,
  confirmLater,
  contactPhone: '9876543210',
  status: 'pending',
  driver: null,
  tracking: null,
});

const INSPECTION_ORDER: InspectionSlot[] = ['front', 'rear', 'left', 'right', 'interior', 'odometer', 'tyre1', 'tyre2'];

const inspections = (uploaded: number, now: Date): BookingInspections => ({
  stage: 'pickup',
  photos: INSPECTION_ORDER.map((slot, i) => ({
    slot,
    uploaded: i < uploaded,
    uri: null,
    uploadedAt: i < uploaded ? istAt(now, 0, '13:25') : null,
  })),
});

/** 06 / 08: the five service items. */
const SERVICE_ITEMS: Omit<TrackServiceItem, 'status'>[] = [
  { id: 's1', name: 'Engine Oil & Filter Change', subtitle: 'Engine oil (5W-30) + Oil filter', icon: 'oil' },
  { id: 's2', name: 'Air Filter Replacement', subtitle: 'Engine air filter', icon: 'airFilter' },
  { id: 's3', name: 'Brake Service', subtitle: 'Brake pad check & cleaning', icon: 'brake' },
  { id: 's4', name: 'Wheel Alignment & Balancing', subtitle: 'All 4 wheels', icon: 'tyre' },
  { id: 's5', name: 'General Checkup', subtitle: 'Fluid levels, battery, lights, etc.', icon: 'checkup' },
];

const track = (statuses: TrackServiceItem['status'][], now: Date, at: string): BookingTrackService => ({
  items: SERVICE_ITEMS.map((s, i) => ({ ...s, status: statuses[i] ?? 'pending' })),
  lastUpdatedAt: istAt(now, 0, at),
});

/** 07: 3 + 2 files, the first a 15 s video. */
const gallery = (now: Date): BookingGallery => ({
  groups: [
    {
      id: 'g1',
      serviceName: 'Oil Change',
      description: 'Old oil drain and new oil fill photos/videos.',
      icon: 'oil',
      files: [
        { id: 'f1', kind: 'video', uri: null, durationSeconds: 15, caption: 'New engine oil (0W-30)', createdAt: istAt(now, 0, '15:05') },
        { id: 'f2', kind: 'image', uri: null, durationSeconds: null, caption: 'Filling new oil', createdAt: istAt(now, 0, '15:08') },
        { id: 'f3', kind: 'image', uri: null, durationSeconds: null, caption: 'Old oil drained', createdAt: istAt(now, 0, '15:02') },
      ],
    },
    {
      id: 'g2',
      serviceName: 'Air Filter Replacement',
      description: 'Show old vs new air filter replacement.',
      icon: 'airFilter',
      files: [
        { id: 'f4', kind: 'image', uri: null, durationSeconds: null, caption: 'Old air filter', createdAt: istAt(now, 0, '15:20') },
        { id: 'f5', kind: 'image', uri: null, durationSeconds: null, caption: 'New air filter', createdAt: istAt(now, 0, '15:24') },
      ],
    },
  ],
});

/** 08: ₹10,600 + GST 18% ₹1,908 = ₹12,508. */
const invoice = (paid: boolean, now: Date): BookingInvoice => ({
  id: 'inv-1',
  invoiceNo: 'INV-STR-4217',
  paymentStatus: paid ? 'paid' : 'unpaid',
  issuedAt: istAt(now, 0, '17:12'),
  lines: SERVICE_ITEMS.map((s, i) => ({ id: s.id, name: s.name, subtitle: s.subtitle, icon: s.icon, amount: [4500, 1200, 2800, 1600, 500][i] })),
  subtotal: 10600,
  taxRatePercent: 18,
  taxes: 1908,
  totalAmount: 12508,
  paidAt: paid ? istAt(now, 0, '17:18') : null,
  rewardPointsOnline: 120,
});

/** 09, newest first. */
const LOG_STEPS: [title: string, day: number, at: string][] = [
  ['Invoice Paid', 0, '17:18'],
  ['Invoice Generated', 0, '17:12'],
  ['Quality Check Completed', 0, '16:40'],
  ['Service In Progress', 0, '15:10'],
  ['Inspection Completed', 0, '14:25'],
  ['Vehicle Received', 0, '13:50'],
  ['Vehicle Picked Up', 0, '13:20'],
  ['Booking Confirmed', -1, '20:12'],
];
/** The last `count` log steps (oldest steps drop off first), newest first. */
const logs = (count: number, now: Date): BookingLogEntry[] =>
  LOG_STEPS.slice(LOG_STEPS.length - count).map(([title, day, at], i) => ({ id: `log-${i}`, title, at: istAt(now, day, at) }));

const header = (bookingId: string, status: string): BookingDetailHeader => ({
  bookingId,
  bookingNo: 'LD-1028',
  status,
  vehicleName: 'Hyundai Creta SX (O)',
  registrationNumber: 'TS09 EV 2345',
  odometerKm: 40258,
  imageUri: null,
});

/** 01: the slot `slotDay` days from today, 2–5 PM. */
const overview = (now: Date, slotDay: number, driverAssigned: boolean, technicianName: string | null): BookingOverview => ({
  slotDate: addDays(istParts(now).date, slotDay),
  slotStart: '14:00',
  slotEnd: '17:00',
  serviceCenterName: CENTRE,
  driverPickupArea: 'Gachibowli',
  driverAssigned,
  technicianName,
});

/** The fixture for one scenario (`now`: the clock "Today" is measured against). */
export function buildBookingDetailFixture(scenario: BookingDetailScenario, bookingId: string, now: Date = new Date()): BookingDetailFixture {
  const status = STATUS[scenario];
  const base = {
    header: header(bookingId, status),
    services: { items: PACKAGES, canEditServices: scenario === 'requested' },
  };
  const ov = (day: number, driver: boolean, tech: string | null) => overview(now, day, driver, tech);
  switch (scenario) {
    case 'requested':
      return {
        ...base,
        overview: ov(1, false, null),
        estimation: null,
        pickupDrop: { mode: 'both', serviceCenterName: CENTRE_SHORT, pickup: pickupLeg('pending', false), drop: dropLeg(true) },
        inspections: null,
        track: null,
        gallery: null,
        invoice: null,
        logs: [],
      };
    case 'pickupEnRoute':
      return {
        ...base,
        overview: ov(0, true, null),
        estimation: null,
        // Design 04 shows the pickup leg only: a pickup-only booking.
        pickupDrop: { mode: 'pickup', serviceCenterName: CENTRE_SHORT, pickup: pickupLeg('en_route', true), drop: null },
        inspections: null,
        track: null,
        gallery: null,
        invoice: null,
        logs: logs(1, now),
      };
    case 'estimateSent':
      return {
        ...base,
        overview: ov(0, true, 'Ramesh Kumar'),
        estimation: estimation('sent', now, true),
        pickupDrop: { mode: 'both', serviceCenterName: CENTRE_SHORT, pickup: pickupLeg('completed', false), drop: dropLeg(true) },
        inspections: inspections(3, now),
        track: null,
        gallery: null,
        invoice: null,
        logs: logs(4, now),
      };
    case 'inService':
      return {
        ...base,
        overview: ov(0, true, 'Ramesh Kumar'),
        estimation: estimation('approved', now),
        pickupDrop: { mode: 'both', serviceCenterName: CENTRE_SHORT, pickup: pickupLeg('completed', false), drop: dropLeg(true) },
        inspections: inspections(3, now),
        track: track(['completed', 'completed', 'in_progress', 'pending', 'pending'], now, '14:18'),
        gallery: gallery(now),
        invoice: null,
        logs: logs(5, now),
      };
    case 'invoiceUnpaid':
      return {
        ...base,
        overview: ov(0, true, 'Ramesh Kumar'),
        estimation: estimation('approved', now),
        pickupDrop: { mode: 'both', serviceCenterName: CENTRE_SHORT, pickup: pickupLeg('completed', false), drop: dropLeg(false) },
        inspections: inspections(8, now),
        track: track(['completed', 'completed', 'completed', 'completed', 'completed'], now, '16:40'),
        gallery: gallery(now),
        invoice: invoice(false, now),
        logs: logs(7, now),
      };
    case 'completed':
      return {
        ...base,
        overview: ov(0, true, 'Ramesh Kumar'),
        estimation: estimation('approved', now),
        pickupDrop: { mode: 'both', serviceCenterName: CENTRE_SHORT, pickup: pickupLeg('completed', false), drop: dropLeg(false) },
        inspections: inspections(8, now),
        track: track(['completed', 'completed', 'completed', 'completed', 'completed'], now, '16:40'),
        gallery: gallery(now),
        invoice: invoice(true, now),
        logs: logs(8, now),
      };
  }
}
