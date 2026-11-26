import { CONCERN_MAX_LENGTH, modeHasDrop, modeHasPickup, PICKUP_TEXT_MIN_LENGTH } from '@/constants/bookingEnums';
import type { WizardValues } from '@/store/bookingWizardStore';
import { validateOdometer } from './odometer';

/** Indian mobile: 10 digits. */
export const isValidPhone = (phone: string) => /^\d{10}$/.test(phone);

/** Step 1 Next: a vehicle and a valid reading (≥ the previous one). */
export const canContinueVehicle = (v: Pick<WizardValues, 'vehicleId' | 'odometer'>, previous: number | null, previousLoaded: boolean) =>
  !!v.vehicleId && previousLoaded && validateOdometer(v.odometer, previous) === null;

/** Step 2 Next, per request type: ≥ 1 package; ≥ 1 service; a concern (≤ 500) or "Talk to Technician". */
export function canContinueService(v: Pick<WizardValues, 'requestType' | 'packageIds' | 'serviceIds' | 'concernText' | 'talkToTechnician'>): boolean {
  switch (v.requestType) {
    case 'packages':
      return v.packageIds.length > 0;
    case 'custom':
      return v.serviceIds.length > 0;
    case 'concern': {
      const t = v.concernText.trim();
      return v.talkToTechnician || (t.length > 0 && t.length <= CONCERN_MAX_LENGTH);
    }
  }
}

export type SlotStepErrors = Partial<Record<'slot' | 'pickupText' | 'pickupPhone' | 'dropText' | 'dropPhone', true>>;

/** Step 4: a slot; pickup text ≥ 5 + phone when the mode picks up; a drop address, "same as pickup" or "confirm later". */
export function slotStepErrors(v: WizardValues): SlotStepErrors {
  const e: SlotStepErrors = {};
  if (!v.slotDate || !v.slotStart || !v.slotEnd) {
    e.slot = true;
  }
  const pickup = modeHasPickup(v.logisticsMode);
  if (pickup) {
    if (v.pickup.text.trim().length < PICKUP_TEXT_MIN_LENGTH) {
      e.pickupText = true;
    }
    if (!isValidPhone(v.pickup.phone)) {
      e.pickupPhone = true;
    }
  }
  if (modeHasDrop(v.logisticsMode)) {
    const d = v.drop;
    if (d.confirmLater) {
      if (!pickup && !isValidPhone(d.phone)) {
        e.dropPhone = true;
      }
    } else if (!(pickup && d.sameAsPickup)) {
      if (d.text.trim().length < PICKUP_TEXT_MIN_LENGTH) {
        e.dropText = true;
      }
      if (!isValidPhone(d.phone)) {
        e.dropPhone = true;
      }
    }
  }
  return e;
}

export const canSubmitBooking = (v: WizardValues) => Object.keys(slotStepErrors(v)).length === 0;
