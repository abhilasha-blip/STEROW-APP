import { formatDay } from '@/features/common/format';
import type { RewardEntry } from './useRewards';

export type RewardKind = 'earned' | 'redeemed';
export const REWARD_KINDS: readonly RewardKind[] = ['earned', 'redeemed'];

export const kindOf = (e: RewardEntry): RewardKind => (e.amount < 0 ? 'redeemed' : 'earned');

/** Title or date ("24 Nov 2026") contains the query; `kind` null = all. */
export function filterRewards(list: readonly RewardEntry[], query: string, kind: RewardKind | null): RewardEntry[] {
  const q = query.trim().toLowerCase();
  return list.filter(e => (!kind || kindOf(e) === kind) && (!q || e.title.toLowerCase().includes(q) || formatDay(e.date).toLowerCase().includes(q)));
}
