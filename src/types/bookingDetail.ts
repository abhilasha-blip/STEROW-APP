/**
 * Booking Details: the app-side shape of each accordion section. Each type names the backend table it
 * will be read from (service_bookings + booking_* in the web's drizzle migrations; booking_files is
 * planned), so the next phase only swaps useBookingDetailSections' source, not the components.
 */

/** The accordion's sections, in screen order (BOOKING_DETAIL_SECTIONS). */
export type BookingDetailSectionKey =
  | 'overview'
  | 'services'
  | 'estimations'
  | 'pickupDrop'
  | 'inspections'
  | 'track'
  | 'gallery'
  | 'invoice'
  | 'logs';

export const BOOKING_DETAIL_SECTIONS: readonly BookingDetailSectionKey[] = [
  'overview',
  'services',
  'estimations',
  'pickupDrop',
  'inspections',
  'track',
  'gallery',
  'invoice',
  'logs',
];

/** Whether a section shows its data or its empty state (statusToSectionVisibility). */
export type SectionVisibility = 'content' | 'empty';
export type SectionVisibilityMap = Readonly<Record<BookingDetailSectionKey, SectionVisibility>>;

/** Icon tile shown in front of a service row (Track Service, Gallery, Invoice). */
export type ServiceIconKey = 'oil' | 'airFilter' | 'brake' | 'tyre' | 'checkup' | 'ac' | 'generic';

/** Vehicle summary card (service_bookings + user_vehicles). No image source exists yet: `imageUri` is null. */
export type BookingDetailHeader = {
  bookingId: string;
  /** service_bookings.booking_no, shown as "#LD-1028". */
  bookingNo: string;
  /** service_bookings.status (raw; StatusChip maps it). */
  status: string;
  /** "Hyundai Creta SX (O)": make model variant. */
  vehicleName: string;
  registrationNumber: string;
  /** service_bookings.booking_odometer. */
  odometerKm: number | null;
  imageUri: string | null;
};

/** Section A (service_bookings + booking_logistics + staff). Times are "HH:MM" in Asia/Kolkata. */
export type BookingOverview = {
  slotDate: string;
  slotStart: string;
  slotEnd: string;
  serviceCenterName: string;
  /** null = no driver; otherwise the pickup area ("Gachibowli"). */
  driverPickupArea: string | null;
  driverAssigned: boolean;
  technicianName: string | null;
};

/** booking_packages (item_type package | concern) and custom services. */
export type BookingPackageItem = {
  id: string;
  itemType: 'package' | 'concern' | 'custom';
  name: string;
  price: number | null;
};

/** Section B. `canEditServices`: trash + "Add Service / Item" (assumed true only while Requested). */
export type BookingServices = { items: BookingPackageItem[]; canEditServices: boolean };

/** booking_estimations.status. */
export type EstimationStatus = 'draft' | 'sent' | 'approved' | 'rejected';

/** booking_estimations.items[] plus the labour_amount / parts_amount rows. */
export type EstimationLine = { id: string; name: string; amount: number; kind: 'service' | 'labour' | 'parts' };

/** Section C (booking_estimations, newest). */
export type BookingEstimation = {
  id: string;
  status: EstimationStatus;
  lines: EstimationLine[];
  /**
   * Lines the customer set aside ("Saved for Later"): not in the subtotal. TODO(backend): no column or
   * line status for this is known yet (booking_estimation lines' status?).
   */
  savedForLater: EstimationLine[];
  subtotal: number;
  taxRatePercent: number;
  /** booking_estimations.taxes. */
  taxAmount: number;
  /** booking_estimations.total_amount. */
  totalAmount: number;
  createdAt: string;
};

/** booking_logistics.status. */
export type LogisticsLegStatus = 'pending' | 'en_route' | 'arrived' | 'completed' | 'cancelled';

export type LogisticsDriver = { name: string; phone: string; avatarUri: string | null };

