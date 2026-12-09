import { sortCentres } from '@/utils/booking/centres';
import type { LatLng } from '@/utils/booking/haversine';
import type { DealerView } from './useDealers';

export type DealerSort = 'best' | 'nearest' | 'topRated' | 'offers';
export const DEALER_SORTS: readonly DealerSort[] = ['best', 'nearest', 'topRated', 'offers'];

export type DealerFilter = 'multiBrand' | 'authorised' | 'certified' | 'offers';
const FILTERS: readonly DealerFilter[] = ['multiBrand', 'authorised', 'certified', 'offers'];

const has = (d: DealerView, f: DealerFilter) =>
  f === 'multiBrand' ? d.multiBrand : f === 'authorised' ? d.authorised : f === 'certified' ? d.certified : !!d.offer;

/** Filters that some dealer actually has (an option no dealer can match isn't offered). */
export const availableFilters = (list: readonly DealerView[]) => FILTERS.filter(f => list.some(d => has(d, f)));

/** Sorts some dealer data supports: Top rated needs a rating, Offers an offer. */
export const availableSorts = (list: readonly DealerView[]) =>
  DEALER_SORTS.filter(s => (s === 'topRated' ? list.some(d => d.rating) : s === 'offers' ? list.some(d => d.offer) : true));

/** Name, branch, address, city or pincode (as Book a Service step 3). */
export function searchDealers(list: readonly DealerView[], query: string): DealerView[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return [...list];
  }
  return list.filter(d => [d.name, d.centre.address, d.centre.city, d.centre.pinCode].some(f => (f ?? '').toLowerCase().includes(q)));
}

/**
 * Best match / Nearest: the existing centre order (head office first, then name; nearest by distance,
 * without a location = best). Top rated: average, then count, unrated last. Offers: with an offer first.
 * Ties keep the best-match order.
 */
export function sortDealers(list: readonly DealerView[], sort: DealerSort, location: LatLng | null): DealerView[] {
  const byId = new Map(list.map(d => [d.branchId, d]));
  const base = sortCentres(
    list.map(d => d.centre),
    sort === 'nearest' ? 'nearest' : 'best',
    location,
    null,
  ).map(v => byId.get(v.centre.branchId)!);
  if (sort === 'topRated') {
    return base
      .map((d, i) => ({ d, i }))
      .sort((a, b) => (b.d.rating?.average ?? -1) - (a.d.rating?.average ?? -1) || (b.d.rating?.count ?? 0) - (a.d.rating?.count ?? 0) || a.i - b.i)
      .map(x => x.d);
  }
  if (sort === 'offers') {
    return base
      .map((d, i) => ({ d, i }))
      .sort((a, b) => Number(!!b.d.offer) - Number(!!a.d.offer) || a.i - b.i)
      .map(x => x.d);
  }
  return base;
}

export function applyDealerQuery(
  list: readonly DealerView[],
  { query, sort, filters, location }: { query: string; sort: DealerSort; filters: readonly DealerFilter[]; location: LatLng | null },
): DealerView[] {
  const filtered = searchDealers(list, query).filter(d => filters.every(f => has(d, f)));
  return sortDealers(filtered, sort, location);
}
