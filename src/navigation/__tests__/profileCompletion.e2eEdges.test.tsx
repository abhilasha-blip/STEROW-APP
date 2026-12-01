/**
 * "Your Profile info pending" (docs/e2e-test-report.md, PP-*): every reachable value, sync after saving on
 * another screen, a failed save / failed refetch, and expired documents (PP-EXP: they no longer count).
 * Real app tree + MSW; fake data. "GAP" in a name pins behaviour the report flags.
 */
import { http, HttpResponse } from 'msw';
import { AppState } from 'react-native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { getSupabase, __resetSupabaseForTests } from '@/api/supabase';
import { fetchVehicleDocumentExpiries } from '@/api/services/dashboard.service';
import { resolveStartRoute } from '@/api/services/onboardingProgress.service';
import { logger } from '@/utils/logger';
import { __resetCompletionWarningsForTests, COMPLETION_ITEMS, getProfileCompletion } from '@/utils/profileCompletion';
import {
  makeSession,
  resetMyVehicles,
  setCounts,
  setDrivingLicense,
  setOnboardingBackend,
  setUserDetails,
  setVdocs,
  UID,
  vehicleRow,
} from '../../../test/msw/fixtures';
import { requestLog, server } from '../../../test/msw/server';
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
        on(4) ? [{ documentExpiries: [null] }] : [],
      );
      expect(Number.isInteger(percent)).toBe(true);
      expect(percent).toBe(Math.round(((COMPLETION_ITEMS.length - missing.length) / COMPLETION_ITEMS.length) * 100));
      seen.add(percent);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([17, 33, 50, 67, 83, 100]);
  });

  it('PP-V-02 filling items in any order reaches the same value (order-independent)', () => {
    const full = getProfileCompletion({ fullName: 'A', email: 'a@b.co', avatarPath: 'p' }, { dlNumber: 'X', documentPath: 'p' }, [{ documentExpiries: [null] }]);
    const reversed = getProfileCompletion({ avatarPath: 'p', email: 'a@b.co', fullName: 'A' }, { documentPath: 'p', dlNumber: 'X' }, [{ documentExpiries: [] }, { documentExpiries: [null] }]);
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

/*
 * Expired documents (approved change): a document counts only if it exists and its expiry date is not
 * before today (local). Expiring today counts; no expiry counts; unparseable counts with a warning.
 */

/** Local "YYYY-MM-DD", `days` from `base`. */
const day = (days: number, base: Date = new Date()) => {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const NOW = new Date(2026, 5, 15, 12, 0, 0); // 15 Jun 2026, local noon
const USER = { fullName: 'A', email: 'a@b.co', avatarPath: 'p' };
const dlUpto = (validUpto: string | null | undefined) => ({ dlNumber: 'TS0120110012345', documentPath: 'p', validUpto });
const veh = (id: string, ...documentExpiries: (string | null)[]) => ({ id, documentExpiries });

describe('PP-EXP rule (unit)', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    __resetCompletionWarningsForTests();
    warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it('PP-EXP-01 driving licence: valid (tomorrow) counts, expiring TODAY counts, expired YESTERDAY does not', () => {
    const docs = [veh('v-1', null)];
    expect(getProfileCompletion(USER, dlUpto(day(1, NOW)), docs, NOW).percent).toBe(100);
    expect(getProfileCompletion(USER, dlUpto(day(0, NOW)), docs, NOW).percent).toBe(100);
    expect(getProfileCompletion(USER, dlUpto(day(-1, NOW)), docs, NOW)).toEqual({
      percent: 83,
      missing: ['drivingLicence'],
      nextStep: 'Step2DrivingLicence',
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it('PP-EXP-02 no expiry counts (licence without "valid up to"; FASTag has no expiry column)', () => {
    expect(getProfileCompletion(USER, dlUpto(null), [veh('v-1', null)], NOW).percent).toBe(100);
    expect(getProfileCompletion(USER, dlUpto(undefined), [veh('v-1', null)], NOW).percent).toBe(100);
    expect(getProfileCompletion(USER, dlUpto(''), [veh('v-1', null)], NOW).percent).toBe(100);
    expect(warn).not.toHaveBeenCalled();
  });

  it('PP-EXP-03 unparseable / impossible expiry → counts as before, with ONE warning per value (no date in the log)', () => {
    for (const bad of ['not-a-date', '15/06/2020', '2020-02-30', '2020-13-01']) {
      expect(getProfileCompletion(USER, dlUpto(bad), [veh('v-1', bad)], NOW).percent).toBe(100);
      getProfileCompletion(USER, dlUpto(bad), [veh('v-1', bad)], NOW); // a re-render
    }
    expect(warn).toHaveBeenCalledTimes(4);
    expect(warn.mock.calls[0]).toEqual([expect.stringMatching(/unparseable expiry/), { document: 'driving licence', length: 10 }]);
  });

  it('PP-EXP-04 a timestamp expiry is read as its calendar date', () => {
    expect(getProfileCompletion(USER, dlUpto(`${day(0, NOW)}T00:00:00+00:00`), [veh('v-1', null)], NOW).percent).toBe(100);
    expect(getProfileCompletion(USER, dlUpto(`${day(-1, NOW)}T23:59:59Z`), [veh('v-1', null)], NOW).percent).toBe(83);
  });

  it('PP-EXP-05 each vehicle document expired ALONE (its only document) → the vehicle item drops to 83%; any valid one keeps it', () => {
    // At this level a document is its expiry; the per-table column mapping is PP-EXP-10.
    for (const label of ['rc', 'insurance', 'pollution']) {
      const only = getProfileCompletion(USER, dlUpto(null), [veh('v-1', day(-1, NOW))], NOW);
      expect({ label, ...only }).toEqual({ label, percent: 83, missing: ['vehicleDocument'], nextStep: 'Step3Documents', nextVehicleId: 'v-1' });
      const withValid = getProfileCompletion(USER, dlUpto(null), [veh('v-1', day(-1, NOW), day(30, NOW))], NOW);
      expect(withValid.percent).toBe(100);
    }
    // FASTag (no expiry) next to an expired insurance: still counts.
    expect(getProfileCompletion(USER, dlUpto(null), [veh('v-1', day(-1, NOW), null)], NOW).percent).toBe(100);
  });

  it('PP-EXP-06 all expired (licence + every vehicle document) → 67%, "Complete" starts at the licence', () => {
    const r = getProfileCompletion(USER, dlUpto(day(-1, NOW)), [veh('v-1', day(-400, NOW), day(-2, NOW)), veh('v-2', day(-9, NOW))], NOW);
    expect(r).toEqual({ percent: 67, missing: ['drivingLicence', 'vehicleDocument'], nextStep: 'Step2DrivingLicence' });
  });

  it('PP-EXP-07 a mix across vehicles: one valid document on any vehicle is enough; "Complete" picks the expired vehicle', () => {
    expect(getProfileCompletion(USER, dlUpto(null), [veh('v-1', day(-1, NOW)), veh('v-2', day(0, NOW))], NOW).percent).toBe(100);
    // v-1 has nothing, v-2 has only expired documents → 3/3 opens v-2 (its expired cards can be replaced).
    const r = getProfileCompletion(USER, dlUpto(null), [veh('v-1'), veh('v-2', day(-1, NOW))], NOW);
    expect(r).toMatchObject({ percent: 83, nextStep: 'Step3Documents', nextVehicleId: 'v-2' });
    // No document anywhere → no vehicle id (unchanged behaviour: 3/3 picks its default).
    expect(getProfileCompletion(USER, dlUpto(null), [veh('v-1')], NOW)).not.toHaveProperty('nextVehicleId');
  });

  // PP-EXP-08 (timezones and DST) is src/utils/__tests__/profileCompletion.timezones.test.ts: a real TZ needs its own process.

  it('PP-EXP-09 bounds: 2,000 random mixes → always an integer in {17,33,50,67,83,100}, never <0 or >100', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pick = () => [null, day(-1, NOW), day(0, NOW), day(5, NOW), 'garbage'][Math.floor(rnd() * 5)];
    for (let i = 0; i < 2000; i++) {
      const vehicles = Array.from({ length: Math.floor(rnd() * 3) }, (_, k) =>
        veh(`v-${k}`, ...Array.from({ length: Math.floor(rnd() * 4) }, pick)),
      );
      const { percent } = getProfileCompletion(rnd() < 0.5 ? USER : { fullName: 'A' }, rnd() < 0.8 ? dlUpto(pick()) : null, vehicles, NOW);
      expect(Number.isInteger(percent)).toBe(true);
      expect([17, 33, 50, 67, 83, 100]).toContain(percent);
    }
  });
});

describe('PP-EXP data', () => {
  beforeEach(async () => {
    __resetSupabaseForTests();
    await getSupabase().auth.setSession(makeSession());
    requestLog.length = 0;
  });

  it('PP-EXP-10 each table\'s own expiry column is read (RC valid_upto, insurance end_date, PUC validity_expiry_date; FASTag none)', async () => {
    setVdocs('vdocs_regcertificate', [{ id: 'r', vehicle_id: 'v-1', valid_upto: '2030-01-01' }]);
    setVdocs('vdocs_insurance', [{ id: 'i', vehicle_id: 'v-1', end_date: '2020-01-02T00:00:00' }]);
    setVdocs('vdocs_pollution', [{ id: 'p', vehicle_id: 'v-1', validity_expiry_date: null }]);
    setVdocs('vdocs_fastag', [{ id: 'f', vehicle_id: 'v-2' }]);
    const out = await fetchVehicleDocumentExpiries(['v-1', 'v-2', 'v-3']);
    expect(out['v-1'].sort()).toEqual(['2020-01-02', '2030-01-01', null].sort());
    expect(out).toMatchObject({ 'v-2': [null], 'v-3': [] });
    const selects = requestLog.filter(r => r.method === 'GET').map(r => new URL(r.url).searchParams.get('select')).sort();
    expect(selects).toEqual(['vehicle_id', 'vehicle_id,end_date', 'vehicle_id,valid_upto', 'vehicle_id,validity_expiry_date']);
  });
});

/** Everything done; the licence's and the only vehicle document's expiries are the parameters. */
function setupComplete({ dl = null as string | null, insurance = null as string | null } = {}) {
  setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 1 });
  setDrivingLicense({ valid_upto: dl });
  resetMyVehicles([vehicleRow('v-1', 'TS09EV2345')]);
  setUserDetails({ avatar_url: 'uid/avatar.png' });
  setVdocs('vdocs_insurance', [{ id: 'i1', vehicle_id: 'v-1', insurer: 'X', policy_no: 'P1', end_date: insurance }]);
}

describe('PP-EXP app', () => {
  it('PP-EXP-11 expired licence → 83% bar; "Complete" opens 2/3 showing the expired licence above an empty form', async () => {
    setupComplete({ dl: day(-1) });
    await launch();
    await waitFor(() => expect(screen.getByTestId('profile-pending')).toHaveTextContent(/83%/));
    await fireEvent.press(screen.getByTestId('profile-pending'));
    expect(await screen.findByTestId('onboarding-dl')).toBeTruthy();
    expect(await screen.findByTestId('dl-saved')).toBeTruthy();
    expect(screen.getByTestId('dl-number').props.value ?? '').toBe('');
  });

  it('PP-EXP-12 the only vehicle document expired → 83%; "Complete" opens 3/3 on THAT vehicle (not the first) with the existing "expired" hint', async () => {
    setupComplete();
    resetMyVehicles([vehicleRow('v-1', 'TS09EV2345'), vehicleRow('v-2', 'TS09EV9999')]);
    setVdocs('vdocs_insurance', [{ id: 'i2', vehicle_id: 'v-2', insurer: 'X', policy_no: 'P2', end_date: day(-1) }]);
    await launch();
    await waitFor(() => expect(screen.getByTestId('profile-pending')).toHaveTextContent(/83%/));
    await fireEvent.press(screen.getByTestId('profile-pending'));
    expect(await screen.findByTestId('onboarding-documents')).toBeTruthy();
    expect(await screen.findByTestId('document-insurance-expired-hint')).toHaveTextContent(strings.savedDocument.expired);
    expect(screen.getByTestId('document-insurance-upload')).toBeTruthy(); // replaceable
  });

  it('PP-EXP-13 expiring today and valid documents → 100%, no bar', async () => {
    setupComplete({ dl: day(0), insurance: day(0) });
    await launch();
    await expectSettledWithoutBanner();
  });

  it('PP-EXP-14 renewal: replacing the expired RC (My Documents) restores 100% right after the save, no manual refresh', async () => {
    setupComplete();
    setVdocs('vdocs_insurance', []);
    setVdocs('vdocs_regcertificate', [{ id: 'r-old', vehicle_id: 'v-1', valid_upto: day(-3) }]);
    await launch();
    await waitFor(() => expect(screen.getByTestId('profile-pending')).toHaveTextContent(/83%/));
    await uploadRcFromMyDocuments();
    await screen.findByTestId('my-documents');
    setVdocs('vdocs_regcertificate', [{ id: 'r-new', vehicle_id: 'v-1', valid_upto: day(365) }]); // what the backend now returns
    await fireEvent.press(screen.getByTestId('light-screen-back'));
    await screen.findByTestId('dashboard');
    await waitFor(() => expect(screen.queryByTestId('profile-pending')).toBeNull());
  });

  it('PP-EXP-15 gating unchanged: everything expired → still the dashboard (no onboarding redirect), Book Service tile still shown', async () => {
    setupComplete({ dl: day(-30), insurance: day(-30) });
    await launch(); // launch() itself asserts the start route is the dashboard
    await waitFor(() => expect(screen.getByTestId('profile-pending')).toHaveTextContent(/67%/));
    expect(screen.getByTestId('tile-book-service')).toBeTruthy();
    await expect(resolveStartRoute(UID)).resolves.toBe('Dashboard');
  });

  it('PP-EXP-16 GAP (unchanged on purpose): the Documents tile count and the My Documents list still include expired documents', async () => {
    setupComplete({ dl: day(-30), insurance: day(-30) });
    setCounts({ vdocs_insurance: 1 });
    await launch();
    // 1 insurance (expired) + 1 licence (expired) = "2 Available"
    await waitFor(() => expect(screen.getByTestId('tile-documents')).toHaveTextContent(new RegExp(strings.dashboard.available('2'))));
    await fireEvent.press(screen.getByTestId('tile-documents'));
    expect(await screen.findByTestId('my-document-insurance')).toBeTruthy();
    expect(screen.getByTestId('my-document-insurance').props.accessibilityLabel).toMatch(/expired/i);
  });
});

describe('PP-EXP clock (fake timers; kept last)', () => {
  const appStateListeners = () =>
    (AppState.addEventListener as jest.Mock).mock.calls.filter(c => c[0] === 'change').map(c => c[1] as (s: string) => void);

  afterEach(() => jest.useRealTimers());

  /** Launch at 23:59:00 on the day the insurance (the only vehicle document) expires: still 100%. */
  async function launchBeforeMidnight() {
    const base = new Date(2026, 5, 15, 23, 59, 0);
    jest.useFakeTimers({ advanceTimers: true, now: base });
    setupComplete({ insurance: day(0, base) });
    await launch();
    await expectSettledWithoutBanner();
    // A stale cache: from now on every read fails, so only the cached rows + the date can move the value.
    server.use(
      ...['vdocs_regcertificate', 'vdocs_insurance', 'vdocs_pollution', 'vdocs_fastag'].map(t => http.get(urls.table(t), () => HttpResponse.error())),
      http.get(urls.drivingLicenses, () => HttpResponse.error()),
      http.get(urls.userDetails, () => HttpResponse.error()),
    );
  }

  it('PP-EXP-17 the app stays open across midnight → the bar appears (83%) from the cached data, no refetch needed', async () => {
    await launchBeforeMidnight();
    await act(async () => {
      jest.advanceTimersByTime(62_000); // 00:00:02
    });
    await waitFor(() => expect(screen.getByTestId('profile-pending')).toHaveTextContent(/83%/));
  });

  it('PP-EXP-18 back from the background on a later day (AppState "active") → re-checked immediately', async () => {
    await launchBeforeMidnight();
    jest.setSystemTime(new Date(2026, 5, 17, 9, 0, 0)); // the timer hasn't fired yet
    expect(screen.queryByTestId('profile-pending')).toBeNull();
    await act(async () => {
      appStateListeners().forEach(l => l('active'));
    });
    await waitFor(() => expect(screen.getByTestId('profile-pending')).toHaveTextContent(/83%/));
  });

  it('PP-EXP-19 the date changes while on another screen → re-checked on focus when the dashboard is shown again', async () => {
    await launchBeforeMidnight();
    await fireEvent.press(screen.getByTestId('tile-challans'));
    await screen.findByTestId('coming-soon');
    jest.setSystemTime(new Date(2026, 5, 16, 8, 0, 0));
    await fireEvent.press(screen.getByTestId('light-screen-back'));
    await screen.findByTestId('dashboard');
    await waitFor(() => expect(screen.getByTestId('profile-pending')).toHaveTextContent(/83%/));
  });
});
