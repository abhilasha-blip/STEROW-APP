/**
 * DEV ONLY: opens the signed-in screens with seeded data for repeatable simulator screenshots (no sign-in,
 * no backend calls). Launch with iOS launch arguments:
 *
 *   xcrun simctl launch booted com.sterow.app -qaScenario dashboard-complete
 *
 * Scenarios: dashboard-complete, dashboard-incomplete (variant 1: a vehicle, no licence),
 * dashboard-incomplete-2 (variant 2: no vehicle), dashboard-completion-17 / -67 / -83 (badge levels), dashboard-empty (a vehicle, every count 0),
 * profile-email-missing / -missing-screen / profile-email-saved-screen (email bug before / after), services-tab, drawer, the
 * drawer screens (my-profile, my-documents, share-access, share-access-empty, my-vehicles), add-vehicle,
 * My Documents → Upload documents with saved documents in each status (upload-documents-locked,
 * upload-documents-expired), the Book a Service steps (book-*, see BOOK_SERVICE_SCENARIOS) and Booking Details
 * (booking-details-01-overview … -12-invoice-unpaid-center: docs/qa/booking-details, fixture scenarios). App.tsx
 * only requires this file under __DEV__.
 */
import React, { useEffect, useRef } from 'react';
import { Platform, Settings } from 'react-native';
import { DrawerActions, NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { onlineManager } from '@tanstack/react-query';
import { queryClient } from '@/api/queryClient';
import type { DashboardCounts } from '@/api/services/dashboard.service';
import type { MyDocument } from '@/api/services/myDocuments.service';
import type { SharedPerson } from '@/api/services/shareAccess.service';
import type { MyVehicle } from '@/api/services/vehicle.service';
import { queryKeys } from '@/hooks/api/queryKeys';
import MainNavigator from '@/navigation/MainNavigator';
import type { HomeStackParamList } from '@/navigation/types';
import { useAuthStore } from '@/store/auth.store';
import type { WizardValues } from '@/store/bookingWizardStore';
import { __setBookingDetailScenario, __setInvoicePaymentMethod, __setQaAlignOpenSectionEnd, type BookingDetailScenario } from '@/config/bookingDetail';
import type { BookingDetailSectionKey, InvoicePaymentMethod } from '@/types/bookingDetail';
import { QA_BOOKABLE, QA_CENTRES_WITH_COORDS, QA_DETAIL, qaSlot, seedBooking } from './QaBooking';
import { QA_CATALOG } from './QaOnboarding';
import { QA_REFERRAL_EMPTY, QA_REFERRAL_LONG, QA_DEALERS_LONG, QA_DEALER_EXTRAS_LONG, QA_REWARDS_EMPTY, QA_REWARDS_LONG, seedDealerDetail, seedDealers, seedReferral, seedRewards } from './QaLoyalty';
import { createNavigationTheme, useTheme } from '@/theme';

const UID = 'qa-user';

const vehicle = (id: string, number: string, make: string, model: string): MyVehicle => ({
  id,
  vehicleNumber: number,
  makeId: `make-${id}`,
  modelId: `model-${id}`,
  variantId: `variant-${id}`,
  makeName: make,
  modelName: model,
  variantName: '',
  fuelType: 'Electric',
  transmissionType: 'Automatic',
  colour: null,
});
const VEHICLES = [vehicle('v1', 'TS09 EV 2345', 'MG', 'ZS EV'), vehicle('v2', 'TS09AB1234', 'Hyundai', 'Creta'), vehicle('v3', 'TS08CD5678', 'Tata', 'Nexon')];
type QaProfile = { fullName: string; email: string; avatarPath: string | null; avatarUrl: string | null };
/** Complete profile (name, email, photo). avatarUrl stays null so the preset avatar shows (no network). */
const PROFILE: QaProfile = { fullName: 'John Cooper', email: 'john.doe@example.com', avatarPath: 'qa/avatar.png', avatarUrl: null };
const NO_PHOTO: QaProfile = { ...PROFILE, avatarPath: null };
const DL = { dlNumber: 'DL0000000000000', documentPath: 'qa/dl.jpg', previewUrl: null, issuedOn: '2020-05-15', validUpto: '2040-05-15' };
const COUNTS: DashboardCounts = { documents: 5, shares: 2, bookings: 1, allBookings: 3 };
const ZERO_COUNTS: DashboardCounts = { documents: 0, shares: 0, bookings: 0, allBookings: 0 };
/** share-access.svg's two people (sample data for screenshots only). */
const SHARED_PEOPLE: SharedPerson[] = [
  { id: 'p1', name: 'Rajesh Kumar', phone: '9876543210', role: 'driver', verified: true, vehicleIds: ['v1', 'v2'] },
  { id: 'p2', name: 'Priya Sharma', phone: '9876543211', role: 'family', verified: true, vehicleIds: ['v1', 'v2'] },
];
/** my-documents.png's list (expiries chosen to show Active / Expiring soon / Expired). */
const DOCS: MyDocument[] = [
  { key: 'insurance', id: 'd1', issuer: 'ICICI Lombard', number: 'OG-27-1901-1800-00012345', expiry: '2027-01-15', documentPath: 'x/policy.pdf', bucket: 'vehicle-docs' },
  { key: 'pollution', id: 'd2', issuer: null, number: 'TS0090012345', expiry: '2026-12-10', documentPath: 'x/puc.jpg', bucket: 'vehicle-docs' },
  { key: 'rc', id: 'd3', issuer: null, number: 'TS09EV2345', expiry: '2038-03-20', documentPath: 'x/rc.jpg', bucket: 'vehicle-docs' },
  { key: 'drivingLicence', id: 'd4', issuer: null, number: 'DL0000000000000', expiry: '2040-05-15', documentPath: 'x/dl.pdf', bucket: 'driving-licenses' },
];

/** "YYYY-MM-DD" this many days from today (statuses stay right whenever the screenshot is taken). */
const fromToday = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const vdoc = (key: MyDocument['key'], number: string, expiry: string | null, issuer: string | null = null): MyDocument => ({
  key,
  id: `qa-${key}`,
  issuer,
  number,
  expiry,
  documentPath: `qa/${key}.jpg`,
  bucket: 'vehicle-docs',
});
/** Insurance Active and RC Expiring soon (both read-only); Pollution Expired (uploadable); no FASTag. */
const LOCKED_DOCS: MyDocument[] = [
  vdoc('insurance', 'OG-27-1901-1800-00012345', fromToday(200), 'ICICI Lombard'),
  vdoc('rc', 'TS09EV2345', fromToday(12)),
  vdoc('pollution', 'TS0090012345', fromToday(-5)),
];
/** Insurance and RC Expired (upload is back); FASTag saved with no expiry → Active (read-only). */
const EXPIRED_DOCS: MyDocument[] = [
  vdoc('insurance', 'OG-25-1901-1800-00054321', fromToday(-20), 'HDFC Ergo'),
  vdoc('rc', 'TS09EV2345', fromToday(-2)),
  vdoc('fastag', '34161FA82033D8D0C0E8A1B2', null),
];

type Scenario = {
  vehicles: MyVehicle[];
  /** Params for `screen` (e.g. a Book a Service step). */
  params?: object;
  /** Book a Service: wizard values (+ data overrides) seeded before the flow opens. */
  booking?: () => { wizard?: Partial<WizardValues>; vehicles?: typeof QA_BOOKABLE; centres?: typeof QA_CENTRES_WITH_COORDS; inProcess?: string[] };
  dl: typeof DL | null;
  counts: DashboardCounts;
  /** user_details (default: PROFILE, complete). */
  profile?: QaProfile;
  /** Vehicle ids that have a document (profile completion; default: all). */
  vehiclesWithDocs?: string[];
  screen?: keyof HomeStackParamList;
  /** My Documents rows (default: DOCS). */
  docs?: MyDocument[];
  drawer?: boolean;
  /** Opens this tab instead of a Home-stack screen (Rewards, Dealers). */
  tab?: 'ServicesTab' | 'RewardsTab' | 'DealersTab';
  tabParams?: object;
  /** Seeds the loyalty / dealer adapters (src/dev/QaLoyalty). */
  loyalty?: (uid: string) => void;
  /** Booking Details: the fixture scenario every booking opens with. */
  bookingDetail?: BookingDetailScenario;
  /** Booking Details: the unpaid invoice's preselected payment method (default Pay Online). */
  invoicePaymentMethod?: InvoicePaymentMethod;
  /** Booking Details: scroll to the open section's end instead of its start (screenshots of its lower half). */
  alignSectionEnd?: boolean;
};

/** Booking Details, one launch per reference (docs/design/booking-details 01–12), that section open. */
const details = (scenario: BookingDetailScenario, section: BookingDetailSectionKey, invoicePaymentMethod?: InvoicePaymentMethod): Scenario => ({
  vehicles: VEHICLES,
  dl: DL,
  counts: COUNTS,
  screen: 'BookingDetails',
  params: { bookingId: 'qa-booking', section },
  bookingDetail: scenario,
  invoicePaymentMethod,
});
const BOOKING_DETAILS_SCENARIOS: Record<string, Scenario> = {
  'booking-details-01-overview': details('inService', 'overview'),
  'booking-details-02-service-details': details('requested', 'services'),
  'booking-details-03-estimations': details('estimateSent', 'estimations'),
  'booking-details-04-pickup-drop': details('pickupEnRoute', 'pickupDrop'),
  'booking-details-05-inspections': details('inService', 'inspections'),
  'booking-details-06-track-service': details('inService', 'track'),
  'booking-details-07-service-gallery': details('inService', 'gallery'),
  'booking-details-08-invoice': details('completed', 'invoice'),
  'booking-details-09-logs': details('completed', 'logs'),
  'booking-details-10-estimations-v2': details('estimateSent', 'estimations'),
  'booking-details-10-estimations-v2-lower': { ...details('estimateSent', 'estimations'), alignSectionEnd: true },
  'booking-details-11-invoice-unpaid-online': { ...details('invoiceUnpaid', 'invoice'), alignSectionEnd: true },
  'booking-details-12-invoice-unpaid-center': { ...details('invoiceUnpaid', 'invoice', 'center'), alignSectionEnd: true },
};

/**
 * Book a Service: backend-shaped data (src/dev/QaBooking.ts) and wizard values. `-qaScroll end` (or a y
 * offset) scrolls a step; `-qaLocation granted|denied` answers "My Location" (dev only).
 */
const base = { vehicleId: 'v2', odometer: '1200' };
const service = { ...base, requestType: 'custom' as const, serviceIds: ['s-ac'] };
const atSlot = { ...service, centerId: 'b1', ...qaSlot() };
const pickupFilled = { text: 'Kondapur, Hyderabad, Telangana, India', phone: '9999999999', lat: null, lng: null, placeId: null };
type Step = 'BookVehicle' | 'BookServices' | 'BookCentre' | 'BookSlot';
const book = (
  step: Step,
  wizard?: Partial<WizardValues>,
  extra?: { vehicles?: typeof QA_BOOKABLE; centres?: typeof QA_CENTRES_WITH_COORDS; inProcess?: string[] },
): Scenario => ({
  vehicles: VEHICLES,
  dl: DL,
  counts: COUNTS,
  screen: 'BookService',
  params: { screen: step },
  booking: () => ({ wizard, ...extra }),
});
const BOOK_SERVICE_SCENARIOS: Record<string, Scenario> = {
  'book-step1': book('BookVehicle', base),
  'book-step1-error': book('BookVehicle', { vehicleId: 'v2', odometer: '900' }),
  'book-step1-empty': book('BookVehicle', {}, { vehicles: [] }),
  /** v1 has a booking in process: badge, not selectable. */
  'book-step1-in-process': book('BookVehicle', base, { inProcess: ['v1'] }),
  'book-step2-concern': book('BookServices', { ...base, requestType: 'concern', concernText: 'Brakes squeak when stopping and the AC is not cooling.' }),
  'book-step2-custom': book('BookServices', { ...base, requestType: 'custom', serviceIds: ['s-ac', 's-vac'] }),
  'book-step3': book('BookCentre', { ...service, centerId: 'b1' }),
  'book-step3-location': book('BookCentre', { ...service, centerId: 'b1' }, { centres: QA_CENTRES_WITH_COORDS }),
  'book-step4-both': book('BookSlot', { ...atSlot, logisticsMode: 'both', pickup: pickupFilled, drop: { sameAsPickup: false, confirmLater: true, text: '', phone: '9999999999' } }),
  'book-step4-self': book('BookSlot', { ...atSlot, logisticsMode: 'self' }),
  'book-step4-pickup': book('BookSlot', { ...atSlot, logisticsMode: 'pickup', pickup: pickupFilled }),
  'book-step4-drop': book('BookSlot', { ...atSlot, logisticsMode: 'drop', drop: { sameAsPickup: false, confirmLater: false, text: 'Plot 7, Hitec City Phase 2, Hyderabad', phone: '9999999999' } }),
  'book-step4-same': book('BookSlot', { ...atSlot, logisticsMode: 'both', pickup: pickupFilled, drop: { sameAsPickup: true, confirmLater: false, text: '', phone: '9999999999' } }),
  'book-success': {
    vehicles: VEHICLES,
    dl: DL,
    counts: COUNTS,
    screen: 'BookingSuccess',
    params: { bookingNo: 'BK-71390C91', centreName: 'Kun Hyundai Service Centre' },
    booking: () => ({}),
  },
  'my-bookings': { vehicles: VEHICLES, dl: DL, counts: COUNTS, screen: 'MyBookings', booking: () => ({}) },
  'booking-detail': { vehicles: VEHICLES, dl: DL, counts: COUNTS, screen: 'BookingDetail', params: { id: QA_DETAIL.id }, booking: () => ({}) },
};

export const QA_DASHBOARD_SCENARIOS: Record<string, Scenario> = {
  'dashboard-complete': { vehicles: VEHICLES, dl: DL, counts: COUNTS },
  /** Name, email, mobile: 3/6 = 50% (a vehicle without documents, no photo, no licence). */
  'dashboard-incomplete': { vehicles: VEHICLES.slice(0, 1), dl: null, counts: ZERO_COUNTS, profile: NO_PHOTO, vehiclesWithDocs: [] },
  'dashboard-incomplete-2': { vehicles: [], dl: null, counts: ZERO_COUNTS, profile: NO_PHOTO },
  /** Profile-completion levels for the badge screenshots. */
  'dashboard-completion-17': { vehicles: [], dl: null, counts: ZERO_COUNTS, profile: { fullName: '', email: '', avatarPath: null, avatarUrl: null } },
  'dashboard-completion-67': { vehicles: VEHICLES.slice(0, 1), dl: DL, counts: ZERO_COUNTS, profile: NO_PHOTO, vehiclesWithDocs: [] },
  'dashboard-completion-83': { vehicles: VEHICLES.slice(0, 1), dl: DL, counts: COUNTS, profile: NO_PHOTO },
  /** Bug B before / after: the email the backend didn't keep (5/6 = 83%) and the email saved (6/6 = 100%). */
  'profile-email-missing': { vehicles: VEHICLES, dl: DL, counts: COUNTS, profile: { ...PROFILE, email: '' } },
  'profile-email-missing-screen': { vehicles: VEHICLES, dl: DL, counts: COUNTS, profile: { ...PROFILE, email: '' }, screen: 'MyProfile' },
  'profile-email-saved-screen': { vehicles: VEHICLES, dl: DL, counts: COUNTS, screen: 'MyProfile' },
  /** The bottom Services tab: the same My Bookings list as the dashboard's Services tile. */
  'services-tab': { vehicles: VEHICLES, dl: DL, counts: COUNTS, tab: 'ServicesTab', booking: () => ({}) },
  /** Profile + licence + one vehicle, but no documents, shares or bookings: every tile 0. */
  'dashboard-empty': { vehicles: VEHICLES.slice(0, 1), dl: DL, counts: ZERO_COUNTS, docs: [] },
  drawer: { vehicles: VEHICLES, dl: DL, counts: COUNTS, drawer: true },
  'my-profile': { vehicles: VEHICLES, dl: DL, counts: COUNTS, screen: 'MyProfile' },
  'my-documents': { vehicles: VEHICLES, dl: DL, counts: COUNTS, screen: 'MyDocuments' },
  'share-access': { vehicles: VEHICLES, dl: DL, counts: COUNTS, screen: 'ShareAccess' },
  'share-access-empty': { vehicles: VEHICLES.slice(0, 1), dl: DL, counts: ZERO_COUNTS, screen: 'ShareAccess' },
  'add-vehicle': { vehicles: VEHICLES, dl: DL, counts: COUNTS, screen: 'AddVehicle' },
  'my-vehicles': { vehicles: VEHICLES, dl: DL, counts: COUNTS, screen: 'MyVehicles' },
  'upload-documents-locked': { vehicles: VEHICLES, dl: DL, counts: COUNTS, screen: 'UploadDocuments', params: { vehicleId: 'v1' }, docs: LOCKED_DOCS },
  'upload-documents-expired': { vehicles: VEHICLES, dl: DL, counts: COUNTS, screen: 'UploadDocuments', params: { vehicleId: 'v1' }, docs: EXPIRED_DOCS },
  ...BOOK_SERVICE_SCENARIOS,
  ...BOOKING_DETAILS_SCENARIOS,
  // Refer a Friend, My Rewards, Service Dealers, Dealers Details (src/dev/QaLoyalty).
  'refer-friend': { vehicles: VEHICLES, dl: DL, counts: COUNTS, screen: 'ReferFriend', loyalty: uid => seedReferral(uid) },
  'refer-friend-long': { vehicles: VEHICLES, dl: DL, counts: COUNTS, screen: 'ReferFriend', loyalty: uid => seedReferral(uid, QA_REFERRAL_LONG) },
  'refer-friend-empty': { vehicles: VEHICLES, dl: DL, counts: COUNTS, screen: 'ReferFriend', loyalty: uid => seedReferral(uid, QA_REFERRAL_EMPTY) },
  'my-rewards': { vehicles: VEHICLES, dl: DL, counts: COUNTS, tab: 'RewardsTab', loyalty: uid => seedRewards(uid) },
  'my-rewards-long': { vehicles: VEHICLES, dl: DL, counts: COUNTS, tab: 'RewardsTab', loyalty: uid => seedRewards(uid, QA_REWARDS_LONG) },
  'my-rewards-empty': { vehicles: VEHICLES, dl: DL, counts: COUNTS, tab: 'RewardsTab', loyalty: uid => seedRewards(uid, QA_REWARDS_EMPTY) },
  'service-dealers': { vehicles: VEHICLES, dl: DL, counts: COUNTS, tab: 'DealersTab', loyalty: () => seedDealers() },
  'service-dealers-long': { vehicles: VEHICLES, dl: DL, counts: COUNTS, tab: 'DealersTab', loyalty: () => seedDealers({ centres: QA_DEALERS_LONG, extras: QA_DEALER_EXTRAS_LONG }) },
  'service-dealers-plain': { vehicles: VEHICLES, dl: DL, counts: COUNTS, tab: 'DealersTab', loyalty: () => seedDealers({ extras: {}, banners: [] }) },
  'dealer-details': {
    vehicles: VEHICLES,
    dl: DL,
    counts: COUNTS,
    tab: 'DealersTab',
    tabParams: { screen: 'DealerDetails', params: { branchId: 'd1', from: { latitude: 17.4486, longitude: 78.3908 } } },
    loyalty: () => {
      seedDealers();
      seedDealerDetail('d1');
    },
  },
  'dealer-details-plain': {
    vehicles: VEHICLES,
    dl: DL,
    counts: COUNTS,
    tab: 'DealersTab',
    tabParams: { screen: 'DealerDetails', params: { branchId: 'd3' } },
    loyalty: () => seedDealers({ extras: {}, banners: [] }),
  },
};

export function getQaDashboardScenarioName(): string | null {
  if (!__DEV__ || Platform.OS !== 'ios') {
    return null;
  }
  const name = Settings.get('qaScenario');
  return typeof name === 'string' && name in QA_DASHBOARD_SCENARIOS ? name : null;
}

/** Extra cache entries a scenario needs (Part 4 screens add theirs here). */
export const qaSeeders: ((uid: string, s: Scenario) => void)[] = [];

function seed(s: Scenario) {
  // Seeded data only: queries with their own staleTime (0) would otherwise refetch for the fake user.
  onlineManager.setOnline(false);
  const fresh = { staleTime: Infinity, gcTime: Infinity };
  for (const key of [
    queryKeys.profileStep(UID),
    queryKeys.drivingLicenceStep(UID),
    queryKeys.myVehicles(UID),
    queryKeys.dashboardCounts(UID),
    queryKeys.sharedPeople(UID),
  ]) {
    queryClient.setQueryDefaults(key, fresh);
  }
  queryClient.setQueryData(queryKeys.profileStep(UID), s.profile ?? PROFILE);
  const ids = s.vehicles.map(v => v.id);
  const withDocs = s.vehiclesWithDocs ?? ids;
  const docExpiriesKey = queryKeys.vehicleDocumentExpiries(UID, ids);
  queryClient.setQueryDefaults(docExpiriesKey, fresh);
  queryClient.setQueryData(docExpiriesKey, Object.fromEntries(ids.map(id => [id, withDocs.includes(id) ? [null] : []])));
  queryClient.setQueryData(queryKeys.drivingLicenceStep(UID), s.dl);
  queryClient.setQueryData(queryKeys.myVehicles(UID), s.vehicles);
  queryClient.setQueryData(queryKeys.dashboardCounts(UID), s.counts);
  queryClient.setQueryData(queryKeys.sharedPeople(UID), s.counts.shares ? SHARED_PEOPLE : []);
  const docsKey = [...queryKeys.vehicleDocuments(UID), s.vehicles[0]?.id ?? null];
  queryClient.setQueryDefaults(docsKey, fresh);
  queryClient.setQueryData(docsKey, s.docs ?? DOCS);
  queryClient.setQueryDefaults(queryKeys.vehicleCatalog(), fresh);
  queryClient.setQueryData(queryKeys.vehicleCatalog(), QA_CATALOG);
  qaSeeders.forEach(f => f(UID, s));
  s.loyalty?.(UID);
  __setBookingDetailScenario(s.bookingDetail ?? null);
  __setInvoicePaymentMethod(s.invoicePaymentMethod ?? null);
  __setQaAlignOpenSectionEnd(!!s.alignSectionEnd);
  if (s.booking) {
    seedBooking(UID, s.booking());
  }
  useAuthStore.setState({
    user: { id: UID, fullName: (s.profile ?? PROFILE).fullName, phone: '9876543210', roles: ['user'], permissions: [] },
  });
}

const navRef = createNavigationContainerRef();

export default function QaDashboard({ name }: { name: string }) {
  const theme = useTheme();
  const scenario = QA_DASHBOARD_SCENARIOS[name];
  const seeded = useRef(false);
  if (!seeded.current) {
    seed(scenario);
    seeded.current = true;
  }
  useEffect(() => {
    const t = setTimeout(() => {
      if (scenario.drawer) {
        navRef.dispatch(DrawerActions.openDrawer());
      } else if (scenario.tab) {
        // @ts-expect-error nested navigate from the root ref (dev only)
        navRef.navigate('Tabs', { screen: scenario.tab, params: scenario.tabParams });
      } else if (scenario.screen) {
        // @ts-expect-error nested navigate from the root ref (dev only)
        navRef.navigate('Tabs', { screen: 'HomeTab', params: { screen: scenario.screen, params: scenario.params } });
      }
    }, 600);
    return () => clearTimeout(t);
  }, [scenario]);
  return (
    <NavigationContainer ref={navRef} theme={createNavigationTheme(theme)}>
      <MainNavigator />
    </NavigationContainer>
  );
}
