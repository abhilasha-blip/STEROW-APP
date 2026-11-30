/**
 * "Your Profile info pending" (docs/e2e-test-report.md, PP-*): every reachable value, sync after saving on
 * another screen, a failed save / failed refetch, and expired documents. Real app tree + MSW; fake data.
 * "GAP" in a name pins behaviour the report flags.
 */
import { http, HttpResponse } from 'msw';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { getSupabase, __resetSupabaseForTests } from '@/api/supabase';
import { COMPLETION_ITEMS, getProfileCompletion } from '@/utils/profileCompletion';
import {
  makeSession,
  resetMyVehicles,
  setDrivingLicense,
  setOnboardingBackend,
  setUserDetails,
  setVdocs,
  vehicleRow,
} from '../../../test/msw/fixtures';
import { server } from '../../../test/msw/server';
import { urls } from '../../../test/msw/urls';
import { renderApp, resetAppState } from '../../../test/render';
import { strings } from '@/constants/strings';

const mockedLibrary = launchImageLibrary as jest.MockedFunction<typeof launchImageLibrary>;
const STORAGE_UPLOAD = new RegExp(`^${urls.storageRoot}/object/vehicle-docs/.*`);

beforeEach(() => {
  resetAppState();
  mockedLibrary.mockReset();
});
afterEach(resetAppState);

describe('PP values (unit)', () => {
  it('PP-V-01 all 32 combinations of the 5 user-controlled items → only 17/33/50/67/83/100; never <17 (mobile always counts) or >100', () => {
    const seen = new Set<number>();
    for (let mask = 0; mask < 32; mask++) {
      const on = (bit: number) => Math.floor(mask / 2 ** bit) % 2 === 1;
      const { percent, missing } = getProfileCompletion(
        { fullName: on(0) ? 'A' : '', email: on(1) ? 'a@b.co' : '', avatarPath: on(2) ? 'p' : null },
        on(3) ? { dlNumber: 'TS0120110012345', documentPath: 'p' } : null,
        on(4) ? [{ documentCount: 1 }] : [],
      );
      expect(Number.isInteger(percent)).toBe(true);
      expect(percent).toBe(Math.round(((COMPLETION_ITEMS.length - missing.length) / COMPLETION_ITEMS.length) * 100));
      seen.add(percent);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([17, 33, 50, 67, 83, 100]);
  });

  it('PP-V-02 filling items in any order reaches the same value (order-independent)', () => {
    const full = getProfileCompletion({ fullName: 'A', email: 'a@b.co', avatarPath: 'p' }, { dlNumber: 'X', documentPath: 'p' }, [{ documentCount: 1 }]);
    const reversed = getProfileCompletion({ avatarPath: 'p', email: 'a@b.co', fullName: 'A' }, { documentPath: 'p', dlNumber: 'X' }, [{ documentCount: 0 }, { documentCount: 1 }]);
    expect(full).toEqual(reversed);
  });
});

async function launch() {
  await getSupabase().auth.setSession(makeSession());
  __resetSupabaseForTests();
  await renderApp();
  await screen.findByTestId('dashboard', {}, { timeout: 5000 });
}

/** Everything but a vehicle document: 83%. */
function setup83() {
  setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 1 });
  resetMyVehicles([vehicleRow('v-1', 'TS09EV2345')]);
  setUserDetails({ avatar_url: 'uid/avatar.png' });
}

async function uploadRcFromMyDocuments() {
  await fireEvent.press(screen.getByTestId('dashboard-menu'));
  await fireEvent.press(screen.getByTestId('drawer-documents'));
  await fireEvent.press(await screen.findByTestId('my-documents-upload'));
  await screen.findByTestId('upload-documents');
  mockedLibrary.mockResolvedValueOnce({ assets: [{ uri: 'file:///tmp/rc.jpg', type: 'image/jpeg', fileName: 'rc.jpg', fileSize: 2048 }] });
  await fireEvent.press(screen.getByTestId('document-rc-upload'));
  await fireEvent.press(await screen.findByTestId('document-rc-source-gallery'));
  await screen.findByTestId('document-rc-file');
  await waitFor(() => expect(screen.getByTestId('upload-documents-save').props.accessibilityState?.disabled).toBe(false));
  await fireEvent.press(screen.getByTestId('upload-documents-save'));
}

