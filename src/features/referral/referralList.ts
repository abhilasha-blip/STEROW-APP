import { strings } from '@/constants/strings';
import type { Referral, ReferralStatus } from './useReferral';

export const REFERRAL_STATUSES: readonly ReferralStatus[] = ['joined', 'invited'];

/** Name, phone digits or the status label contain the query (case-insensitive); `status` null = all. */
export function filterReferrals(list: readonly Referral[], query: string, status: ReferralStatus | null): Referral[] {
  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, '');
  return list.filter(r => {
    if (status && r.status !== status) {
      return false;
    }
    if (!q) {
      return true;
    }
    const label = (strings.referFriend.status[r.status] ?? '').toLowerCase();
    return r.name.toLowerCase().includes(q) || label.includes(q) || (!!digits && (r.phone ?? '').replace(/\D/g, '').includes(digits));
  });
}
