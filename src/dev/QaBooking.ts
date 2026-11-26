/**
 * DEV ONLY: Book a Service screenshot states. The data below has the SHAPE of the web capture
 * (docs/api/web-booking-findings.md §4) so the screens render as they do with the backend; it is never
 * used by the app outside these launch scenarios (App.tsx requires src/dev only under __DEV__).
 */
import type { InfiniteData } from '@tanstack/react-query';
import { queryClient } from '@/api/queryClient';
import { queryKeys } from '@/hooks/api/queryKeys';
import type { BookableVehicle, BookingCentre, BookingDetail, BookingListItem, CatalogPackage, CatalogService } from '@/services/bookingTypes';
import { initialWizardValues, useBookingWizardStore, type WizardValues } from '@/store/bookingWizardStore';
import type { BranchSchedule } from '@/utils/booking/slots';
import { addDays, istParts } from '@/utils/booking/time';

const today = () => istParts(new Date()).date;

export const QA_BOOKABLE: BookableVehicle[] = [
  { id: 'v1', vehicleNumber: 'TS09 EV 2345', name: 'MG ZS EV Exclusive', makeName: 'MG', fuelType: 'Electric', transmissionType: 'Automatic', colour: null, currentOdometer: 12000, lastServiceDate: null },
  { id: 'v2', vehicleNumber: 'TEST0001', name: 'Hyundai Verna 1.6 VTVT SX', makeName: 'Hyundai', fuelType: 'Petrol', transmissionType: 'Manual', colour: null, currentOdometer: 1000, lastServiceDate: null },
];
export const QA_PACKAGES: CatalogPackage[] = [
  { id: 'p-basic', name: 'Basic Service', description: null, price: 1599, discountedPrice: null, serviceNames: ['Engine Oil Replacement', 'Oil Filter Replacement', 'Air Filter Cleaning', 'Coolant Topup (200ml)'] },
  { id: 'p-adv', name: 'Advanced Service', description: null, price: 3192, discountedPrice: 2799, serviceNames: ['AC Filter Replacement', 'Air Filter Replacement', 'Coolant Topup (200ml)', 'Engine Flushing', 'Engine Oil Replacement', 'Gear Oil Topup', 'Heater/Spark Plug Checking', 'Oil Filter Replacement'] },
  { id: 'p-comp', name: 'Comprehensive Service', description: null, price: 2444, discountedPrice: 2149, serviceNames: ['Engine Oil Replacement', 'Oil Filter Replacement', 'Brake Inspection', 'Wheel Alignment'] },
];
export const QA_SERVICES: CatalogService[] = [
  { id: 's-ac', name: 'AC Filter Replacement', description: null, price: 349, discountedPrice: 299, categoryId: 'c1', categoryName: 'ESSENTIAL SERVICES' },
  { id: 's-oil', name: 'Engine Oil Replacement', description: null, price: 1299, discountedPrice: null, categoryId: 'c1', categoryName: 'ESSENTIAL SERVICES' },
  { id: 's-vac', name: 'Interior Vacuuming', description: null, price: 499, discountedPrice: 399, categoryId: 'c2', categoryName: 'INTERIROR' },
  { id: 's-ride', name: 'Long Ride Check', description: null, price: 699, discountedPrice: null, categoryId: 'c3', categoryName: 'LONG RIDE SERVICES' },
  { id: 's-perf', name: 'Throttle Body Cleaning', description: null, price: 899, discountedPrice: 749, categoryId: 'c4', categoryName: 'PERFORMANCE SERVICES' },
];
const centre = (id: string, vname: string, branch: string, area: string, brands: string[], multi: boolean, main: boolean, lat: number | null, lng: number | null): BookingCentre => ({
  branchId: id,
  vendorId: `vendor-${id}`,
  vendorName: vname,
  branchName: branch,
  brandNames: brands,
  multibrand: multi,
  address: `${area}, Hyderabad`,
  city: 'Hyderabad',
  state: 'Telangana',
  pinCode: '500084',
  mainBranch: main,
  latitude: lat,
  longitude: lng,
  phone: '04012345678',
});
/** As captured: coordinates null. */
export const QA_CENTRES: BookingCentre[] = [
  centre('b1', 'Kun Hyundai Service Centre', 'Kun Hyundai Kondapur', 'Kondapur', ['Hyundai'], false, true, null, null),
  centre('b2', 'Bosch Car Service', 'Madhapur', 'Madhapur', ['Hyundai', 'MG', 'Tata'], true, false, null, null),
  centre('b3', 'MG Service Center', 'Gachibowli', 'Gachibowli', ['MG'], false, true, null, null),
];
/** Same centres with coordinates (to show distances with "My Location"; real rows have none yet). */
export const QA_CENTRES_WITH_COORDS: BookingCentre[] = [
  { ...QA_CENTRES[0], latitude: 17.4699, longitude: 78.3578 },
  { ...QA_CENTRES[1], latitude: 17.4483, longitude: 78.3915 },
  { ...QA_CENTRES[2], latitude: 17.4401, longitude: 78.3489 },
];
/** As captured (1 = Mon 09:30–12:30, 2 = Tue 12:30–14:30), plus the other weekdays. */
export const QA_SCHEDULE: BranchSchedule = {
  hours: [1, 2, 3, 4, 5, 6, 7].map(d => ({ dayOfWeek: d, from: d === 7 ? '10:00' : '09:30', to: d === 7 ? '13:00' : '17:30' })),
  holidays: [],
};

