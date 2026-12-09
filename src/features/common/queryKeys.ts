/** Query keys of the loyalty / dealer adapters (one place, so QA seeds and tests use the same keys). */
export const loyaltyKeys = {
  referral: (uid: string) => ['loyalty', 'referral', uid] as const,
  rewards: (uid: string) => ['loyalty', 'rewards', uid] as const,
  dealerExtras: () => ['dealers', 'extras'] as const,
  dealerDetail: (branchId: string) => ['dealers', 'detail', branchId] as const,
  dealerBanners: () => ['dealers', 'banners'] as const,
  dealerFavourites: (uid: string) => ['dealers', 'favourites', uid] as const,
} as const;
