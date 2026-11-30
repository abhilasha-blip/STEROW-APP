import { logger } from '@/utils/logger';
import { strings } from '@/constants/strings';
import { toUserError } from '../errorMessages';
import { ApiError, normalizeError } from '../errors';
import {
  drivingLicenseUrl,
  fetchDrivingLicense,
  normaliseDlNumber,
  saveDrivingLicense,
  uploadDrivingLicenseFile,
} from './drivingLicense.service';
import { signOrNull, type UploadProgress } from './profileStep.service';
import type { LocalFile } from './storage.service';

/** Onboarding 2/3 starts from the saved licence (file signed for display). */
export type DrivingLicenceStepData = {
  dlNumber: string;
  documentPath: string | null;
  previewUrl: string | null;
  issuedOn: string | null;
  validUpto: string | null;
} | null;

export async function loadDrivingLicenceStep(uid: string): Promise<DrivingLicenceStepData> {
  const dl = await fetchDrivingLicense(uid);
  if (!dl) {
    return null;
  }
  const previewUrl = dl.documentPath
    ? await signOrNull(() => drivingLicenseUrl(dl.documentPath!), 'driving licence')
    : null;
  return { dlNumber: dl.dlNumber, documentPath: dl.documentPath, previewUrl, issuedOn: dl.issuedOn, validUpto: dl.validUpto };
}

export type DrivingLicenceStepSave = {
  dlNumber: string;
  /** A newly picked licence file; otherwise the saved one (`existingDlPath`) is kept. */
  dlFile?: LocalFile;
  existingDlPath: string | null;
  issuedOn: string | null;
  validUpto: string | null;
};

export type DrivingLicenceStepProgress = { dl?: UploadProgress };

/** 2/3 Next: validate (nothing is uploaded if it can't be saved) → DL upload → DL upsert. */
export async function saveDrivingLicenceStep(
  uid: string,
  input: DrivingLicenceStepSave,
  progress: DrivingLicenceStepProgress = {},
  now: () => number = Date.now,
): Promise<void> {
  if (!normaliseDlNumber(input.dlNumber)) {
    throw new ApiError({ kind: 'validation', code: 'DL_NUMBER_REQUIRED', message: 'Enter the licence number' });
  }
  if (!input.dlFile && !input.existingDlPath) {
    throw new ApiError({ kind: 'validation', code: 'DL_FILE_REQUIRED', message: 'Upload a photo or PDF of your licence' });
  }
  let documentPath = input.existingDlPath;
  if (input.dlFile) {
    const done = progress.dl?.uri === input.dlFile.uri ? progress.dl.path : undefined;
    try {
      documentPath = done ?? (await uploadDrivingLicenseFile(uid, input.dlFile, now()));
    } catch (e) {
      throw failed('upload', e, 'DL_UPLOAD_FAILED', { mimeType: input.dlFile.mimeType });
    }
    progress.dl = { uri: input.dlFile.uri, path: documentPath };
  }
  try {
    await saveDrivingLicense(uid, {
      dlNumber: input.dlNumber,
      documentPath,
      issuedOn: input.issuedOn,
      validUpto: input.validUpto,
    });
  } catch (e) {
    throw failed('save', e, 'DL_SAVE_FAILED');
  }
}

/**
 * A failed licence upload / save: the real error is logged (dev-only logger, redacted: stage, HTTP
 * status, Postgres / PostgREST / Storage code and message; never tokens or the file), and an error with no
 * specific message of its own gets the stage's code, so the user sees "couldn't upload" / "couldn't save"
 * instead of the generic message (which stays the last fallback in toUserError).
 */
function failed(stage: 'upload' | 'save', e: unknown, fallbackCode: string, extra: Record<string, unknown> = {}): ApiError {
  const err = normalizeError(e);
  logger.warn(`driving licence ${stage} failed`, { stage, kind: err.kind, status: err.status, code: err.code, message: err.message, ...extra });
  return toUserError(err, 'dlSave').userMessage !== strings.errors.generic
    ? err
    : new ApiError({ kind: err.kind, status: err.status, code: fallbackCode, message: err.message, raw: err.raw });
}
