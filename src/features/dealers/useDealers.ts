import { useMemo } from 'react';
import type { ImageSourcePropType } from 'react-native';
import { useBookingCentres } from '@/hooks/booking/useBookingData';
import { loyaltyKeys } from '@/features/common/queryKeys';
import { useAdapterQuery } from '@/features/common/useAdapterQuery';
import type { BookingCentre } from '@/services/bookingTypes';
import { centreTitle } from '@/utils/booking/centres';
import { distanceKm, type LatLng } from '@/utils/booking/haversine';
import { DEALER_BANNERS, type DealerBanner } from './dealerBanners';

export type DealerRating = { average: number; count: number };

/**
 * What booking_centers doesn't have, per branch. Every field is optional: unknown → its chip / section
 * hides. One source for the rating, so the list, the hero and Reviews always show the same count.
 */
export type DealerExtras = {
  logoUrl?: string | null;
  authorised?: boolean;
  certified?: boolean;
  rating?: DealerRating | null;
  /** Short offer for the list chip ("10% off on General Service"). */
  offer?: string | null;
  sinceYear?: number | null;
};
export type DealerExtrasMap = Readonly<Record<string, DealerExtras>>;

/** One dealer card (service centre + extras + distance). */
export type DealerView = {
  branchId: string;
  centre: BookingCentre;
  name: string;
  address: string;
  logo: ImageSourcePropType | null;
  authorised: boolean;
  certified: boolean;
  multiBrand: boolean;
  rating: DealerRating | null;
  offer: string | null;
  sinceYear: number | null;
  distanceKm: number | null;
};

export const centreAddress = (c: BookingCentre) => [c.address, c.city, c.pinCode].filter(Boolean).join(', ');

export function toDealerView(c: BookingCentre, extras: DealerExtras | undefined, from: LatLng | null): DealerView {
  const e = extras ?? {};
  return {
    branchId: c.branchId,
    centre: c,
    name: centreTitle(c),
    address: centreAddress(c),
    logo: e.logoUrl ? { uri: e.logoUrl } : null,
    authorised: e.authorised === true,
    certified: e.certified === true,
    multiBrand: c.multibrand,
    rating: e.rating && e.rating.count > 0 ? e.rating : null,
    offer: e.offer?.trim() || null,
    sinceYear: e.sinceYear ?? null,
    distanceKm: distanceKm(from, c),
  };
}

/**
 * The ONE place for dealer data booking_centers doesn't carry (ratings, logos, badges, offers). Not wired
 * yet (docs/web-feature-findings.md): returns {}. QA seeds `loyaltyKeys.dealerExtras()`; tests spy here.
 */
export const dealerExtrasSource = {
  read: async (): Promise<DealerExtrasMap> => ({}),
};

export function useDealerExtras() {
  return useAdapterQuery<DealerExtrasMap>(loyaltyKeys.dealerExtras(), {}, () => dealerExtrasSource.read());
}

/** Banners for the list (config; an empty array hides the carousel). */
export const dealerBannersSource = {
  read: async (): Promise<readonly DealerBanner[]> => DEALER_BANNERS,
};

export function useDealerBanners() {
  return useAdapterQuery<readonly DealerBanner[]>(loyaltyKeys.dealerBanners(), DEALER_BANNERS, () => dealerBannersSource.read());
}

/** Every service centre (the existing booking_centers hook) merged with its extras and the distance from `from`. */
export function useDealers(from: LatLng | null) {
  const centres = useBookingCentres();
  const extras = useDealerExtras();
  const data = useMemo(
    () => (centres.data ?? []).map(c => toDealerView(c, extras.data[c.branchId], from)),
    [centres.data, extras.data, from],
  );
  return {
    data,
    isLoading: centres.isLoading,
    error: centres.data === undefined ? centres.error : null,
    refetch: () => {
      centres.refetch();
      extras.refetch();
    },
  };
}