describe('PP sync', () => {
  it('PP-SY-01 upload a document on My Documents → back on the dashboard the banner is gone (83% → 100%)', async () => {
    setup83();
    await launch();
    await waitFor(() => expect(screen.getByTestId('profile-pending')).toHaveTextContent(/83%/));
    await uploadRcFromMyDocuments();
    await screen.findByTestId('my-documents');
    setVdocs('vdocs_regcertificate', [{ id: 'r-new', vehicle_id: 'v-1' }]); // what the backend now returns
    await fireEvent.press(screen.getByTestId('light-screen-back'));
    await screen.findByTestId('dashboard');
    await waitFor(() => expect(screen.queryByTestId('profile-pending')).toBeNull());
  });

  it('PP-SY-02 a failed save does not raise the percentage', async () => {
    setup83();
    server.use(http.post(STORAGE_UPLOAD, () => HttpResponse.json({ message: 'x' }, { status: 500 })));
    await launch();
    await waitFor(() => expect(screen.getByTestId('profile-pending')).toHaveTextContent(/83%/));
    await uploadRcFromMyDocuments();
    await screen.findByText(/went wrong|couldn.t/i);
    await fireEvent.press(screen.getByTestId('light-screen-back'));
    await fireEvent.press(await screen.findByTestId('light-screen-back'));
    await screen.findByTestId('dashboard');
    await waitFor(() => expect(screen.getByTestId('profile-pending')).toHaveTextContent(/83%/));
  });

  it('PP-SY-03 a refetch on focus that fails (offline) keeps the last value: no false drop, no false rise', async () => {
    setup83();
    await launch();
    await waitFor(() => expect(screen.getByTestId('profile-pending')).toHaveTextContent(/83%/));
    server.use(
      http.get(urls.drivingLicenses, () => HttpResponse.error()),
      http.get(urls.userDetails, () => HttpResponse.error()),
    );
    // Refetch on focus (what returning from any screen does) while the reads fail.
    await fireEvent.press(screen.getByTestId('tile-challans'));
    await screen.findByTestId('coming-soon');
    await fireEvent.press(screen.getByTestId('light-screen-back'));
    await screen.findByTestId('dashboard');
    await act(async () => {
      await new Promise<void>(r => setTimeout(r, 300));
    });
    expect(screen.getByTestId('profile-pending')).toHaveTextContent(/83%/);
  });

  it('PP-SY-04 clearing an item (photo removed elsewhere) brings the banner back after focus', async () => {
    setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 1 });
    resetMyVehicles([vehicleRow('v-1', 'TS09EV2345')]);
    setUserDetails({ avatar_url: 'uid/avatar.png' });
    setVdocs('vdocs_fastag', [{ id: 'f1', vehicle_id: 'v-1' }]);
    await launch();
    await waitFor(() => expect(screen.queryByTestId('profile-pending')).toBeNull());
    await fireEvent.press(screen.getByTestId('tile-challans'));
    await screen.findByTestId('coming-soon');
    setUserDetails({ avatar_url: null });
    await fireEvent.press(screen.getByTestId('light-screen-back'));
    await waitFor(() => expect(screen.getByTestId('profile-pending')).toHaveTextContent(/83%/));
  });
});

/** Waits until the dashboard has loaded (the banner is also hidden WHILE loading), then checks it stays hidden. */
async function expectSettledWithoutBanner() {
  await screen.findByTestId('vehicle-card-v-1');
  await waitFor(() => expect(screen.getByTestId('tile-vehicles')).toHaveTextContent(new RegExp(strings.dashboard.available('1'))));
  await act(async () => {
    await new Promise<void>(r => setTimeout(r, 400));
  });
  expect(screen.queryByTestId('profile-pending')).toBeNull();
}

describe('PP expired documents', () => {
  it('PP-EXP-00 control: the same setup without any vehicle document shows 83%', async () => {
    setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 1 });
    setDrivingLicense({ valid_upto: '2020-01-01' });
    resetMyVehicles([vehicleRow('v-1', 'TS09EV2345')]);
    setUserDetails({ avatar_url: 'uid/avatar.png' });
    await launch();
    await waitFor(() => expect(screen.getByTestId('profile-pending')).toHaveTextContent(/83%/));
  });

  it('PP-EXP-01 GAP: an EXPIRED driving licence still counts as complete (100%, no banner)', async () => {
    setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 1 });
    setDrivingLicense({ valid_upto: '2020-01-01' });
    resetMyVehicles([vehicleRow('v-1', 'TS09EV2345')]);
    setUserDetails({ avatar_url: 'uid/avatar.png' });
    setVdocs('vdocs_fastag', [{ id: 'f1', vehicle_id: 'v-1' }]);
    await launch();
    await expectSettledWithoutBanner();
  });

  it('PP-EXP-02 GAP: a vehicle whose only document is expired still counts (100%, no banner)', async () => {
    setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 1 });
    resetMyVehicles([vehicleRow('v-1', 'TS09EV2345')]);
    setUserDetails({ avatar_url: 'uid/avatar.png' });
    setVdocs('vdocs_insurance', [{ id: 'i1', vehicle_id: 'v-1', insurer: 'X', end_date: '2020-01-15' }]);
    await launch();
    await expectSettledWithoutBanner();
  });
});
