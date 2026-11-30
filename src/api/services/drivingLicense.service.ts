import { z } from 'zod';
import { ENDPOINTS, STORAGE_PATHS } from '../endpoints';
import { ApiError } from '../errors';
import { unwrap } from '../rest';
import { parseOrThrow } from '../schemas/auth.schemas';
import { getSupabase } from '../supabase';
import { getSignedUrl, uploadFile, type LocalFile } from './storage.service';

const { REST, STORAGE } = ENDPOINTS.SUPABASE;

/** What the `driving-licenses` bucket accepts (as the web's file input). */
export const DL_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;

const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** One row per user (unique user_id). vehicle_classes isn't collected by the app (never sent). */
const DrivingLicenseRow = z.object({
  id: z.string(),
  user_id: z.string(),
  dl_number: z.string(),
  document_path: z.string().nullable().optional(),
  issued_on: IsoDate.nullable().optional(),
  valid_upto: IsoDate.nullable().optional(),
});

export type DrivingLicense = {
  id: string;
  dlNumber: string;
  documentPath: string | null;
  /** "YYYY-MM-DD" or null. */
  issuedOn: string | null;
  validUpto: string | null;
};

const toModel = (row: z.infer<typeof DrivingLicenseRow>): DrivingLicense => ({
  id: row.id,
  dlNumber: row.dl_number,
  documentPath: row.document_path || null,
  issuedOn: row.issued_on ?? null,
  validUpto: row.valid_upto ?? null,
});

export const normaliseDlNumber = (value: string) => value.trim().toUpperCase();

export async function fetchDrivingLicense(uid: string): Promise<DrivingLicense | null> {
  const res = unwrap(
    await getSupabase().from(REST.USER_DRIVING_LICENSES).select('*').eq('user_id', uid).maybeSingle(),
  );
  return res.data ? toModel(parseOrThrow(DrivingLicenseRow, res.data, 'user_driving_licenses')) : null;
}

/** Uploads the DL photo / PDF to `driving-licenses/<uid>/<timestamp>-<sanitised name>`; returns the path. */
export function uploadDrivingLicenseFile(uid: string, file: LocalFile, now: number = Date.now()): Promise<string> {
  if (!(DL_MIME_TYPES as readonly string[]).includes(file.mimeType)) {
    return Promise.reject(
      new ApiError({ kind: 'validation', code: 'UNSUPPORTED_FILE', message: `Unsupported type ${file.mimeType}` }),
    );
  }
  return uploadFile(STORAGE.DRIVING_LICENSES, STORAGE_PATHS.drivingLicense(uid, now, file.name), file);
}

/**
 * Saves the user's licence (one per user): `{ user_id, dl_number (trimmed, upper-case), document_path,
 * issued_on, valid_upto }`. Number and document are required (as on the web); empty dates are sent as null.
 *
 * Update-or-insert, NOT `upsert(on_conflict=user_id)`: the backend no longer has a unique constraint on
 * `user_id` (most likely replaced by a partial unique index for soft-deleted rows), and PostgREST then
 * refuses every such upsert with 400 `42P10` "there is no unique or exclusion constraint matching the ON
 * CONFLICT specification" (reproduced 2026-11-30 against demo with the test login). So: read the user's
 * visible row; update it by id, else insert. An insert that loses a race (23505) is retried as an update.
 */
export async function saveDrivingLicense(
  uid: string,
  input: { dlNumber: string; documentPath: string | null; issuedOn?: string | null; validUpto?: string | null },
): Promise<DrivingLicense> {
  if (!uid) {
    throw new ApiError({ kind: 'validation', code: 'SESSION_MISSING', message: 'No signed-in user' });
  }
  const dlNumber = normaliseDlNumber(input.dlNumber);
  if (!dlNumber) {
    throw new ApiError({ kind: 'validation', code: 'DL_NUMBER_REQUIRED', message: 'Enter the licence number' });
  }
  if (!input.documentPath) {
    throw new ApiError({ kind: 'validation', code: 'DL_FILE_REQUIRED', message: 'Upload a photo or PDF of your licence' });
  }
  const fields = {
    dl_number: dlNumber,
    document_path: input.documentPath,
    issued_on: input.issuedOn || null,
    valid_upto: input.validUpto || null,
  };
  const table = () => getSupabase().from(REST.USER_DRIVING_LICENSES);
  const update = async (id: string) => unwrap(await table().update(fields).eq('id', id).select('*').single());
  const existing = unwrap(await table().select('id').eq('user_id', uid).maybeSingle()).data as { id: string } | null;
  let res;
  if (existing) {
    res = await update(existing.id);
  } else {
    try {
      res = unwrap(await table().insert({ user_id: uid, ...fields }).select('*').single());
    } catch (e) {
      // Saved meanwhile (another device / double tap): update that row instead.
      const again = (e as ApiError).code === '23505' ? unwrap(await table().select('id').eq('user_id', uid).maybeSingle()).data : null;
      if (!again) {
        throw e;
      }
      res = await update((again as { id: string }).id);
    }
  }
  return toModel(parseOrThrow(DrivingLicenseRow, res.data, 'user_driving_licenses save'));
}

export const drivingLicenseUrl = (path: string) => getSignedUrl(STORAGE.DRIVING_LICENSES, path);
