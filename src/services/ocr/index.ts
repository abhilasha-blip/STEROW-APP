import { normalizeAutofillValue, type AutofillDocType, type AutofillField, type AutofillValues } from '@/utils/documentAutofill';
import { dlOcrAdapter } from './dl';
import type { OcrAdapter } from './types';
import { fastagOcrAdapter, insuranceOcrAdapter, pollutionOcrAdapter, rcOcrAdapter } from './vehicleDocuments';

export type { OcrAdapter } from './types';
export { isOcrShapeVerified, __setOcrVerifiedForTests } from './verified';

/** One adapter per document type. */
export const OCR_ADAPTERS: Record<AutofillDocType, OcrAdapter> = {
  dl: dlOcrAdapter,
  rc: rcOcrAdapter,
  insurance: insuranceOcrAdapter,
  pollution: pollutionOcrAdapter,
  fastag: fastagOcrAdapter,
};

/**
 * A response → the form's fields: validated with the adapter's schema (null = not that shape), then the
 * mapped keys only, cleaned (dates YYYY-MM-DD, numbers upper-case); empty values are dropped.
 */
export function parseOcrResponse(docType: AutofillDocType, raw: unknown): AutofillValues | null {
  const adapter = OCR_ADAPTERS[docType];
  const parsed = adapter.schema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const out: AutofillValues = {};
  for (const [field, key] of Object.entries(adapter.fields) as [AutofillField, string][]) {
    const value = normalizeAutofillValue(field, parsed.data[key]);
    if (value) {
      out[field] = value;
    }
  }
  return out;
}
