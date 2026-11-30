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
/** Step 2 offers two request types (Packages was removed from the app; the web still has it). */
export type RequestType = 'concern' | 'custom';

export type PickupState = { text: string; phone: string; lat: number | null; lng: number | null; placeId: string | null };
export type DropState = { sameAsPickup: boolean; confirmLater: boolean; text: string; phone: string };
export type Submission = { bookingId: string | null; bookingNo: string | null; packagesDone: boolean; logisticsDone: boolean };

export type WizardValues = {
  vehicleId: string | null;
  /** The vehicle was picked automatically (the only one), not by the user: it doesn't count as progress. */
  vehiclePreselected: boolean;
  /** As typed (digits). */
  odometer: string;
  requestType: RequestType;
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
  /** Step 1's automatic pick of the only vehicle (not a user choice). */
  preselectVehicle: (vehicleId: string) => void;
  setOdometer: (text: string) => void;
  setRequestType: (type: RequestType) => void;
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
  vehiclePreselected: false,
  odometer: '',
  requestType: 'concern',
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
  setVehicle: vehicleId =>
    set(vehicleId === get().vehicleId ? { vehiclePreselected: false } : { vehicleId, odometer: '', vehiclePreselected: false }),
  preselectVehicle: vehicleId => set(get().vehicleId ? {} : { vehicleId, odometer: '', vehiclePreselected: true }),
  setOdometer: odometer => set({ odometer: odometer.replace(/[^\d]/g, '') }),
  setRequestType: requestType => set({ requestType }),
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

/**
 * The user chose or typed something (leaving asks "Leave booking?"). Step 1's automatic pick of the only
 * vehicle doesn't count, so an untouched step 1 leaves without asking.
 */
export function isWizardDirty(v: WizardValues): boolean {
  const i = initialWizardValues;
  return (
    (v.vehicleId !== i.vehicleId && !v.vehiclePreselected) ||
    v.odometer !== i.odometer ||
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
