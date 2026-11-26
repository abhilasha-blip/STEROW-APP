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

export type CatalogPackage = CatalogItem & { serviceNames: string[] };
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

export type BookingItem = { id: string; type: string | null; name: string; price: number | null };
export type LogisticsLeg = { leg: string; confirmLater: boolean; addressText: string | null; contactPhone: string | null; status: string | null };
export type StatusEvent = { id: string; from: string | null; to: string; note: string | null; at: string };
export type StaffMember = { role: string; name: string; phone: string | null };

export type BookingDetail = BookingListItem & {
  vendorId: string | null;
  branchId: string | null;
  logisticsMode: string | null;
  paymentPreference: string | null;
  concernText: string | null;
  talkToTechnician: boolean;
  odometer: number | null;
  items: BookingItem[];
  legs: LogisticsLeg[];
  history: StatusEvent[];
  staff: StaffMember[];
};
