import { Linking, Platform } from 'react-native';
import type { BookingCentre } from '@/services/bookingTypes';
import { logger } from '@/utils/logger';
import { centreAddress } from './useDealers';

/** Directions in the platform's maps app: coordinates when known, otherwise the address. */
export function directionsUrl(c: BookingCentre, name: string): string | null {
  const hasCoords = c.latitude !== null && c.longitude !== null;
  const address = centreAddress(c);
  if (!hasCoords && !address) {
    return null;
  }
  const dest = hasCoords ? `${c.latitude},${c.longitude}` : encodeURIComponent(address);
  return Platform.OS === 'ios'
    ? `http://maps.apple.com/?daddr=${dest}`
    : hasCoords
      ? `geo:0,0?q=${dest}(${encodeURIComponent(name)})`
      : `geo:0,0?q=${dest}`;
}

export async function openDirections(c: BookingCentre, name: string) {
  const url = directionsUrl(c, name);
  if (!url) {
    return;
  }
  try {
    await Linking.openURL(url);
  } catch (e) {
    logger.warn('open directions failed', e);
  }
}
