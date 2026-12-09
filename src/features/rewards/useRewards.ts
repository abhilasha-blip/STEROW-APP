import { loyaltyKeys } from '@/features/common/queryKeys';
import { useAdapterQuery } from '@/features/common/useAdapterQuery';
import { useAuthStore } from '@/store/auth.store';

export type RewardEntry = {
  id: string;
  /** "YYYY-MM-DD" or an ISO timestamp (shown as "24 Nov 2026"). */
  date: string;
  title: string;
  /** Signed points: + earned, − redeemed. */
  amount: number;
};

/** My Rewards view-model. `null` = unknown (that card hides); never a made-up value. */
export type RewardsData = {
  totalPoints: number | null;
  earned: number | null;
  redeemed: number | null;
  /** Newest first. */
  history: RewardEntry[];
};

export const EMPTY_REWARDS: RewardsData = { totalPoints: null, earned: null, redeemed: null, history: [] };

/**
 * The ONE place My Rewards reads its data. No points ledger is known yet (docs/web-feature-findings.md):
 * it returns EMPTY_REWARDS. QA scenarios seed `loyaltyKeys.rewards(uid)`; tests spy on `rewardsSource.read`.
 */
export const rewardsSource = {
  read: async (_uid: string): Promise<RewardsData> => EMPTY_REWARDS,
};

export function useRewards() {
  const uid = useAuthStore(s => s.user?.id ?? '');
  return useAdapterQuery<RewardsData>(loyaltyKeys.rewards(uid), EMPTY_REWARDS, () => rewardsSource.read(uid), !!uid);
}
