/** Central query-key factory. */
export const queryKeys = {
  bootstrap: (uid: string) => ['auth', 'bootstrap', uid] as const,
  /** Onboarding 1/3: saved profile. */
  profileStep: (uid: string) => ['onboarding', 'profile-step', uid] as const,
  /** Onboarding 2/3: saved driving licence. */
  drivingLicenceStep: (uid: string) => ['onboarding', 'driving-licence-step', uid] as const,
  /** Vehicle master data (make + model + variant), the same for everyone. */
  vehicleModels: () => ['master', 'vehicle-models'] as const,
  vehicleCatalog: () => ['master', 'vehicle-catalog'] as const,
  /** The signed-in user's active vehicles. */
  myVehicles: (uid: string) => ['vehicles', 'mine', uid] as const,
  /** Document rows per vehicle (My Documents, dashboard counts). */
  vehicleDocuments: (uid: string) => ['vehicles', 'documents', uid] as const,
  /** Document expiries per vehicle (profile completion); under vehicleDocuments so document saves refresh it. */
  vehicleDocumentExpiries: (uid: string, vehicleIds: readonly string[]) =>
    ['vehicles', 'documents', uid, 'expiries', vehicleIds.join(',')] as const,
  dashboardCounts: (uid: string) => ['dashboard', 'counts', uid] as const,
  /** Shares on the user's own vehicles (Share Access). */
  sharedPeople: (uid: string) => ['shares', 'people', uid] as const,
  /** Book a Service (real backend; docs/api/web-booking-findings.md). */
  bookableVehicles: (uid: string) => ['booking', 'vehicles', uid] as const,
  latestOdometer: (vehicleId: string) => ['booking', 'odometer', vehicleId] as const,
  /** Catalogues: cached for the wizard session (dropped when the flow is left). */
  bookingCatalog: () => ['booking', 'catalog'] as const,
  bookingServices: () => ['booking', 'catalog', 'services'] as const,
  bookingCentres: () => ['booking', 'catalog', 'centres'] as const,
  branchSchedule: (branchId: string) => ['booking', 'catalog', 'schedule', branchId] as const,
  /** My Bookings (list pages + detail). */
  myBookings: (uid: string) => ['bookings', uid] as const,
  /** One list per status filter ('all' = none); under myBookings so its invalidation refreshes every list. */
  /** `statuses`: the Status filter's values, sorted and comma-joined (null = all). */
  myBookingsList: (uid: string, statuses: string | null) => ['bookings', uid, 'list', statuses ?? 'all'] as const,
  bookingDetail: (uid: string, id: string) => ['bookings', uid, 'detail', id] as const,
  /** Vehicles with a booking in process (Choose Vehicle); under myBookings so a new booking refreshes it. */
  openBookingVehicles: (uid: string, vehicleIds: readonly string[]) => ['bookings', uid, 'open-vehicles', vehicleIds.join(',')] as const,
  bookingAccess: (uid: string) => ['booking', 'access', uid] as const,
} as const;

/**
 * Everything profile completion reads (dashboard badge/ring, My Profile "x% Completed"): profile, licence,
 * vehicles and their documents, plus the dashboard counts. Invalidated after every save and on focus.
 */
export const profileCompletionKeys = (uid: string) =>
  [
    queryKeys.profileStep(uid),
    queryKeys.drivingLicenceStep(uid),
    queryKeys.myVehicles(uid),
    queryKeys.vehicleDocuments(uid),
    queryKeys.dashboardCounts(uid),
  ] as const;
