import { useCallback, useState } from 'react';
import { getDeviceLocation } from '@/services/location';
import type { LatLng } from '@/utils/booking/haversine';

export type DeviceLocationState = { status: 'idle' | 'locating' | 'granted' | 'denied' | 'unavailable' | 'timeout'; coords: LatLng | null };

/** "My Location" / "Use my current location": asks once per tap; denied keeps the previous behaviour. */
export function useDeviceLocation() {
  const [state, setState] = useState<DeviceLocationState>({ status: 'idle', coords: null });
  const locate = useCallback(async (): Promise<LatLng | null> => {
    setState(s => ({ ...s, status: 'locating' }));
    const r = await getDeviceLocation();
    if (r.status === 'granted') {
      setState({ status: 'granted', coords: r.coords });
      return r.coords;
    }
    setState({ status: r.status, coords: null });
    return null;
  }, []);
  return { ...state, locate };
}
