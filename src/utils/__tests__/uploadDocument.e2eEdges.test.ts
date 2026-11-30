/**
 * Upload Document edges (docs/e2e-test-report.md, UD-*): DL number, file validation on both upload paths
 * (vehicle document cards vs the Driving Licence), picker results, and log redaction of signed URLs.
 * "BUG" / "GAP" in a name pins current behaviour the report flags. Fake data only.
 */
import { localFileFromUri } from '@/hooks/api/useProfileStep';
import { toPickResult } from '@/services/imagePicker';
import { MAX_UPLOAD_BYTES } from '@/constants/onboarding';
import { isValidDlNumber, normalizeDlNumber } from '../validation';
import { validateUpload } from '../uploadFile';
import { redact } from '../logger';

describe('UD DL number', () => {
  it.each([
    ['UD-DLN-01 valid 15', 'TS0120110012345', true],
    ['UD-DLN-02 valid 16', 'TS01201100123456', true],
    ['UD-DLN-03 lowercase + spaces + dashes normalised', 'ts01 2011-0012345', true],
    ['UD-DLN-04 empty', '', false],
    ['UD-DLN-05 spaces only', '    ', false],
    ['UD-DLN-06 too short (14)', 'TS012011001234', false],
    ['UD-DLN-07 digit in the state code', 'T10120110012345', false],
    ['UD-DLN-08 GAP: unknown state code passes', 'ZZ0120110012345', true],
    ['UD-DLN-09 GAP: letters in the year/serial pass (format is 13–14 alphanumerics)', 'TSABCDEFGHIJKLM', true],
  ])('%s: "%s" → %s', (_n, v, ok) => {
    expect(isValidDlNumber(v)).toBe(ok);
  });
  it('UD-DLN-10 too long is cut at 16 while typing (the 17th character is dropped silently)', () => {
    expect(normalizeDlNumber('TS012011001234567')).toBe('TS01201100123456');
  });
});

describe('UD vehicle document files (FileUploadCard → validateUpload)', () => {
  it('UD-F-01 GAP: a 0-byte file is accepted', () => {
    expect(validateUpload({ uri: 'file:///tmp/empty.jpg', type: 'image/jpeg', fileSize: 0 }).ok).toBe(true);
  });
  it('UD-F-02 txt, gif, heic and a typeless file are refused; jpg/png/pdf accepted', () => {
    const r = (type: string | null, uri: string) => validateUpload({ uri, type }).ok;
    expect(r('text/plain', 'file:///a.txt')).toBe(false);
    expect(r('image/gif', 'file:///a.gif')).toBe(false);
    expect(r('image/heic', 'file:///a.heic')).toBe(false);
    expect(r(null, 'file:///noext')).toBe(false);
    expect(r('image/jpeg', 'file:///a.jpg') && r('image/png', 'file:///a.png') && r('application/pdf', 'file:///a.pdf')).toBe(true);
  });
  it('UD-F-03 unicode / spaces in the name are decoded; a size over 10 MB is refused', () => {
    const ok = validateUpload({ uri: 'file:///tmp/%E0%A4%B2%E0%A4%BE%20RC.pdf', type: 'application/pdf', fileSize: 10 });
    expect(ok.ok && ok.file.name).toBe('ला RC.pdf');
    expect(validateUpload({ uri: 'file:///big.pdf', type: 'application/pdf', fileSize: MAX_UPLOAD_BYTES + 1 })).toEqual({ ok: false, error: 'too_large' });
  });
});

describe('UD Driving Licence file (form keeps only the uri → localFileFromUri)', () => {
  it('UD-F-04 BUG: the picker\'s type is dropped; an unknown extension is uploaded labelled image/jpeg', () => {
    expect(localFileFromUri('file:///tmp/licence.heic').mimeType).toBe('image/jpeg');
    expect(localFileFromUri('file:///tmp/licence.gif').mimeType).toBe('image/jpeg');
    expect(localFileFromUri('file:///tmp/licence.txt').mimeType).toBe('image/jpeg');
  });
  it('UD-F-05 BUG: a stray "%" in the name throws URIError (validateUpload uses a safe decode; this path does not)', () => {
    expect(() => localFileFromUri('file:///tmp/licence-100%.jpg')).toThrow(URIError);
    expect(validateUpload({ uri: 'file:///tmp/licence-100%.jpg', type: 'image/jpeg' }).ok).toBe(true);
  });
});

describe('UD picker results', () => {
  it('UD-P-01 cancel / no asset → cancelled; permission and camera errors are distinguished', () => {
    expect(toPickResult({ didCancel: true })).toEqual({ status: 'cancelled' });
    expect(toPickResult({ assets: [] })).toEqual({ status: 'cancelled' });
    expect(toPickResult({ errorCode: 'permission' })).toEqual({ status: 'error', reason: 'permission' });
    expect(toPickResult({ errorCode: 'camera_unavailable' })).toEqual({ status: 'error', reason: 'camera_unavailable' });
    expect(toPickResult({ errorCode: 'others' })).toEqual({ status: 'error', reason: 'other' });
  });
  it('UD-P-02 a photo over 10 MB is refused; GAP: no size reported → no size check at all', () => {
    expect(toPickResult({ assets: [{ uri: 'file:///x.jpg', fileSize: MAX_UPLOAD_BYTES + 1 }] })).toEqual({ status: 'error', reason: 'too_large' });
    expect(toPickResult({ assets: [{ uri: 'file:///x.jpg' }] }).status).toBe('picked');
  });
});

describe('UD security: logs', () => {
  it('UD-SEC-01 a signed URL logged by mistake has its JWT token masked and long digit runs (phone) masked', () => {
    const fakeJwt = 'eyJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJ4In0.c2lnbmF0dXJl';
    const out = redact({ url: `https://example.supabase.co/storage/v1/object/sign/driving-licenses/u/1-dl.jpg?token=${fakeJwt}` }) as { url: string };
    expect(out.url).not.toContain(fakeJwt);
    expect(out.url).toContain('[JWT]');
    expect(redact({ note: 'call 9000000001' })).toEqual({ note: 'call ********01' });
  });
  it('UD-SEC-02 GAP: a non-JWT signed URL token would NOT be masked (redaction is pattern-based)', () => {
    const out = redact({ url: 'https://cdn.example.com/x.jpg?X-Amz-Signature=abcDEF123ghi' }) as { url: string };
    expect(out.url).toContain('X-Amz-Signature=abcDEF123ghi');
  });
});
