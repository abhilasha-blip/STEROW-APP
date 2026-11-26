import { create } from 'zustand';
import {
  CONCERN_MAX_LENGTH,
  type InputMethod,
  type LogisticsMode,
  type PaymentPreference,
} from '@/constants/bookingEnums';

/**
 * Book a Service wizard: everything the four steps collect (nothing persisted). Reset on success and when
 * the flow is left. `submission` makes the 3-call submit resumable: once the booking row exists its id is
 * kept, so a retry only repeats the call that failed and never creates a second booking.
 */
export type RequestType = 'packages' | 'concern' | 'custom';

export type PickupState = { text: string; phone: string; lat: number | null; lng: number | null; placeId: string | null };
export type DropState = { sameAsPickup: boolean; confirmLater: boolean; text: string; phone: string };
export type Submission = { bookingId: string | null; bookingNo: string | null; packagesDone: boolean; logisticsDone: boolean };

export type WizardValues = {
  vehicleId: string | null;
  /** As typed (digits). */
  odometer: string;
  requestType: RequestType;
  packageIds: string[];
  serviceIds: string[];
  concernText: string;
  inputMethod: InputMethod;
  talkToTechnician: boolean;
  /** booking_centers.branch_id */
  centerId: string | null;
  slotDate: string | null;
  slotStart: string | null;
  slotEnd: string | null;
  logisticsMode: LogisticsMode;
  pickup: PickupState;
  drop: DropState;
  paymentPreference: PaymentPreference;
  submission: Submission;
};

type Actions = {
  setVehicle: (vehicleId: string) => void;
  setOdometer: (text: string) => void;
  setRequestType: (type: RequestType) => void;
  togglePackage: (id: string) => void;
  toggleService: (id: string) => void;
  setConcern: (text: string, method?: InputMethod) => void;
  toggleTalkToTechnician: () => void;
  setCentre: (branchId: string) => void;
  /** A new centre's schedule differs: the chosen slot is cleared. */
  setSlot: (slot: { date: string; start: string; end: string } | null) => void;
  setLogisticsMode: (mode: LogisticsMode) => void;
  setPickup: (patch: Partial<PickupState>) => void;
  setDrop: (patch: Partial<DropState>) => void;
  setPaymentPreference: (p: PaymentPreference) => void;
  setSubmission: (patch: Partial<Submission>) => void;
  reset: () => void;
};

export type WizardState = WizardValues & Actions;

export const initialWizardValues: WizardValues = {
  vehicleId: null,
  odometer: '',
  requestType: 'packages',
  packageIds: [],
  serviceIds: [],
  concernText: '',
  inputMethod: 'text',
  talkToTechnician: false,
  centerId: null,
  slotDate: null,
  slotStart: null,
  slotEnd: null,
  logisticsMode: 'both',
  pickup: { text: '', phone: '', lat: null, lng: null, placeId: null },
  drop: { sameAsPickup: false, confirmLater: false, text: '', phone: '' },
  paymentPreference: 'cod',
  submission: { bookingId: null, bookingNo: null, packagesDone: false, logisticsDone: false },
};

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]);

export const useBookingWizardStore = create<WizardState>()((set, get) => ({
  ...initialWizardValues,
  setVehicle: vehicleId => set(vehicleId === get().vehicleId ? {} : { vehicleId, odometer: '' }),
  setOdometer: odometer => set({ odometer: odometer.replace(/[^\d]/g, '') }),
  setRequestType: requestType => set({ requestType }),
  togglePackage: id => set({ packageIds: toggle(get().packageIds, id) }),
  toggleService: id => set({ serviceIds: toggle(get().serviceIds, id) }),
  setConcern: (text, method) =>
    set({ concernText: text.slice(0, CONCERN_MAX_LENGTH), ...(method ? { inputMethod: method } : {}) }),
  toggleTalkToTechnician: () => set({ talkToTechnician: !get().talkToTechnician }),
  setCentre: centerId =>
    set(centerId === get().centerId ? {} : { centerId, slotDate: null, slotStart: null, slotEnd: null }),
  setSlot: slot => set({ slotDate: slot?.date ?? null, slotStart: slot?.start ?? null, slotEnd: slot?.end ?? null }),
  setLogisticsMode: logisticsMode => set({ logisticsMode }),
  setPickup: patch => set({ pickup: { ...get().pickup, ...patch } }),
  setDrop: patch => {
    const drop = { ...get().drop, ...patch };
    // "Same as pickup" and "Confirm after service" exclude each other.
    if (patch.sameAsPickup) {
      drop.confirmLater = false;
    }
    if (patch.confirmLater) {
      drop.sameAsPickup = false;
    }
    set({ drop });
  },
  setPaymentPreference: paymentPreference => set({ paymentPreference }),
  setSubmission: patch => set({ submission: { ...get().submission, ...patch } }),
  reset: () => set(initialWizardValues),
}));

/** Something was chosen (leaving asks "Discard this booking?"). */
export function isWizardDirty(v: WizardValues): boolean {
  const i = initialWizardValues;
  return (
    v.vehicleId !== i.vehicleId ||
    v.odometer !== i.odometer ||
    v.packageIds.length > 0 ||
    v.serviceIds.length > 0 ||
    v.concernText.trim() !== '' ||
    v.talkToTechnician ||
    v.centerId !== null ||
    v.slotDate !== null ||
    v.pickup.text !== '' ||
    v.drop.text !== ''
  );
}

export const __resetBookingWizardForTests = () => useBookingWizardStore.getState().reset();