const SAMPLE_CREATED = () => new Date(Date.now() - 2 * 60_000).toISOString();
const listItem = (id: string, no: string, status: string, day: number, start: string, end: string): BookingListItem => ({
  id,
  bookingNo: no,
  status,
  vehicleId: 'v2',
  vehicleNumber: 'TEST0001',
  vehicleLabel: 'Hyundai Verna',
  centreName: 'Kun Hyundai Service Centre',
  branchName: 'Kun Hyundai Kondapur',
  branchAddress: 'Kondapur, Hyderabad',
  slotDate: addDays(today(), day),
  slotStart: start,
  slotEnd: end,
  createdAt: SAMPLE_CREATED(),
});
export const QA_BOOKINGS: BookingListItem[] = [
  listItem('bk1', 'BK-71390C91', 'requested', 3, '09:30', '10:30'),
  listItem('bk2', 'BK-5A2F11D0', 'in_service', -4, '11:30', '12:30'),
  listItem('bk3', 'BK-0C77E2A9', 'delivered', -20, '14:30', '15:30'),
];
export const QA_DETAIL: BookingDetail = {
  ...QA_BOOKINGS[0],
  vendorId: 'vendor-b1',
  branchId: 'b1',
  logisticsMode: 'both',
  paymentPreference: 'cod',
  concernText: null,
  talkToTechnician: false,
  odometer: 1200,
  items: [{ id: 'i1', type: 'package', name: 'Basic Service', price: 1599 }],
  legs: [
    { leg: 'pickup', confirmLater: false, addressText: 'Kondapur, Hyderabad, Telangana, India', contactPhone: '9999999999', status: null },
    { leg: 'drop', confirmLater: true, addressText: 'To be confirmed after service completion', contactPhone: '9999999999', status: null },
  ],
  history: [{ id: 'h1', from: null, to: 'requested', note: 'Booking created', at: SAMPLE_CREATED() }],
  staff: [],
};

/** Puts the backend-shaped data in the query cache (no network) and the wizard values in the store. */
export function seedBooking(uid: string, opts: { wizard?: Partial<WizardValues>; vehicles?: BookableVehicle[]; centres?: BookingCentre[] }) {
  const fresh = { staleTime: Infinity, gcTime: Infinity };
  const set = <T,>(key: readonly unknown[], data: T) => {
    queryClient.setQueryDefaults(key, fresh);
    queryClient.setQueryData(key, data);
  };
  const vehicles = opts.vehicles ?? QA_BOOKABLE;
  set(queryKeys.bookableVehicles(uid), vehicles);
  vehicles.forEach(v => set(queryKeys.latestOdometer(v.id), v.currentOdometer ?? 0));
  set(queryKeys.bookingPackages(), QA_PACKAGES);
  set(queryKeys.bookingServices(), QA_SERVICES);
  const centres = opts.centres ?? QA_CENTRES;
  set(queryKeys.bookingCentres(), centres);
  centres.forEach(c => set(queryKeys.branchSchedule(c.branchId), QA_SCHEDULE));
  set(queryKeys.myBookings(uid), { pages: [{ items: QA_BOOKINGS, hasMore: false }], pageParams: [0] } satisfies InfiniteData<{ items: BookingListItem[]; hasMore: boolean }>);
  set(queryKeys.bookingDetail(uid, QA_DETAIL.id), QA_DETAIL);
  set(queryKeys.bookingAccess(uid), { bookService: null, myBookings: null });
  useBookingWizardStore.setState({ ...initialWizardValues, ...opts.wizard });
}

/** The first slot day / slot (tomorrow onwards, so it never depends on the time of day). */
export const qaSlot = () => {
  const date = addDays(today(), 1);
  return { slotDate: date, slotStart: '10:30', slotEnd: '11:30' };
};
