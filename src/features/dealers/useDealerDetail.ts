import type { ImageSourcePropType } from 'react-native';
import { loyaltyKeys } from '@/features/common/queryKeys';
import { useAdapterQuery } from '@/features/common/useAdapterQuery';
import { useAuthStore } from '@/store/auth.store';

export type ServiceIconKey = 'periodic' | 'repair' | 'tyres' | 'battery' | 'ac' | 'diagnostics';
export type DealerService = { id: string; label: string; icon?: ServiceIconKey | null };
export type DealerOffer = { id: string; title: string; subtitle?: string | null };
/** A remote photo maps to `{ uri }`. */
export type GalleryPhoto = { id: string; image: ImageSourcePropType };
export type DealerReview = { id: string; name: string; at: string; rating: number; text: string };

/** Dealers Details sections booking_centers doesn't carry. Empty / null = the section hides. */
export type DealerDetailData = {
  services: DealerService[];
  offers: DealerOffer[];
  /** `total` may exceed the photos loaded (the "+N" tile). */
  gallery: { photos: GalleryPhoto[]; total: number };
  /** Percent of reviews with 5, 4, 3, 2, 1 stars (in that order), or null. */
  distribution: [number, number, number, number, number] | null;
  reviews: DealerReview[];
};

export const EMPTY_DEALER_DETAIL: DealerDetailData = { services: [], offers: [], gallery: { photos: [], total: 0 }, distribution: null, reviews: [] };

/**
 * The ONE place for a dealer's services, offers, gallery and reviews. Not wired yet
 * (docs/web-feature-findings.md): returns EMPTY_DEALER_DETAIL. The rating average / count is NOT here: it
 * comes from useDealerExtras, the same source as the list, so the hero and Reviews can't disagree.
 */
export const dealerDetailSource = {
  read: async (_branchId: string): Promise<DealerDetailData> => EMPTY_DEALER_DETAIL,
};

export function useDealerDetail(branchId: string) {
  return useAdapterQuery<DealerDetailData>(loyaltyKeys.dealerDetail(branchId), EMPTY_DEALER_DETAIL, () => dealerDetailSource.read(branchId), !!branchId);
}

/**
 * Favourites. No source is known: `read` returns null (= unsupported, the heart is hidden). When a source
 * exists, `read` returns the favourite branch ids and `toggle` saves one.
 */
export const dealerFavouritesSource = {
  read: async (_uid: string): Promise<string[] | null> => null,
  toggle: async (_uid: string, _branchId: string, _on: boolean): Promise<void> => {
    throw new Error('Favourites are not available yet.');
  },
};

export function useDealerFavourites() {
  const uid = useAuthStore(s => s.user?.id ?? '');
  const q = useAdapterQuery<string[] | null>(loyaltyKeys.dealerFavourites(uid), null, () => dealerFavouritesSource.read(uid), !!uid);
  return { ...q, uid };
}
