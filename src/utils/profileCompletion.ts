import { logger } from '@/utils/logger';
import { getDocumentStatus } from '@/utils/documentStatus';

/**
 * Profile completion (dashboard "Your Profile info pending" badge/ring, My Profile "x% Completed").
 *
 * Six equally weighted items, in the order "Complete Now" walks them (profile → licence → vehicle):
 *   fullName · email · photo · mobile (verified by OTP at sign-up, so always done) ·
 *   drivingLicence (number + file saved, not expired) ·
 *   vehicleDocument (at least one vehicle with a document that is not expired).
 * percent = round(done / total × 100).
 *
 * Expired = the expiry date is before `today` in local time (getDocumentStatus, the same rule as the
 * "Expired" pill): a document expiring today still counts. No expiry (FASTag, or none entered) counts;
 * an unparseable expiry counts too, with a warning. Computed at read time from the data and `today`
 * (device time: the app has no server clock, and the device clock can be changed). Never stored.
 * Only the percentage and the pending bar use this: onboarding routing and booking access don't.
 */
export const COMPLETION_ITEMS = ['fullName', 'email', 'photo', 'mobile', 'drivingLicence', 'vehicleDocument'] as const;
export type CompletionItem = (typeof COMPLETION_ITEMS)[number];

/** Where "Complete Now" sends the user for a missing item (onboarding screens). */
export type CompletionStep = 'Step1Profile' | 'Step2DrivingLicence' | 'Step3Documents';

export type CompletionUser = {
  fullName?: string | null;
  email?: string | null;
  /** Saved avatar (user_details.avatar_url); the signed URL may fail, the path is the truth. */
  avatarPath?: string | null;
} | null | undefined;

export type CompletionDl = {
  dlNumber?: string | null;
  documentPath?: string | null;
  /** "YYYY-MM-DD" (a timestamp is cut to its date); null = none entered. */
  validUpto?: string | null;
} | null | undefined;

/**
 * A vehicle and its saved documents (RC, insurance, PUC, FASTag): one entry per document, its expiry
 * date or null (no expiry column / none entered).
 */
export type CompletionVehicle = { id?: string; documentExpiries: readonly (string | null | undefined)[] };

export type ProfileCompletion = {
  /** 0–100, rounded. */
  percent: number;
  /** Missing items, in checklist order (empty at 100%). */
  missing: CompletionItem[];
  /** The screen for the first missing item ("Complete Now"), null at 100%. */
  nextStep: CompletionStep | null;
  /**
   * With nextStep Step3Documents: the vehicle whose documents have all expired (opened selected, where
   * they can be replaced). Absent when no vehicle has a document at all.
   */
  nextVehicleId?: string;
};

const STEP_FOR: Record<CompletionItem, CompletionStep | null> = {
  fullName: 'Step1Profile',
  email: 'Step1Profile',
  photo: 'Step1Profile',
  mobile: null,
  drivingLicence: 'Step2DrivingLicence',
  vehicleDocument: 'Step3Documents',
};

const filled = (s: string | null | undefined) => !!s && s.trim().length > 0;

const DATE = /^(\d{4})-(\d{2})-(\d{2})/;
/** A real calendar date ("2025-02-30" is not). */
const isCalendarDate = (s: string) => {
  const m = DATE.exec(s);
  if (!m) {
    return false;
  }
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
};

/** Unparseable expiries already warned about (completion is computed on every render). */
const warned = new Set<string>();
/** Tests only. */
export const __resetCompletionWarningsForTests = () => warned.clear();

/** Counts unless the expiry date is before today (local). Missing → counts; unparseable → counts + warning. */
function notExpired(expiry: string | null | undefined, today: Date, what: string): boolean {
  if (expiry === null || expiry === undefined || expiry === '') {
    return true;
  }
  if (!isCalendarDate(expiry)) {
    if (!warned.has(expiry)) {
      warned.add(expiry);
      logger.warn('profile completion: unparseable expiry date, counted as valid', { document: what, length: expiry.length });
    }
    return true;
  }
  return getDocumentStatus(expiry, today) !== 'expired';
}

export function getProfileCompletion(
  user: CompletionUser,
  dl: CompletionDl,
  vehicles: readonly CompletionVehicle[] | null | undefined,
  today: Date = new Date(),
): ProfileCompletion {
  const list = vehicles ?? [];
  const hasValidDoc = (v: CompletionVehicle) => v.documentExpiries.some(e => notExpired(e, today, 'vehicle document'));
  const done: Record<CompletionItem, boolean> = {
    fullName: filled(user?.fullName),
    email: filled(user?.email),
    photo: filled(user?.avatarPath),
    mobile: true,
    drivingLicence: filled(dl?.dlNumber) && filled(dl?.documentPath) && notExpired(dl?.validUpto, today, 'driving licence'),
    vehicleDocument: list.some(hasValidDoc),
  };
  const missing = COMPLETION_ITEMS.filter(item => !done[item]);
  const total = COMPLETION_ITEMS.length;
  const nextStep = missing.map(item => STEP_FOR[item]).find(step => step !== null) ?? null;
  // Every document expired: open the first such vehicle in 3/3, where expired documents can be replaced.
  const nextVehicleId =
    nextStep === 'Step3Documents' ? list.find(v => v.documentExpiries.length > 0 && !hasValidDoc(v))?.id : undefined;
  return {
    percent: Math.round(((total - missing.length) / total) * 100),
    missing,
    nextStep,
    ...(nextVehicleId ? { nextVehicleId } : {}),
  };
}
