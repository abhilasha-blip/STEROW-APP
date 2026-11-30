import { ENDPOINTS } from '@/api/endpoints';
import { uploadFile, type LocalFile } from '@/api/services/storage.service';
import type { InputMethod } from '@/constants/bookingEnums';

const { STORAGE } = ENDPOINTS.SUPABASE;

/**
 * The ONE place a spoken concern's audio would be stored. Keep every voice-storage decision here.
 *
 * TODO(backend): UNVERIFIED. The web capture saw "Speak" but no voice upload (no storage call, no
 * `input_method` sent). What the app does today: "Speak" is speech-to-text on the device; the transcript
 * goes into the editable box and is sent in `service_bookings.concern_text` like typed text. The recogniser
 * (@react-native-voice/voice) keeps no audio file, so there is nothing to upload.
 *
 * If the backend confirms the web stores audio: record the clip alongside the recogniser, confirm the
 * bucket path and whether a row (e.g. `booking_packages.input_method = 'voice'`) points at it, set
 * CONCERN_AUDIO_UPLOAD to true, and call storeConcernAudio after call 1 (service_bookings) succeeds.
 */
export const CONCERN_AUDIO_UPLOAD = false;

/** TODO(backend): UNVERIFIED path inside "booking-files". */
export const concernAudioPath = (bookingId: string, fileName: string) => `${bookingId}/concern-voice-${fileName}`;

/**
 * Uploads a spoken concern's audio to the "booking-files" bucket and returns its storage path, or null
 * when there is nothing to store (switched off, typed concern, no recording).
 */
export async function storeConcernAudio(bookingId: string, inputMethod: InputMethod, audio: LocalFile | null): Promise<string | null> {
  if (!CONCERN_AUDIO_UPLOAD || inputMethod !== 'voice' || !audio) {
    return null;
  }
  return uploadFile(STORAGE.BOOKING_FILES, concernAudioPath(bookingId, audio.name), audio);
}
