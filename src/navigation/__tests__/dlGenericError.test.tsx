/**
 * UD-DL-01..05: onboarding 2/3 Driving Licence → Next shows "Something went wrong. Please try again."
 * with nothing in dev tools. Reproduces each path that can produce the generic copy and records whether
 * anything was logged. Network is MSW only (no demo backend). Test data is fake.
 */
import { http, HttpResponse } from 'msw';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { strings } from '@/constants/strings';
import { drivingLicenseRow, setOnboardingBackend, TEST_OTP } from '../../../test/msw/fixtures';
import { requestLog, server } from '../../../test/msw/server';
import { urls } from '../../../test/msw/urls';
import { goToVerify, typeOtp } from '../../../test/flows';
import { renderApp, resetAppState } from '../../../test/render';

const mockedLibrary = launchImageLibrary as jest.MockedFunction<typeof launchImageLibrary>;
const GENERIC = strings.errors.generic;

let warn: jest.SpyInstance;
let error: jest.SpyInstance;
beforeEach(() => {
  resetAppState();
  mockedLibrary.mockReset();
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  error = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  error.mockRestore();
  resetAppState();
});

/** Anything the app logged about the licence (the dev-only logger writes `[sterow] …`). */
const dlLogs = () =>
  [...warn.mock.calls, ...error.mock.calls].filter(c => String(c[0]).includes('[sterow]') && /licen/i.test(String(c[0])));

async function onStep2() {
  setOnboardingBackend({ hasDrivingLicense: false, vehicleCount: 0 });
  await renderApp();
  await goToVerify();
  await typeOtp(TEST_OTP);
  await screen.findByTestId('onboarding-profile');
  await fireEvent.press(screen.getByTestId('profile-skip'));
  await screen.findByTestId('onboarding-dl');
  requestLog.length = 0;
}

async function pickDate(testID: string, date: Date) {
  await fireEvent.press(screen.getByTestId(testID));
  const picker = await screen.findByTestId(`${testID}-picker`);
  await act(() => picker.props.onChange({ type: 'set' }, date));
  await fireEvent.press(screen.getByTestId(`${testID}-done`));
}

/** DL number + image (+ dates), the user's repro: "image + DL number then Next". */
async function fillDl(uri = 'file:///tmp/dl.jpg', withDates = true) {
  await fireEvent.changeText(screen.getByTestId('dl-number'), 'TS0120110012345');
  mockedLibrary.mockResolvedValueOnce({
    assets: [{ uri, type: 'image/jpeg', fileName: uri.split('/').pop(), fileSize: 2048 }],
  });
  await fireEvent.press(screen.getByTestId('dl-upload-empty'));
  await fireEvent.press(await screen.findByTestId('dl-photo-source-gallery'));
  await screen.findByTestId('dl-upload-image');
  if (withDates) {
    await pickDate('dl-issued-on', new Date(2020, 0, 15));
    await pickDate('dl-valid-upto', new Date(2040, 0, 14));
  }
}

describe('Driving Licence Next → "Something went wrong" (UD-DL)', () => {
  it('UD-DL-01 save OK, then the Step 2 refetch fails → generic toast, nothing logged', async () => {
    await onStep2();
    await fillDl();
    // The save's own reads/writes succeed; only the refetch that the save's onSuccess triggers fails.
    let gets = 0;
    server.use(
      http.get(urls.drivingLicenses, ({ request }) => {
        gets += 1;
        const url = new URL(request.url);
        if (url.searchParams.get('select') === 'id') {
          return HttpResponse.json([]); // saveDrivingLicense: "is there a row?" → no
        }
        return HttpResponse.json({ message: 'upstream error' }, { status: 500 });
      }),
    );
    await fireEvent.press(screen.getByTestId('dl-next'));
    // The upload + insert succeed, yet Next stays busy while the save's onSuccess awaits the refetch
    // (retry: 1), then the generic toast appears and the app moves on to 3/3.
    expect(await screen.findByText(GENERIC, {}, { timeout: 4000 })).toBeTruthy();
    expect(await screen.findByTestId('onboarding-documents', {}, { timeout: 4000 })).toBeTruthy();
    expect(requestLog.map(r => r.method + ' ' + r.url.split('?')[0].replace(/^https:\/\/[^/]+/, '')).filter(x => !x.startsWith('GET'))).toEqual([
      expect.stringMatching(/^POST \/storage\/v1\/object\/driving-licenses\//),
      'POST /rest/v1/user_driving_licenses',
    ]);
    expect(gets).toBeGreaterThanOrEqual(2);
    expect(dlLogs()).toEqual([]); // swallowed: no log line at all
  });

  it('UD-DL-02 save OK, refetched row fails the client schema (timestamp date) → generic toast, but this one IS logged', async () => {
    await onStep2();
    await fillDl();
    server.use(
      http.get(urls.drivingLicenses, ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get('select') === 'id') {
          return HttpResponse.json([]);
        }
        // e.g. a `date` column returned as a timestamp, or valid_upto stored with a time part.
        return HttpResponse.json([{ ...drivingLicenseRow, valid_upto: '2040-01-14T00:00:00+00:00' }]);
      }),
    );
    await fireEvent.press(screen.getByTestId('dl-next'));
    expect(await screen.findByText(GENERIC, {}, { timeout: 4000 })).toBeTruthy();
    expect(await screen.findByTestId('onboarding-documents', {}, { timeout: 4000 })).toBeTruthy();
    // parseOrThrow logs "Schema mismatch: user_driving_licenses" (so this variant would be visible in dev tools).
    expect(dlLogs().map(c => c[0])).toContain('[sterow] Schema mismatch: user_driving_licenses');
  });

  it('UD-DL-03 a picked file whose URI has a stray "%" → URIError before any request → generic, nothing logged', async () => {
    await onStep2();
    await fillDl('file:///tmp/licence-100%.jpg');
    await fireEvent.press(screen.getByTestId('dl-next'));
    expect(await screen.findByText(GENERIC)).toBeTruthy();
    expect(screen.getByTestId('onboarding-dl')).toBeTruthy();
    expect(requestLog.filter(r => r.method !== 'GET')).toEqual([]);
    expect(dlLogs()).toEqual([]);
  });

  it('control: an upload 500 is logged and shows the specific "couldn\'t upload" copy, not the generic one', async () => {
    await onStep2();
    await fillDl();
    server.use(http.post(new RegExp(`${urls.storageRoot}/object/driving-licenses/.*`), () =>
      HttpResponse.json({ statusCode: '500', error: 'Internal', message: 'boom' }, { status: 500 }),
    ));
    await fireEvent.press(screen.getByTestId('dl-next'));
    expect(await screen.findByText(strings.errors.dlUploadFailed)).toBeTruthy();
    await waitFor(() => expect(dlLogs().length).toBeGreaterThan(0));
    expect(screen.queryByText(GENERIC)).toBeNull();
  });

  it('control: an insert 500 is logged and shows the specific "couldn\'t save" copy', async () => {
    await onStep2();
    await fillDl();
    server.use(http.post(urls.drivingLicenses, () => HttpResponse.json({ message: 'boom' }, { status: 500 })));
    await fireEvent.press(screen.getByTestId('dl-next'));
    expect(await screen.findByText(strings.errors.dlSaveFailed)).toBeTruthy();
    expect(dlLogs().length).toBeGreaterThan(0);
  });
});
