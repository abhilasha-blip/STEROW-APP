import type { BookingCentre } from '@/services/bookingTypes';
import { distanceKm, type LatLng } from './haversine';

export type CentreSort = 'best' | 'nearest' | 'name';

export const centreTitle = (c: BookingCentre) => (c.branchName ? `${c.vendorName} - ${c.branchName}` : c.vendorName);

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

/**
 * Serves the vehicle's make: multi-brand, or the make is among its brands (no make known → yes).
 * Not-serving centres are kept but sorted last (the web doesn't filter; flagged in the gaps doc).
 */
export function servesMake(c: BookingCentre, make: string | null | undefined): boolean {
  if (!make || c.multibrand || c.brandNames.length === 0) {
    return true;
  }
  const m = make.trim().toLowerCase();
  return c.brandNames.some(b => b.trim().toLowerCase() === m);
}

export type CentreView = { centre: BookingCentre; distanceKm: number | null; servesMake: boolean };

const byName = (a: CentreView, b: CentreView) => centreTitle(a.centre).localeCompare(centreTitle(b.centre));

/**
 * Best Match: head office first, then name. Nearest: by distance (no coordinates → last), then name;
 * without a location it falls back to Best Match. Name: A–Z. Always: centres for other makes go last.
 */
export function sortCentres(
  list: readonly BookingCentre[],
  sort: CentreSort,
  location: LatLng | null,
  vehicleMake: string | null | undefined,
): CentreView[] {
  const views = list.map(c => ({ centre: c, distanceKm: distanceKm(location, c), servesMake: servesMake(c, vehicleMake) }));
  const effective: CentreSort = sort === 'nearest' && !location ? 'best' : sort;
  const cmp = (a: CentreView, b: CentreView): number => {
    if (a.servesMake !== b.servesMake) {
      return a.servesMake ? -1 : 1;
    }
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
