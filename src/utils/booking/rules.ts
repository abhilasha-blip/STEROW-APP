import { CONCERN_MAX_LENGTH, modeHasDrop, modeHasPickup, PICKUP_TEXT_MIN_LENGTH } from '@/constants/bookingEnums';
import type { WizardValues } from '@/store/bookingWizardStore';
import { validateOdometer } from './odometer';

/** Indian mobile: 10 digits. */
export const isValidPhone = (phone: string) => /^\d{10}$/.test(phone);

/** Contact number keystroke clean-up: digits only, at most 10. */
export const contactDigits = (text: string) => text.replace(/\D/g, '').slice(0, 10);

/**
 * The contact number lives in its field while it is typed; the wizard store gets it only when this says so
 * (and on blur). Any valid number is written (so the store is exact whenever it is valid), and so is the
 * first invalid one after a valid one (so a number that was valid and was then edited no longer counts).
 * Typing 10 digits therefore writes once, at the 10th.
 */
export const shouldCommitPhone = (committed: string, next: string) =>
  next !== committed && (isValidPhone(next) || isValidPhone(committed));

/** Step 1 Next: a vehicle and a valid reading (≥ the previous one). */
export const canContinueVehicle = (v: Pick<WizardValues, 'vehicleId' | 'odometer'>, previous: number | null, previousLoaded: boolean) =>
  !!v.vehicleId && previousLoaded && validateOdometer(v.odometer, previous) === null;

/** Step 2 Next, per request type: a non-empty concern (≤ 500); ≥ 1 custom service. */
export function canContinueService(v: Pick<WizardValues, 'requestType' | 'serviceIds' | 'concernText'>): boolean {
  switch (v.requestType) {
    case 'custom':
      return v.serviceIds.length > 0;
    case 'concern': {
      const t = v.concernText.trim();
      return t.length > 0 && t.length <= CONCERN_MAX_LENGTH;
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