/** Live tracking for the map preview (booking_logistics.current_lat / current_lng + a route estimate). */
export type LogisticsTracking = {
  driverDistanceKm: number;
  etaMinutes: number;
  routeDistanceKm: number;
};

/** One booking_logistics row. */
export type LogisticsLeg = {
  leg: 'pickup' | 'drop';
  /** booking_logistics.address_text ('' while confirm_later). */
  addressText: string;
  confirmLater: boolean;
  contactPhone: string;
  status: LogisticsLegStatus;
  driver: LogisticsDriver | null;
  tracking: LogisticsTracking | null;
};

/** Section D. `mode`: service_bookings.logistics_mode. */
export type BookingPickupDrop = {
  mode: 'self' | 'pickup' | 'drop' | 'both';
  serviceCenterName: string;
  pickup: LogisticsLeg | null;
  drop: LogisticsLeg | null;
};

/** The eight inspection angles, in grid order. */
export type InspectionSlot = 'front' | 'rear' | 'left' | 'right' | 'interior' | 'odometer' | 'tyre1' | 'tyre2';

/** One booking_inspections.photo_paths entry, by angle. `uri` null while uploaded = no preview (fixtures). */
export type InspectionPhoto = { slot: InspectionSlot; uploaded: boolean; uri: string | null; uploadedAt: string | null };

/** Section E (booking_inspections, stage pickup / center). */
export type BookingInspections = { stage: 'pickup' | 'center' | 'drop'; photos: InspectionPhoto[] };

/** booking_estimations.items[].status, grouped for the chip. */
export type ServiceItemStatus = 'completed' | 'in_progress' | 'pending';

export type TrackServiceItem = { id: string; name: string; subtitle: string; icon: ServiceIconKey; status: ServiceItemStatus };

/** Section F. */
export type BookingTrackService = { items: TrackServiceItem[]; lastUpdatedAt: string };

/** booking_files (planned): one photo / video, kept 7 days after upload. */
export type BookingFile = {
  id: string;
  kind: 'image' | 'video';
  /** Signed URL; null in the fixtures (a placeholder tile is drawn). */
  uri: string | null;
  durationSeconds: number | null;
  caption: string;
  createdAt: string;
};

/** Section G: files grouped by service item. */
export type GalleryGroup = { id: string; serviceName: string; description: string; icon: ServiceIconKey; files: BookingFile[] };
export type BookingGallery = { groups: GalleryGroup[] };

/** booking_invoices_payments.payment_status. */
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';

export type InvoiceLine = { id: string; name: string; subtitle: string; icon: ServiceIconKey; amount: number };

/** Section H (booking_invoices_payments, newest). */
export type BookingInvoice = {
  id: string;
  invoiceNo: string;
  paymentStatus: PaymentStatus;
  issuedAt: string;
  lines: InvoiceLine[];
  subtotal: number;
  taxRatePercent: number;
  taxes: number;
  totalAmount: number;
  paidAt: string | null;
  /**
   * "Gain N reward points on online payment" (design 11); null hides the line. TODO(backend): source and
   * formula unknown (loyalty rules?).
   */
  rewardPointsOnline: number | null;
};

/** How the customer means to pay an unpaid invoice (designs 11 / 12). UI only: nothing is sent yet. */
export type InvoicePaymentMethod = 'online' | 'center';

/** Section I: booking_status_history rows (and logistics / invoice events), newest first. */
export type BookingLogEntry = { id: string; title: string; at: string };

/** What useBookingDetailSections returns: null = the section shows its empty state. */
export type BookingDetailSections = {
  header: BookingDetailHeader;
  overview: BookingOverview;
  services: BookingServices | null;
  estimation: BookingEstimation | null;
  pickupDrop: BookingPickupDrop | null;
  inspections: BookingInspections | null;
  track: BookingTrackService | null;
  gallery: BookingGallery | null;
  invoice: BookingInvoice | null;
  logs: BookingLogEntry[] | null;
  visibility: SectionVisibilityMap;
};
