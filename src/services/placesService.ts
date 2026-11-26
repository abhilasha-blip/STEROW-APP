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
const Autocomplete = Status.extend({
  predictions: z.array(z.object({ place_id: z.string(), description: z.string() })).optional().default([]),
});
const Details = Status.extend({
  result: z
    .object({
      formatted_address: z.string().optional(),
      geometry: z.object({ location: z.object({ lat: z.number(), lng: z.number() }) }).optional(),
    })
    .optional(),
});
const Geocode = Status.extend({
  results: z.array(z.object({ formatted_address: z.string() })).optional().default([]),
});

async function getJson(base: string, params: Record<string, string>): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${base}?${new URLSearchParams({ ...params, key: key() ?? '' }).toString()}`, { signal: controller.signal });
    return await res.json();
  } catch (e) {
    throw new ApiError({ kind: controller.signal.aborted ? 'timeout' : 'network', message: 'Places request failed', raw: e });
  } finally {
    clearTimeout(timer);
  }
}

const ok = (s: { status: string; error_message?: string }) => {
  if (s.status !== 'OK' && s.status !== 'ZERO_RESULTS') {
    throw new ApiError({ kind: 'server', code: s.status, message: s.error_message ?? s.status });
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
      await getJson(GOOGLE_PLACES.AUTOCOMPLETE, { input: input.trim(), sessiontoken: sessionToken, components: 'country:in' }),
    );
    ok(r);
    return r.predictions.map(p => ({ placeId: p.place_id, text: p.description }));
  },

  async details(placeId: string, sessionToken: string): Promise<PlaceDetails> {
    const r = Details.parse(
      await getJson(GOOGLE_PLACES.DETAILS, { place_id: placeId, sessiontoken: sessionToken, fields: 'formatted_address,geometry' }),
    );
    ok(r);
    const loc = r.result?.geometry?.location;
    return { formatted: r.result?.formatted_address ?? '', latitude: loc?.lat ?? null, longitude: loc?.lng ?? null };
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
