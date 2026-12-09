/**
 * DEV ONLY: fixtures for Refer a Friend, My Rewards, Service Dealers and Dealers Details. They follow the
 * Figma frames (design/new-screens) and stress cases (long names, a 40-character code, 99,999+ points).
 * Used by the `-qaScenario refer-*` / `rewards-*` / `dealers-*` launches (QaDashboard, under __DEV__)
 * and by component tests. Never imported by app code.
 */
import { queryClient } from '@/api/queryClient';
import { loyaltyKeys } from '@/features/common/queryKeys';
import { EMPTY_REFERRAL, type ReferralData } from '@/features/referral/useReferral';

const fresh = { staleTime: Infinity, gcTime: Infinity };
const set = <T,>(key: readonly unknown[], data: T) => {
  queryClient.setQueryDefaults(key, fresh);
  queryClient.setQueryData(key, data);
};

/* ------------------------------------------- Refer a Friend ------------------------------------------- */

export const QA_REFERRAL: ReferralData = {
  code: 'STR6TTAWW',
  rewardPoints: 100,
  referrals: [
    { id: 'r1', name: 'Sumanth', phone: '917075440018', status: 'joined' },
    { id: 'r2', name: 'Charan', phone: '9876543210', status: 'invited' },
  ],
};

export const QA_REFERRAL_LONG: ReferralData = {
  code: 'STR6TTAWW-ABCDEFGHIJ-KLMNOPQRST-UVWXYZ0123',
  rewardPoints: 99999,
  referrals: Array.from({ length: 30 }, (_, i) => ({
    id: `rl${i}`,
    name: i === 0 ? 'Venkata Sai Krishna Chaitanya Subrahmanyam Reddy' : `Friend ${i + 1}`,
    phone: `98765${String(43210 + i).padStart(5, '0')}`,
    status: i % 3 === 0 ? ('joined' as const) : ('invited' as const),
  })),
};

export function seedReferral(uid: string, data: ReferralData = QA_REFERRAL) {
  set(loyaltyKeys.referral(uid), data);
}

export const QA_REFERRAL_EMPTY = EMPTY_REFERRAL;
