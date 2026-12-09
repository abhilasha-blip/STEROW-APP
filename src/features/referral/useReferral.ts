import { loyaltyKeys } from '@/features/common/queryKeys';
import { useAdapterQuery } from '@/features/common/useAdapterQuery';
import { useAuthStore } from '@/store/auth.store';

export type ReferralStatus = 'joined' | 'invited';

export type Referral = {
  id: string;
  name: string;
  phone: string | null;
  status: ReferralStatus;
};

/** Refer a Friend view-model. `null` = unknown (its section hides); never a made-up value. */
export type ReferralData = {
  code: string | null;
  /** Points per verified referral (the headline, the footer note). */
  rewardPoints: number | null;
  /** Newest first. */
  referrals: Referral[];
};

export const EMPTY_REFERRAL: ReferralData = { code: null, rewardPoints: null, referrals: [] };

/**
 * The ONE place Refer a Friend reads its data. Not wired yet (docs/web-feature-findings.md): it returns
 * EMPTY_REFERRAL, so the code box, points and list stay hidden. QA scenarios seed
 * `loyaltyKeys.referral(uid)`; tests spy on `referralSource.read`.
 */
export const referralSource = {
  read: async (_uid: string): Promise<ReferralData> => EMPTY_REFERRAL,
};

export function useReferral() {
  const uid = useAuthStore(s => s.user?.id ?? '');
  return useAdapterQuery<ReferralData>(loyaltyKeys.referral(uid), EMPTY_REFERRAL, () => referralSource.read(uid), !!uid);
}
