/**
 * DEV ONLY: fixtures for Refer a Friend, My Rewards, Service Dealers and Dealers Details. They follow the
 * Figma frames (design/new-screens) and stress cases (long names, a 40-character code, 99,999+ points).
 * Used by the `-qaScenario refer-*` / `rewards-*` / `dealers-*` launches (QaDashboard, under __DEV__)
 * and by component tests. Never imported by app code.
 */
import { queryClient } from '@/api/queryClient';
import { loyaltyKeys } from '@/features/common/queryKeys';
import { EMPTY_REFERRAL, type ReferralData } from '@/features/referral/useReferral';
import { EMPTY_REWARDS, type RewardsData } from '@/features/rewards/useRewards';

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

/* --------------------------------------------- My Rewards --------------------------------------------- */

export const QA_REWARDS: RewardsData = {
  totalPoints: 1350,
  earned: 1530,
  redeemed: 180,
  history: [
    { id: 'h1', date: '2026-11-24', title: 'Periodic service completed', amount: 180 },
    { id: 'h2', date: '2026-11-20', title: 'Service centre review', amount: 50 },
    { id: 'h3', date: '2026-11-18', title: 'Referral reward', amount: 250 },
    { id: 'h4', date: '2026-11-14', title: 'Booking reward', amount: 120 },
    { id: 'h5', date: '2026-11-10', title: 'Reward redeemed', amount: -180 },
  ],
};

export const QA_REWARDS_LONG: RewardsData = {
  totalPoints: 1234567,
  earned: 1299999,
  redeemed: 65432,
  history: Array.from({ length: 30 }, (_, i) => ({
    id: `hl${i}`,
    date: `2026-11-${String(30 - (i % 28)).padStart(2, '0')}`,
    title: i === 0 ? 'Periodic service completed at MG Service Center Gachibowli, Hyderabad' : `Booking reward ${i + 1}`,
    amount: i % 4 === 3 ? -99999 : 123456,
  })),
};

export const QA_REWARDS_EMPTY = EMPTY_REWARDS;

export function seedRewards(uid: string, data: RewardsData = QA_REWARDS) {
  set(loyaltyKeys.rewards(uid), data);
}
