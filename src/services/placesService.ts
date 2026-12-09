import { z } from 'zod';
import { GOOGLE_PLACES } from '@/api/endpoints';
import { ApiError } from '@/api/errors';
import { getEnv } from '@/config/env';
import { newId } from '@/utils/id';

/**
 * Google Places called straight from the app (the web uses its own server function, which the app must
 * not call). Only with GOOGLE_PLACES_API_KEY; without it `available()` is false and the UI hides search.
 * One session token per search (autocomplete … details), as Google bills per session.
 */
export type PlaceSuggestion = { placeId: string; text: string };
export type PlaceDetails = { formatted: string; latitude: number | null; longitude: number | null };

const TIMEOUT_MS = 8000;
let keyOverride: string | null | undefined;
const key = () => (keyOverride !== undefined ? keyOverride : getEnv().GOOGLE_PLACES_API_KEY) ?? null;

const Status = z.object({ status: z.string(), error_message: z.string().optional() });
const Geocode = Status.extend({
  results: z.array(z.object({ formatted_address: z.string() })).optional().default([]),
});
// Places API (New): errors come back as { error: { status, message } } with a non-2xx code.
const NewError = z.object({ error: z.object({ status: z.string().optional(), message: z.string().optional() }).optional() });
const Autocomplete = NewError.extend({
  suggestions: z
    .array(z.object({ placePrediction: z.object({ placeId: z.string(), text: z.object({ text: z.string() }) }).optional() }))
    .optional()
    .default([]),
});
const Details = NewError.extend({
  formattedAddress: z.string().optional(),
  location: z.object({ latitude: z.number(), longitude: z.number() }).optional(),
});

async function request(url: string, init: RequestInit = {}): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    return await res.json();
  } catch (e) {
    throw new ApiError({ kind: controller.signal.aborted ? 'timeout' : 'network', message: 'Places request failed', raw: e });
  } finally {
    clearTimeout(timer);
  }
}

/** Legacy-style GET (Geocoding API): key in the query string. */
const getJson = (base: string, params: Record<string, string>) =>
  request(`${base}?${new URLSearchParams({ ...params, key: key() ?? '' }).toString()}`);

const ok = (s: { status: string; error_message?: string }) => {
  if (s.status !== 'OK' && s.status !== 'ZERO_RESULTS') {
    throw new ApiError({ kind: 'server', code: s.status, message: s.error_message ?? s.status });
  }
};

const okNew = (r: z.infer<typeof NewError>) => {
  if (r.error) {
    const code = r.error.status ?? 'ERROR';
    throw new ApiError({ kind: 'server', code, message: r.error.message ?? code });
  }
};

export const placesService = {
  available: () => !!key(),
  newSessionToken: () => newId(),

  async autocomplete(input: string, sessionToken: string): Promise<PlaceSuggestion[]> {
    if (!key() || input.trim().length < 3) {
      return [];
    }
    const r = Autocomplete.parse(
      await request(GOOGLE_PLACES.AUTOCOMPLETE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key() ?? '' },
        body: JSON.stringify({ input: input.trim(), sessionToken, includedRegionCodes: ['in'] }),
      }),
    );
    okNew(r);
    return r.suggestions.flatMap(s => (s.placePrediction ? [{ placeId: s.placePrediction.placeId, text: s.placePrediction.text.text }] : []));
  },

  async details(placeId: string, sessionToken: string): Promise<PlaceDetails> {
    const r = Details.parse(
      await request(`${GOOGLE_PLACES.DETAILS}/${encodeURIComponent(placeId)}?${new URLSearchParams({ sessionToken }).toString()}`, {
        headers: { 'X-Goog-Api-Key': key() ?? '', 'X-Goog-FieldMask': 'formattedAddress,location' },
      }),
    );
    okNew(r);
    return { formatted: r.formattedAddress ?? '', latitude: r.location?.latitude ?? null, longitude: r.location?.longitude ?? null };
  },

  /** Coordinates → an address line (null without a key or a result). */
  async reverseGeocode(latitude: number, longitude: number): Promise<string | null> {
    if (!key()) {
      return null;
    }
    const r = Geocode.parse(await getJson(GOOGLE_PLACES.GEOCODE, { latlng: `${latitude},${longitude}` }));
    ok(r);
    return r.results[0]?.formatted_address ?? null;
  },
};

/** Test-only: pretend a key is (or isn't) configured; undefined → the env again. */
export function __setPlacesKeyForTests(k: string | null | undefined): void {
  keyOverride = k;
}
