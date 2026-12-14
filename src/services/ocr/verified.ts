import type { AutofillDocType } from '@/utils/documentAutofill';

/**
 * Whether a document type's OCR endpoint and response shape are confirmed by a real (live) response.
 * Unconfirmed types are never sent to OCR: the user gets the manual form and "We couldn't read this
 * document. Please enter the details." Flip one line here once a type's live call confirms its adapter.
 *
 * - dl: confirmed (one live call, 2026-11-26; docs/api/ocr-findings.md §5).
 * - rc / insurance / pollution / fastag: `POST /ocr/document { table, image }`, NOT confirmed (the
 *   response shape is only inferred from the website's code).
 */
const VERIFIED: Record<AutofillDocType, boolean> = {
  dl: true,
  rc: false,
  insurance: false,
  pollution: false,
  fastag: false,
};

let current: Record<AutofillDocType, boolean> = { ...VERIFIED };

export const isOcrShapeVerified = (docType: AutofillDocType): boolean => current[docType];

/** Tests only: treat some types as confirmed (reset with no argument). */
export function __setOcrVerifiedForTests(next?: Partial<Record<AutofillDocType, boolean>>): void {
  current = { ...VERIFIED, ...next };
}
