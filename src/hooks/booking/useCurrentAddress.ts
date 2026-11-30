import { useCallback, useEffect, useRef, useState } from 'react';
import { getDeviceLocation } from '@/services/location';
import { placesService } from '@/services/placesService';
import { useBookingWizardStore, type PickupState } from '@/store/bookingWizardStore';
import { logger } from '@/utils/logger';

export type AddressLeg = 'pickup' | 'drop';

/**
 * Writes one leg of the wizard. Every way of filling an address goes through here: typing, a Places pick
 * and "Use my current location". So they share one state and one validation (slotStepErrors) and Submit
 * reacts the same way. Drop keeps only text and phone (the web sends no coordinates for either leg).
 */
export function patchLeg(leg: AddressLeg, patch: Partial<PickupState>) {
  const s = useBookingWizardStore.getState();
  if (leg === 'pickup') {
    s.setPickup(patch);
    return;
  }
  const drop: { text?: string; phone?: string } = {};
  if (patch.text !== undefined) {
    drop.text = patch.text;
  }
  if (patch.phone !== undefined) {
    drop.phone = patch.phone;
  }
  s.setDrop(drop);
}

/**
 * idle → locating (permission + one fix) → resolving (reverse geocode) → filled. Failures:
 * `denied` (permission refused; manual entry + Settings), `unavailable` (Location Services off / no fix),
 * `timeout` (no fix in time), `noAddress` (a position but no address text: no Places key, Google error or
 * no result). Every failure leaves the textarea editable for manual entry.
 */
export type CurrentAddressStatus = 'idle' | 'locating' | 'resolving' | 'filled' | 'denied' | 'unavailable' | 'timeout' | 'noAddress';

/**
 * "Use my current location" for one address leg. The root cause of the old bug: only the coordinates were
 * stored and the address text stayed empty whenever reverse geocoding returned nothing (no
 * GOOGLE_PLACES_API_KEY in the build) or failed (swallowed silently), so `pickupText` stayed invalid and
 * Submit stayed disabled with no message. Now the address text goes through patchLeg exactly like typing,
 * and a missing address is a visible `noAddress` state that sends the user to the textarea.
 */
export function useCurrentAddress(leg: AddressLeg) {
  const [status, setStatus] = useState<CurrentAddressStatus>('idle');
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const set = (s: CurrentAddressStatus) => mounted.current && setStatus(s);

  const locate = useCallback(async (): Promise<CurrentAddressStatus> => {
    if (busy.current) {
      return 'locating';
    }
    busy.current = true;
    try {
      set('locating');
      const r = await getDeviceLocation();
      if (r.status !== 'granted') {
        set(r.status);
        return r.status;
      }
      set('resolving');
      let line: string | null = null;
      try {
        line = await placesService.reverseGeocode(r.coords.latitude, r.coords.longitude);
      } catch (e) {
        // Never log the coordinates or the request URL (it carries the key).
        logger.info('reverse geocode failed', (e as { kind?: string })?.kind ?? 'error');
      }
      const text = line?.trim() ?? '';
      if (!text) {
        set('noAddress');
        return 'noAddress';
      }
      patchLeg(leg, { text, lat: r.coords.latitude, lng: r.coords.longitude, placeId: null });
      set('filled');
      return 'filled';
    } finally {
      busy.current = false;
    }
  }, [leg]);

  return { status, busy: status === 'locating' || status === 'resolving', locate };
}
