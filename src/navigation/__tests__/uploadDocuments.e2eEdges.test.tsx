/**
 * My Documents → "Upload documents" (docs/e2e-test-report.md, UD-UP-*): upload failures (offline, 401, 403
 * storage policy, 5xx + retry), double tap, leaving during an upload, and the list afterwards.
 * Real app tree + MSW; fake data only. "BUG" / "GAP" in a name pins behaviour the report flags.
 */
import { http, HttpResponse, delay } from 'msw';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { getSupabase, __resetSupabaseForTests } from '@/api/supabase';
import { strings } from '@/constants/strings';
import { makeSession, resetMyVehicles, setOnboardingBackend, vehicleRow } from '../../../test/msw/fixtures';
import { requestLog, server } from '../../../test/msw/server';
import { urls } from '../../../test/msw/urls';
import { renderApp, resetAppState } from '../../../test/render';

const mockedLibrary = launchImageLibrary as jest.MockedFunction<typeof launchImageLibrary>;
const STORAGE_UPLOAD = new RegExp(`^${urls.storageRoot}/object/vehicle-docs/.*`);
const SAVE = 'upload-documents-save';

beforeEach(() => {
  resetAppState();
  mockedLibrary.mockReset();
});
afterEach(resetAppState);

async function openUpload() {
  setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 1 });
  resetMyVehicles([vehicleRow('v-1', 'TS09EV2345')]);
  await getSupabase().auth.setSession(makeSession());
  __resetSupabaseForTests();
  await renderApp();
  await fireEvent.press(await screen.findByTestId('dashboard-menu', {}, { timeout: 5000 }));
  await fireEvent.press(screen.getByTestId('drawer-documents'));
  await fireEvent.press(await screen.findByTestId('my-documents-upload'));
  await screen.findByTestId('upload-documents');
}

/** An RC photo (the one document a file alone can save: no required details). */
async function addRcPhoto(uri = 'file:///tmp/rc.jpg') {
  mockedLibrary.mockResolvedValueOnce({ assets: [{ uri, type: 'image/jpeg', fileName: uri.split('/').pop(), fileSize: 2048 }] });
  await fireEvent.press(screen.getByTestId('document-rc-upload'));
  await fireEvent.press(await screen.findByTestId('document-rc-source-gallery'));
  await screen.findByTestId('document-rc-file');
  await waitFor(() => expect(screen.getByTestId(SAVE).props.accessibilityState?.disabled).toBe(false));
}

const uploads = () => requestLog.filter(r => r.method === 'POST' && STORAGE_UPLOAD.test(r.url)).length;
const rows = () => requestLog.filter(r => r.method === 'POST' && r.url.startsWith(urls.table('vdocs_regcertificate'))).length;

