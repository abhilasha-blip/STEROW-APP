import { useQuery } from '@tanstack/react-query';
import type { ApiError } from '@/api/errors';
import {
  fetchDashboardCounts,
  fetchVehicleDocumentExpiries,
  type DashboardCounts,
  type ServerCounts,
} from '@/api/services/dashboard.service';
import type { MyVehicle } from '@/api/services/vehicle.service';
import { useLocalDay } from '@/hooks/useLocalDay';
import { useAuthStore } from '@/store/auth.store';
import { getProfileCompletion, type ProfileCompletion } from '@/utils/profileCompletion';
import { useMyVehicles } from './useDocumentsStep';
import { useDrivingLicenceStepData } from './useDrivingLicenceStep';
import { useProfileStepData } from './useProfileStep';
import { useSharedPeople } from './useShareAccess';
import { queryKeys } from './queryKeys';

export type DashboardData = {
  fullName: string;
  firstName: string;
  email: string;
  avatarUrl: string | null;
  vehicles: MyVehicle[];
  counts: DashboardCounts;
  completion: ProfileCompletion;
  /** The profile, licence or vehicles are still loading (the completion banner waits for them). */
  loading: boolean;
};

const EMPTY_COUNTS: ServerCounts = { documents: null, bookings: null, serviceHistory: null };

export function useDashboardCounts(uid: string | undefined) {
  return useQuery<ServerCounts, ApiError>({
    queryKey: queryKeys.dashboardCounts(uid ?? ''),
    queryFn: () => fetchDashboardCounts(uid as string),
    enabled: !!uid,
  });
}

/** Document expiries per vehicle (profile completion: "a vehicle with a document that hasn't expired"). */
export function useVehicleDocumentExpiries(uid: string | undefined, vehicleIds: readonly string[] | undefined) {
  const ids = vehicleIds ?? [];
  return useQuery<Record<string, (string | null)[]>, ApiError>({
    queryKey: queryKeys.vehicleDocumentExpiries(uid ?? '', ids),
    queryFn: () => fetchVehicleDocumentExpiries(ids),
    enabled: !!uid && ids.length > 0,
    staleTime: 0,
  });
}

/**
 * Everything the dashboard shows that comes from the backend: user_details (name, email, avatar), the
 * licence, the active vehicles and the tile counts. Profile completion: getProfileCompletion (name,
 * email, photo, mobile, licence number + file, a vehicle with a document; expired documents don't count),
 * computed on every render from the cached data and today's date, and re-rendered when the day changes.
 */
export function useDashboard(): DashboardData {
  const storeUser = useAuthStore(s => s.user);
  const uid = storeUser?.id;
  const profile = useProfileStepData(uid);
  const dl = useDrivingLicenceStepData(uid);
  const vehicles = useMyVehicles(uid);
  const vehicleDocs = useVehicleDocumentExpiries(uid, vehicles.data?.map(v => v.id));
  useLocalDay(); // re-render at local midnight / on foreground so expiries are re-checked
  const counts = useDashboardCounts(uid);
  // The Share Access tile counts people, from the same query as the Share Access cards.
  const shared = useSharedPeople(uid);

  const fullName = profile.data?.fullName || storeUser?.fullName || '';
  const email = profile.data?.email ?? '';
  return {
    fullName,
    firstName: fullName.split(/\s+/)[0] ?? '',
    email,
    avatarUrl: profile.data?.avatarUrl ?? null,
    vehicles: vehicles.data ?? [],
    counts: { ...(counts.data ?? EMPTY_COUNTS), shares: shared.data?.length ?? null },
    completion: getProfileCompletion(
      { fullName, email, avatarPath: profile.data?.avatarPath },
      dl.data,
      (vehicles.data ?? []).map(v => ({ id: v.id, documentExpiries: vehicleDocs.data?.[v.id] ?? [] })),
      new Date(),
    ),
    loading: profile.isLoading || dl.isLoading || vehicles.isLoading || vehicleDocs.isLoading,
  };
}
