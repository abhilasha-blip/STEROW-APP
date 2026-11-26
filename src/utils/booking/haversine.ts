export type LatLng = { latitude: number; longitude: number };

const EARTH_RADIUS_KM = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Distance from `from` to a point that may have no coordinates (→ null, shown as "—"). */
export function distanceKm(from: LatLng | null, to: { latitude: number | null; longitude: number | null }): number | null {
  if (!from || to.latitude === null || to.longitude === null) {
    return null;
  }
  return haversineKm(from, { latitude: to.latitude, longitude: to.longitude });
}

/** "3.2 km" / "—". */
export const formatDistance = (km: number | null) => (km === null ? '—' : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`);
