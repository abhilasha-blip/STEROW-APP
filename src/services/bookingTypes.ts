/** Book a Service: the app-side shapes the services return (mapped from src/api/schemas/booking.ts). */

export type BookableVehicle = {
  id: string;
  vehicleNumber: string;
  /** "Hyundai Verna 1.6 VTVT SX". */
  name: string;
  makeName: string;
  fuelType: string | null;
  transmissionType: string | null;
  colour: string | null;
  currentOdometer: number | null;
  lastServiceDate: string | null;
};

export type CatalogItem = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  discountedPrice: number | null;
};

export type CatalogService = CatalogItem & { categoryId: string | null; categoryName: string | null };

export type BookingCentre = {
  branchId: string;
  vendorId: string;
  vendorName: string;
  branchName: string;
  brandNames: string[];
  multibrand: boolean;
  address: string | null;
  city: string | null;
  state: string | null;
  pinCode: string | null;
  mainBranch: boolean;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
};

export type BookingListItem = {
  id: string;
  bookingNo: string;
  status: string;
  vehicleId: string | null;
  vehicleNumber: string | null;
  vehicleLabel: string | null;
  centreName: string | null;
  branchName: string | null;
  branchAddress: string | null;
  slotDate: string | null;
  slotStart: string | null;
  slotEnd: string | null;
  createdAt: string;
};

/** `includes`: the package's services (from `booking_package_catalog`), [] when unknown or not a package. */
export type BookingItem = { id: string; type: string | null; name: string; price: number | null; includes: string[] };
export type LogisticsLeg = { leg: string; confirmLater: boolean; addressText: string | null; contactPhone: string | null; status: string | null };
export type StatusEvent = { id: string; from: string | null; to: string; note: string | null; at: string };
export type StaffMember = { role: string; name: string; phone: string | null };

/** A section read on its own: when its call fails, only that section shows an error. */
export type Loadable<T> = { ok: true; data: T } | { ok: false };

export type EstimateLine = { name: string; price: number | null; status: string | null };
export type Estimate = {
  id: string;
  lines: EstimateLine[];
  /**
   * TODO(backend): UNVERIFIED mapping of the web's rows to columns: Services = parts_amount, Labour =
   * labour_amount, Service tax = taxes, Spare parts = spare_parts_amount, Parts tax = spare_parts_tax.
   */
  services: number | null;
  labour: number | null;
  serviceTax: number | null;
  spareParts: number | null;
  partsTax: number | null;
  platformFee: number | null;
  total: number | null;
  notes: string | null;
  changeNote: string | null;
  status: string | null;
  createdAt: string;
};
export type Inspection = { id: string; stage: string | null; odometer: number | null; fuelLevel: string | null; notes: string | null; at: string };
export type Invoice = {
  id: string;
  invoiceNo: string | null;
  amount: number | null;
  taxes: number | null;
  spareParts: number | null;
  partsTax: number | null;
  platformFee: number | null;
  total: number | null;
  paymentStatus: string | null;
  paymentMethod: string | null;
  paidAt: string | null;
};

export type BookingDetail = BookingListItem & {
  vendorId: string | null;
  branchId: string | null;
  logisticsMode: string | null;
  paymentPreference: string | null;
  concernText: string | null;
  odometer: number | null;
  items: BookingItem[];
  legs: LogisticsLeg[];
  history: StatusEvent[];
  staff: StaffMember[];
  technicianId: string | null;
  /**
   * Optional lookups that failed (the booking itself loaded): the screen shows what it has plus an inline
   * "Couldn't load …" with Retry for each, never the whole-screen error.
   */
  failed: { labels: boolean; items: boolean; legs: boolean; history: boolean; staff: boolean };
  /** Newest estimate (null = none yet). */
  estimate: Loadable<Estimate | null>;
  inspections: Loadable<Inspection[]>;
  invoices: Loadable<Invoice[]>;
};

/** One page of My Bookings; `total` is the server's exact count for the current filter (null = unknown). */
export type BookingPage = { items: BookingListItem[]; hasMore: boolean; total: number | null };
