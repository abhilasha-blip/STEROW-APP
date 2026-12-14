import type { BookingCentre } from '@/services/bookingTypes';
import { distanceKm, type LatLng } from './haversine';

export type CentreSort = 'best' | 'nearest' | 'name';

export const centreTitle = (c: BookingCentre) => (c.branchName ? `${c.vendorName} - ${c.branchName}` : c.vendorName);

/**
 * The name a centre card shows (Choose Service Centre, Service Dealers): the service centre's own name
 * only ("NextGear Auto Service"), no branch suffix and no car brands. The ONE place to change it (e.g. to
 * the branch name).
 */
export const centreName = (c: BookingCentre) => c.vendorName || c.branchName || '';

/** Client-side search, as the web: name, branch, address, city or pincode (case-insensitive). */
export function searchCentres(all: readonly BookingCentre[], query: string): BookingCentre[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return [...all];
  }
  return all.filter(c =>
    [c.vendorName, c.branchName, c.address, c.city, c.pinCode].some(f => (f ?? '').toLowerCase().includes(q)),
  );
}

export type CentreView = { centre: BookingCentre; distanceKm: number | null };

const byName = (a: CentreView, b: CentreView) => centreName(a.centre).localeCompare(centreName(b.centre));

/**
 * Best Match: head office first, then name. Nearest: by distance (no coordinates → last), then name;
 * without a location it falls back to Best Match. Name: A–Z. Never filtered or ordered by car brand.
 */
export function sortCentres(list: readonly BookingCentre[], sort: CentreSort, location: LatLng | null): CentreView[] {
  const views = list.map(c => ({ centre: c, distanceKm: distanceKm(location, c) }));
  const effective: CentreSort = sort === 'nearest' && !location ? 'best' : sort;
  const cmp = (a: CentreView, b: CentreView): number => {
    if (effective === 'best') {
      return Number(b.centre.mainBranch) - Number(a.centre.mainBranch) || byName(a, b);
    }
    if (effective === 'nearest') {
      const da = a.distanceKm ?? Infinity;
      const db = b.distanceKm ?? Infinity;
      return da - db || byName(a, b);
    }
    return byName(a, b);
  };
  return views.sort(cmp);
}
