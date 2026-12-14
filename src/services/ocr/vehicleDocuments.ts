import { z } from 'zod';
import { ENDPOINTS } from '@/api/endpoints';
import type { DocumentKey } from '@/constants/onboarding';
import type { AutofillField } from '@/utils/documentAutofill';
import type { OcrAdapter } from './types';

const { REST } = ENDPOINTS.SUPABASE;

/**
 * RC / Insurance / Pollution / FASTag: `POST /ocr/document { table, image }`. NOT confirmed (see
 * verified.ts): the website spreads the answer into a form keyed by the table's columns, so only those
 * column names are mapped, and only the ones the app saves. No aliases. Each value may be missing.
 */
function vehicleDocumentAdapter(docType: DocumentKey, table: string, fields: Partial<Record<AutofillField, string>>): OcrAdapter {
  const shape = Object.fromEntries(Object.values(fields).map(column => [column, z.string().nullish()]));
  return {
    docType,
    path: ENDPOINTS.APP.OCR.DOCUMENT,
    body: image => ({ table, image }),
    schema: z.looseObject(shape),
    fields,
  };
}

export const rcOcrAdapter = vehicleDocumentAdapter('rc', REST.VDOCS_RC, {
  registrationNumber: 'registration_number',
  regDate: 'reg_date',
  validUpto: 'valid_upto',
  fuelType: 'fuel_type',
  chassisNumber: 'chassis_number',
  engineNumber: 'engine_number',
  colour: 'colour',
});

export const insuranceOcrAdapter = vehicleDocumentAdapter('insurance', REST.VDOCS_INSURANCE, {
  policyNo: 'policy_no',
  insurer: 'insurer',
  validUpto: 'end_date',
});

export const pollutionOcrAdapter = vehicleDocumentAdapter('pollution', REST.VDOCS_POLLUTION, {
  certificateNo: 'certificate_no',
  validUpto: 'validity_expiry_date',
});

export const fastagOcrAdapter = vehicleDocumentAdapter('fastag', REST.VDOCS_FASTAG, { fastagId: 'fastag_id' });
