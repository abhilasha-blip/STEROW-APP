import { z } from 'zod';
import { ENDPOINTS } from '@/api/endpoints';
import type { OcrAdapter } from './types';

/**
 * Driving licence: `POST /ocr/driving-license { image }` → `{ dl_number, issued_on, valid_upto,
 * vehicle_classes }` (confirmed by a live call; missing values come back as ""). `vehicle_classes` is not
 * used by the app.
 */
export const dlOcrAdapter: OcrAdapter = {
  docType: 'dl',
  path: ENDPOINTS.APP.OCR.DRIVING_LICENSE,
  body: image => ({ image }),
  schema: z.looseObject({
    dl_number: z.string(),
    issued_on: z.string().nullable(),
    valid_upto: z.string().nullable(),
  }),
  fields: { dlNumber: 'dl_number', issuedOn: 'issued_on', validUpto: 'valid_upto' },
};
