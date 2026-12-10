import { z } from 'zod';
import { ENDPOINTS, STORAGE_PATHS } from '../endpoints';
import { ApiError } from '../errors';
import { unwrap } from '../rest';
import { parseOrThrow } from '../schemas/auth.schemas';
import { getSupabase } from '../supabase';
import { getSignedUrl, uploadFile, type LocalFile } from './storage.service';

const { REST, STORAGE } = ENDPOINTS.SUPABASE;

/** `user_details` columns read by onboarding 1/3 (key `id` = uid). No DOB column exists (pending backend). */
const ProfileRow = z.object({
  full_name: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  avatar_url: z.string().nullable().optional(),
});

/** Phone sign-ups get a placeholder auth email (`<10 digits>@phone.local`): never shown as theirs. */
export const isPlaceholderEmail = (email: string) => /@phone\.local$/i.test(email.trim());

export type Profile = {
  fullName: string;
  phone: string;
  /** user_details.email, '' when empty or a placeholder. */
  email: string;
  /** Storage path in the `avatars` bucket (not a URL), or null. */
  avatarPath: string | null;
};

/** The PATCH reads back what it wrote (RETURNING), so a value the backend didn't keep is caught. */
const UpdatedRows = z.array(
  z.object({
    id: z.string(),
    full_name: z.string().nullable().optional(),
    email: z.string().nullable().optional(),
    avatar_url: z.string().nullable().optional(),
  }),
);

export async function fetchProfile(uid: string): Promise<Profile> {
  const res = unwrap(
    await getSupabase().from(REST.USER_DETAILS).select('full_name,email,phone,avatar_url').eq('id', uid).maybeSingle(),
  );
  const row = res.data ? parseOrThrow(ProfileRow, res.data, 'user_details') : null;
  return {
    fullName: row?.full_name ?? '',
    phone: row?.phone ?? '',
    email: row?.email && !isPlaceholderEmail(row.email) ? row.email : '',
    avatarPath: row?.avatar_url || null,
  };
}

/**
 * PATCH user_details: only the fields given (full_name, email, avatar_url; there is no DOB column).
 * The email is stored on the profile only: sign-in stays the phone number. Never a silent success:
 * a PATCH that matches no row (RLS) is NOT_UPDATED; a row that comes back without the value written
 * (the backend accepted the request but kept / rewrote the column) is EMAIL_NOT_SAVED / PROFILE_NOT_SAVED.
 */
export async function updateProfile(
  uid: string,
  changes: { fullName?: string; email?: string; avatarPath?: string | null },
): Promise<void> {
  const body: Record<string, string | null> = {};
  if (changes.fullName !== undefined) {
    body.full_name = changes.fullName;
  }
  if (changes.email !== undefined) {
    body.email = changes.email;
  }
  if (changes.avatarPath !== undefined) {
    body.avatar_url = changes.avatarPath;
  }
  if (!Object.keys(body).length) {
    return;
  }
  const res = unwrap(
    await getSupabase().from(REST.USER_DETAILS).update(body).eq('id', uid).select('id,full_name,email,avatar_url'),
  );
  const row = parseOrThrow(UpdatedRows, res.data, 'user_details update')[0];
  if (!row) {
    throw new ApiError({ kind: 'server', code: 'NOT_UPDATED', message: 'Profile not updated', status: 403 });
  }
  const kept = (col: 'full_name' | 'email' | 'avatar_url') => !(col in body) || (row[col] ?? null) === body[col];
  if (!kept('email')) {
    throw new ApiError({ kind: 'server', code: 'EMAIL_NOT_SAVED', message: 'user_details.email not kept by the backend' });
  }
  if (!kept('full_name') || !kept('avatar_url')) {
    throw new ApiError({ kind: 'server', code: 'PROFILE_NOT_SAVED', message: 'user_details change not kept by the backend' });
  }
}

/** Uploads the photo / preset image to `avatars/<uid>/<timestamp>-<name>`; returns the path. */
export function uploadAvatar(uid: string, file: LocalFile, now: number = Date.now()): Promise<string> {
  return uploadFile(STORAGE.AVATARS, STORAGE_PATHS.avatar(uid, now, file.name), file);
}

export const avatarUrl = (path: string) => getSignedUrl(STORAGE.AVATARS, path);
