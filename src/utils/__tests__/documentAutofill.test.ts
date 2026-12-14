import {
  autofillValuesFromFields,
  fieldsFromAutofillValues,
  mergeAutofill,
  normalizeAutofillValue,
  normalizeDate,
} from '@/utils/documentAutofill';
import { bytesToBase64, toDataUrl } from '@/utils/base64';
import { OCR_ADAPTERS, parseOcrResponse } from '@/services/ocr';

describe('normalizeDate → YYYY-MM-DD', () => {
  it.each([
    ['2040-01-14', '2040-01-14'],
    ['2027-08-31T00:00:00', '2027-08-31'],
    ['2027-08-31 10:00:00+05:30', '2027-08-31'],
    ['15/01/2020', '2020-01-15'],
    ['5-1-2020', '2020-01-05'],
    ['15.01.2020', '2020-01-15'],
    [' 15/01/2020 ', '2020-01-15'],
  ])('%s → %s', (input, out) => expect(normalizeDate(input)).toBe(out));

  it.each(['', 'soon', '31/02/2020', '2020-13-01', '01/2020'])('"%s" is not a date → ""', input =>
    expect(normalizeDate(input)).toBe(''),
  );
});

describe('normalizeAutofillValue', () => {
  it('DL numbers: upper-case and trimmed', () => {
    expect(normalizeAutofillValue('dlNumber', '  ts0120110012345 ')).toBe('TS0120110012345');
  });
  it('other text: trimmed, case kept; non-strings → ""', () => {
    expect(normalizeAutofillValue('insurer', ' ICICI Lombard ')).toBe('ICICI Lombard');
    expect(normalizeAutofillValue('insurer', null)).toBe('');
    expect(normalizeAutofillValue('insurer', { a: 1 })).toBe('');
    expect(normalizeAutofillValue('fastagId', 1234)).toBe('1234');
  });
});

describe('OCR adapters (src/services/ocr): zod-validated, mapped keys only', () => {
  it('DL (confirmed): { dl_number, issued_on, valid_upto, vehicle_classes }', () => {
    expect(parseOcrResponse('dl', { dl_number: ' ts01 ', issued_on: '15/01/2020', valid_upto: '2040-01-14', vehicle_classes: ['LMV'] })).toEqual({
      dlNumber: 'TS01',
      issuedOn: '2020-01-15',
      validUpto: '2040-01-14',
    });
    // The live response's empty values ("") are dropped.
    expect(parseOcrResponse('dl', { dl_number: 'TS01', issued_on: '', valid_upto: '', vehicle_classes: [] })).toEqual({ dlNumber: 'TS01' });
  });

  it('DL: not that shape (no dl_number, wrong types) → null', () => {
    expect(parseOcrResponse('dl', { name: 'X', address: 'Y' })).toBeNull();
    expect(parseOcrResponse('dl', { dl_number: 12, issued_on: '', valid_upto: '' })).toBeNull();
  });

  it('documents: the vdocs columns only (insurance end_date → Valid up to); empty values dropped', () => {
    expect(parseOcrResponse('insurance', { policy_no: 'p1', insurer: '', end_date: '2027-08-31T00:00:00' })).toEqual({
      policyNo: 'P1',
      validUpto: '2027-08-31',
    });
    expect(parseOcrResponse('pollution', { certificate_no: 'puc1', validity_expiry_date: '2026-12-10' })).toEqual({
      certificateNo: 'PUC1',
      validUpto: '2026-12-10',
    });
    expect(parseOcrResponse('fastag', { fastag_id: '34161FA8' })).toEqual({ fastagId: '34161FA8' });
  });

  it('RC: no guessed aliases (rc_number, color, make + model are ignored)', () => {
    expect(
      parseOcrResponse('rc', { rc_number: 'ts09ev2345', reg_date: '2023-03-20', color: 'Black', make: 'MG', model: 'ZS EV', fuel_type: 'Electric' }),
    ).toEqual({ regDate: '2023-03-20', fuelType: 'Electric' });
  });

  it('every adapter maps response keys to fields its review form shows', () => {
    for (const adapter of Object.values(OCR_ADAPTERS)) {
      expect(Object.keys(adapter.fields).length).toBeGreaterThan(0);
    }
  });
});

