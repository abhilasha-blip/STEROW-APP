/** "1,000" (thousands separators, as the web's "Previous reading: 1,000 km"). */
export const formatKm = (n: number) => String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** The web's message, verbatim. */
export const odometerError = (previous: number) => `Enter a whole reading of at least ${formatKm(previous)} km.`;

/**
 * Step 1's odometer: required, a whole number (digits only, separators allowed while typing), ≥ the
 * previous reading. Returns the error, or null when valid.
 */
export function validateOdometer(text: string, previous: number | null): string | null {
  const min = previous ?? 0;
  const t = text.replace(/,/g, '').trim();
  if (!/^\d+$/.test(t) || Number(t) < min) {
    return odometerError(min);
  }
  return null;
}

/** The typed reading as the integer sent (`booking_odometer`). */
export const parseOdometer = (text: string): number => Number(text.replace(/,/g, '').trim());