describe('UD upload failures', () => {
  it('UD-UP-01 BUG: offline during the file upload → the GENERIC message, not "No internet" (storage errors default to 500)', async () => {
    server.use(http.post(STORAGE_UPLOAD, () => HttpResponse.error()));
    await openUpload();
    await addRcPhoto();
    await fireEvent.press(screen.getByTestId(SAVE));
    // storage-js wraps the failed fetch in StorageUnknownError (no status); storage.service.ts:24 turns
    // that into status 500 → kind "server" → generic copy.
    expect(await screen.findByText(strings.errors.generic, {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.queryByText(strings.errors.network)).toBeNull();
    expect(screen.getByTestId('document-rc-file')).toBeTruthy();
  });

  it('UD-UP-02 storage 401 (session expired) → "session expired" copy, not a raw code', async () => {
    server.use(http.post(STORAGE_UPLOAD, () => HttpResponse.json({ statusCode: '401', error: 'Unauthorized', message: 'jwt expired' }, { status: 401 })));
    await openUpload();
    await addRcPhoto();
    await fireEvent.press(screen.getByTestId(SAVE));
    expect(await screen.findByText(strings.errors.sessionExpired)).toBeTruthy();
    expect(screen.queryByText(/jwt expired|401/)).toBeNull();
  });

  it('UD-UP-03 storage policy 403 → "not allowed" copy', async () => {
    server.use(
      http.post(STORAGE_UPLOAD, () =>
        HttpResponse.json({ statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' }, { status: 403 }),
      ),
    );
    await openUpload();
    await addRcPhoto();
    await fireEvent.press(screen.getByTestId(SAVE));
    expect(await screen.findByText(strings.errors.notAllowed)).toBeTruthy();
  });

  it('UD-UP-04 row insert 500 → readable error, the uploaded file is removed; retry → one row', async () => {
    let fail = true;
    server.use(
      http.post(urls.table('vdocs_regcertificate'), () => (fail ? HttpResponse.json({ message: 'x' }, { status: 500 }) : undefined)),
    );
    await openUpload();
    await addRcPhoto();
    requestLog.length = 0;
    await fireEvent.press(screen.getByTestId(SAVE));
    expect(await screen.findByText(strings.errors.generic)).toBeTruthy();
    expect(requestLog.some(r => r.method === 'DELETE' && r.url.includes('/object/vehicle-docs'))).toBe(true);
    fail = false;
    requestLog.length = 0;
    await fireEvent.press(screen.getByTestId(SAVE));
    expect(await screen.findByTestId('my-documents')).toBeTruthy();
    expect(rows()).toBe(1);
  });
});

describe('UD double tap and leaving mid-upload', () => {
  it('UD-UP-05 two taps 50 ms apart → one upload, one row', async () => {
    server.use(
      http.post(STORAGE_UPLOAD, async () => {
        await delay(200);
        return undefined;
      }),
    );
    await openUpload();
    await addRcPhoto();
    requestLog.length = 0;
    await fireEvent.press(screen.getByTestId(SAVE));
    await new Promise<void>(r => setTimeout(r, 50));
    await fireEvent.press(screen.getByTestId(SAVE));
    expect(await screen.findByTestId('my-documents', {}, { timeout: 3000 })).toBeTruthy();
    expect(uploads()).toBe(1);
    expect(rows()).toBe(1);
  });

  it('UD-UP-06 Back while uploading → My Documents; the upload is not cancelled and saves; no second goBack', async () => {
    let release!: () => void;
    const gate = new Promise<void>(r => (release = r));
    server.use(
      http.post(STORAGE_UPLOAD, async () => {
        await gate;
        return undefined;
      }),
    );
    await openUpload();
    await addRcPhoto();
    await fireEvent.press(screen.getByTestId(SAVE));
    await waitFor(() => expect(screen.getByTestId(SAVE).props.accessibilityState).toMatchObject({ busy: true }));
    await fireEvent.press(screen.getByTestId('light-screen-back'));
    expect(await screen.findByTestId('my-documents')).toBeTruthy();
    await act(async () => {
      release();
      await new Promise<void>(r => setTimeout(r, 600));
    });
    expect(rows()).toBe(1);
    // The late onSuccess goBack() comes from an unmounted screen: a no-op. The user stays put.
    expect(screen.getByTestId('my-documents')).toBeTruthy();
    expect(screen.queryByTestId('dashboard')).toBeNull();
  });
});

describe('UD same-tick double tap (kept last: the second save settles after the test)', () => {
  it('UD-UP-07 BUG: two taps in the same JS tick → two uploads and two rows', async () => {
    server.use(
      http.post(STORAGE_UPLOAD, async () => {
        await delay(200);
        return undefined;
      }),
    );
    await openUpload();
    await addRcPhoto();
    requestLog.length = 0;
    const save = screen.getByTestId(SAVE);
    fireEvent.press(save);
    fireEvent.press(save);
    await waitFor(() => expect(rows()).toBe(2), { timeout: 3000 });
    expect(uploads()).toBe(2);
    await new Promise<void>(r => setTimeout(r, 800));
  });
});
