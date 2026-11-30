import { PermissionsAndroid, Platform, Settings } from 'react-native';
import type { LatLng } from '@/utils/booking/haversine';

export type LocationResult = { status: 'granted'; coords: LatLng } | { status: 'denied' } | { status: 'unavailable' } | { status: 'timeout' };

/** The fix itself (getCurrentPosition) and the whole attempt, prompt excluded (the user may take a while). */
export const POSITION_TIMEOUT_MS = 15_000;

type GeoModule = {
  requestAuthorization: (success?: () => void, error?: (e: { code: number; message: string }) => void) => void;
  getCurrentPosition: (
    success: (p: { coords: { latitude: number; longitude: number } }) => void,
    error: (e: { code: number; message: string }) => void,
    options?: { enableHighAccuracy?: boolean; timeout?: number; maximumAge?: number },
  ) => void;
};

/** The native module, if linked (an old build without it: "unavailable", never a crash). */
function geo(): GeoModule | null {
  try {
    const mod = require('@react-native-community/geolocation');
    return (mod?.default ?? mod) as GeoModule;
  } catch {
    return null;
  }
}

/** PERMISSION_DENIED / TIMEOUT from the W3C-style error. */
const DENIED = 1;
const TIMEOUT = 3;

/**
 * Asks for "when in use" location (iOS prompt / Android runtime permission) and reads one position.
 * Denied → "denied" (the UI says "Allow location access…"); no fix in time → "timeout"; anything else
 * failing (Location Services off, no module) → "unavailable".
 */
export async function getDeviceLocation(): Promise<LocationResult> {
  const qa = qaLocation();
  if (qa) {
    return qa;
  }
  const g = geo();
  if (!g) {
    return { status: 'unavailable' };
  }
  if (Platform.OS === 'android') {
    const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    if (r !== PermissionsAndroid.RESULTS.GRANTED) {
      return { status: 'denied' };
    }
  } else {
    const allowed = await new Promise<boolean>(resolve => g.requestAuthorization(() => resolve(true), e => resolve(e.code !== DENIED)));
    if (!allowed) {
      return { status: 'denied' };
    }
  }
  // The native timeout covers the fix; ours also covers a module that never calls back.
  return new Promise<LocationResult>(resolve => {
    const guard = setTimeout(() => resolve({ status: 'timeout' }), POSITION_TIMEOUT_MS + 1_000);
    g.getCurrentPosition(
      p => {
        clearTimeout(guard);
        resolve({ status: 'granted', coords: { latitude: p.coords.latitude, longitude: p.coords.longitude } });
      },
      e => {
        clearTimeout(guard);
        resolve(e.code === DENIED ? { status: 'denied' } : e.code === TIMEOUT ? { status: 'timeout' } : { status: 'unavailable' });
      },
      { enableHighAccuracy: false, timeout: POSITION_TIMEOUT_MS, maximumAge: 60_000 },
    );
  });
}

/** DEV ONLY (screenshots on a headless simulator, which can't answer the prompt): `-qaLocation granted|denied`. */
function qaLocation(): LocationResult | null {
  if (!__DEV__ || Platform.OS !== 'ios') {
    return null;
  }
  try {
    const v = Settings.get('qaLocation');
    if (v === 'granted') {
      return { status: 'granted', coords: { latitude: 17.4486, longitude: 78.3908 } };
    }
    return v === 'denied' ? { status: 'denied' } : null;
  } catch {
    return null;
  }
}

/** DEV ONLY: with `-qaLocation`, screens that offer "My Location" ask once on open (no taps on the QA machine). */
export function qaAutoLocate(): boolean {
  return qaLocation() !== null;
}
