import type { z } from 'zod';
import type { AutofillDocType, AutofillField } from '@/utils/documentAutofill';

/**
 * One document type's OCR adapter: where to send the image, the zod schema its response must match, and
 * which response key fills which form field. Only keys we have seen in a real response belong in
 * `fields`: never a guessed name or alias.
 */
export type OcrAdapter = {
  docType: AutofillDocType;
  /** The APP path (from ENDPOINTS). */
  path: string;
  /** The request body for a data-URL image. */
  body: (image: string) => Record<string, string>;
  /** The response (`data`, the envelope already unwrapped). Unknown keys are ignored. */
  schema: z.ZodType<Record<string, unknown>>;
  /** Form field ← response key. */
  fields: Partial<Record<AutofillField, string>>;
};