describe('mergeAutofill: a read value never replaces what the user typed', () => {
  it('fills empty fields; a typed field keeps its value and the different read value is set aside', () => {
    const r = mergeAutofill(
      { dlNumber: 'TS01', issuedOn: '2020-01-15', validUpto: '' },
      { dlNumber: 'TS0120110012345', issuedOn: '', validUpto: '2040-01-14' },
    );
    expect(r.values).toEqual({ dlNumber: 'TS01', issuedOn: '2020-01-15', validUpto: '2040-01-14' });
    expect(r.filled).toEqual(['validUpto']);
    expect(r.scanned).toEqual({ dlNumber: 'TS0120110012345' });
  });
  it('the same value as typed: nothing to offer', () => {
    expect(mergeAutofill({ policyNo: 'A' }, { policyNo: 'A' })).toEqual({ values: { policyNo: 'A' }, filled: [], scanned: {} });
  });
  it('nothing read → nothing changes', () => {
    expect(mergeAutofill({ policyNo: 'A' }, {})).toEqual({ values: { policyNo: 'A' }, filled: [], scanned: {} });
  });
});

describe('card details ↔ review form', () => {
  it('RC: the vehicle number prefills; confirmed values become the RC columns (fuel as the web saves it)', () => {
    expect(autofillValuesFromFields('rc', null, 'TS09EV2345').registrationNumber).toBe('TS09EV2345');
    const fields = fieldsFromAutofillValues(
      'rc',
      { registrationNumber: 'ts09 ev 2345', regDate: '2023-03-20', validUpto: '', fuelType: 'electric', colour: ' Black ', chassisNumber: 'MZ1', engineNumber: '', makeModel: 'MG ZS EV' },
      null,
    );
    expect(fields.registrationNumber).toBe('TS09EV2345');
    expect(fields.rc).toMatchObject({ regDate: '2023-03-20', validUpto: null, fuelType: 'Electric', colour: 'Black', chassisNumber: 'MZ1', makeModel: 'MG ZS EV' });
  });

  it('insurance: Valid up to ↔ expiry; other saved details are kept', () => {
    expect(autofillValuesFromFields('insurance', { policyNo: 'P', insurer: 'I', expiry: '2027-01-01' })).toEqual({
      policyNo: 'P',
      insurer: 'I',
      validUpto: '2027-01-01',
    });
    expect(fieldsFromAutofillValues('insurance', { policyNo: 'P2', insurer: 'I2', validUpto: '' }, { policyNo: 'P' })).toEqual({
      policyNo: 'P2',
      insurer: 'I2',
      expiry: null,
    });
  });
});

describe('base64 / data URL', () => {
  it.each([
    ['', ''],
    ['a', 'YQ=='],
    ['ab', 'YWI='],
    ['abc', 'YWJj'],
    ['abcd', 'YWJjZA=='],
    ['Sterow', 'U3Rlcm93'],
  ])('"%s" → %s (RFC 4648, every padding case)', (text, b64) => {
    expect(bytesToBase64(Uint8Array.from(text, c => c.charCodeAt(0)))).toBe(b64);
  });
  it('high bytes', () => {
    expect(bytesToBase64(new Uint8Array([0xe2, 0x9c, 0x93, 0xff]))).toBe('4pyT/w==');
  });
  it('data:<mime>;base64,… (as FileReader.readAsDataURL)', () => {
    expect(toDataUrl('image/jpeg', new Uint8Array([255, 216, 255]))).toBe('data:image/jpeg;base64,/9j/');
  });
});
