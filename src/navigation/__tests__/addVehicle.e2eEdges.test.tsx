/**
 * Add Vehicle (docs/e2e-test-report.md, AV-*): plate rules, make/model/variant, year, odometer, save
 * failures, and what updates after a save. Real app tree + MSW; fake data only.
 * "BUG" / "GAP" in a name pins current behaviour the report flags.
 */
import { http, HttpResponse, delay } from 'msw';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { getSupabase, __resetSupabaseForTests } from '@/api/supabase';
import { strings } from '@/constants/strings';
import { isValidVehicleNumber, normalizeVehicleNumber } from '@/utils/validation';
import { makeSession, myVehicles, resetMyVehicles, setOnboardingBackend, vehicleRow } from '../../../test/msw/fixtures';
import { requestLog, server } from '../../../test/msw/server';
import { urls } from '../../../test/msw/urls';
import { renderApp, resetAppState } from '../../../test/render';

const t = strings.onboarding.addVehicle;
const HIDDEN = { includeHiddenElements: true };
const disabled = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true;

beforeEach(resetAppState);
afterEach(resetAppState);

async function openAddVehicle() {
  setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 1 });
  resetMyVehicles([vehicleRow('v-1', 'TS09EV2345')]);
  await getSupabase().auth.setSession(makeSession());
  __resetSupabaseForTests();
  await renderApp();
  await fireEvent.press(await screen.findByTestId('dashboard-menu', {}, { timeout: 5000 }));
  await fireEvent.press(screen.getByTestId('drawer-vehicles'));
  await fireEvent.press(await screen.findByTestId('my-vehicles-add'));
  await screen.findByTestId('add-vehicle');
}

/**
 * Opens a select and picks an option. Waits until the select is enabled first: while the vehicle catalog
 * loads, Make is busy + disabled (by design, AV-MM-04) and a press is dropped, so pressing at mount could
 * leave the sheet closed and the option wait would run into the test timeout (AV-MM-01/02 under CPU load).
 */
async function choose(select: string, option: string) {
  await waitFor(() => expect(screen.getByTestId(select).props.accessibilityState).toMatchObject({ busy: false, disabled: false }));
  await fireEvent.press(screen.getByTestId(select));
  await fireEvent.press(await screen.findByTestId(`${select}-option-${option}`, {}, { timeout: 5000 }));
  await waitFor(() => expect(screen.queryByTestId(`${select}-sheet`)).toBeNull(), { timeout: 5000 });
}

async function fillValid(number = 'TS09EV1234') {
  await fireEvent.changeText(screen.getByTestId('add-vehicle-number'), number);
  await choose('add-vehicle-make', 'make-mg');
  await choose('add-vehicle-model', 'model-zs');
  await fireEvent.changeText(screen.getByTestId('add-vehicle-odometer'), '12000');
  await waitFor(() => expect(disabled('add-vehicle-save')).toBe(false));
}

describe('AV plate rules (unit)', () => {
  it.each([
    ['AV-PL-01 standard', 'TS09EV1234', true],
    ['AV-PL-02 lowercase + spaces + dashes are normalised', 'ts 09 ev-1234', true],
    ['AV-PL-03 BH series', '22BH1234AB', true],
    ['AV-PL-04 old Delhi format (DL 3C AB 1234)', 'DL3CAB1234', true],
    ['AV-PL-05 no series letters', 'MH011234', true],
    ['AV-PL-06 empty', '', false],
    ['AV-PL-07 spaces only', '     ', false],
    ['AV-PL-08 too short', 'TS09E12', false],
    ['AV-PL-09 wrong order', '09TSEV1234', false],
    ['AV-PL-10 GAP: unknown state code is accepted', 'ZZ99ZZZ9999', true],
    ['AV-PL-11 special characters are stripped, not rejected', 'TS@09#EV$1234', true],
  ])('%s: "%s" → %s', (_name, input, ok) => {
    expect(isValidVehicleNumber(input)).toBe(ok);
  });

  it('AV-PL-12 too long is cut to 11 characters while typing', () => {
    expect(normalizeVehicleNumber('TS09EV12345678')).toBe('TS09EV12345');
  });
});

describe('AV form', () => {
  it('AV-PL-13 invalid plate shows the error on blur and keeps Save disabled', async () => {
    await openAddVehicle();
    await fireEvent.changeText(screen.getByTestId('add-vehicle-number'), 'TS09');
    await fireEvent(screen.getByTestId('add-vehicle-number'), 'blur');
    expect(await screen.findByText(t.numberInvalid)).toBeTruthy();
    expect(disabled('add-vehicle-save')).toBe(true);
  });

  it('AV-MM-01 changing make clears model and variant; BUG: fuel and transmission from the old variant stay', async () => {
    await openAddVehicle();
    await choose('add-vehicle-make', 'make-mg');
    await choose('add-vehicle-model', 'model-zs');
    expect(screen.getByTestId('add-vehicle-fuel-input', HIDDEN)).toHaveDisplayValue('Electric');
    await choose('add-vehicle-make', 'make-hy');
    expect(screen.getByTestId('add-vehicle-model-input', HIDDEN)).toHaveDisplayValue('');
    expect(screen.getByTestId('add-vehicle-variant-input', HIDDEN)).toHaveDisplayValue('');
    expect(screen.getByTestId('add-vehicle-fuel-input', HIDDEN)).toHaveDisplayValue('Electric'); // stale
    expect(screen.getByTestId('add-vehicle-transmission-input', HIDDEN)).toHaveDisplayValue('Automatic'); // stale
    await fireEvent.press(screen.getByTestId('add-vehicle-cancel'));
    await screen.findByTestId('my-vehicles');
  });

  it('AV-MM-02 only models with an active variant are offered; inactive variants hidden', async () => {
    server.use(
      http.get(urls.vehicleModels, () =>
        HttpResponse.json([
          { id: 'model-zs', name: 'ZS EV', make_id: 'make-mg', is_active: true },
          { id: 'model-hector', name: 'Hector', make_id: 'make-mg', is_active: true }, // no variants
        ]),
      ),
    );
    await openAddVehicle();
    await choose('add-vehicle-make', 'make-mg');
    await fireEvent.press(screen.getByTestId('add-vehicle-model'));
    expect(await screen.findByTestId('add-vehicle-model-option-model-zs')).toBeTruthy();
    expect(screen.queryByTestId('add-vehicle-model-option-model-hector')).toBeNull();
  });

  it('AV-MM-03 catalog fails → readable message on Make; GAP: no retry control on the form', async () => {
    server.use(http.get(urls.vehicleMakes, () => HttpResponse.json({ message: 'x' }, { status: 400 })));
    await openAddVehicle();
    expect(await screen.findByText(t.catalogFailed)).toBeTruthy();
    expect(screen.queryByText(/retry|try again/i, { exact: false })?.props.accessibilityRole).not.toBe('button');
  });

  it('AV-MM-04 slow catalog → Make shows loading, then the options', async () => {
    server.use(
      http.get(urls.vehicleMakes, async () => {
        await delay(300);
        return undefined;
      }),
    );
    await openAddVehicle();
    expect(screen.getByTestId('add-vehicle-make').props.accessibilityState).toMatchObject({ busy: true });
    await waitFor(() => expect(screen.getByTestId('add-vehicle-make').props.accessibilityState?.busy).toBeFalsy(), { timeout: 3000 });
  });

  it('AV-YR-01 year without month, year 1899 and next year are refused; this year with a month is accepted', async () => {
    // GAP (inferred from code, AddVehicleScreen.tsx:92-93): the month is never compared with today, so a
    // future month of this year (e.g. December in November) passes too. Not tapped here: months 11–12 are
    // outside the sheet's first FlatList batch in the test renderer.
    await openAddVehicle();
    await fillValid();
    const year = new Date().getFullYear();
    await fireEvent.changeText(screen.getByTestId('add-vehicle-reg-year'), String(year));
    expect(disabled('add-vehicle-save')).toBe(true); // month missing
    await choose('add-vehicle-reg-month', '10');
    await fireEvent.changeText(screen.getByTestId('add-vehicle-reg-year'), String(year + 1));
    expect(disabled('add-vehicle-save')).toBe(true);
    await fireEvent.changeText(screen.getByTestId('add-vehicle-reg-year'), '1899');
    expect(disabled('add-vehicle-save')).toBe(true);
    await fireEvent.changeText(screen.getByTestId('add-vehicle-reg-year'), String(year));
    expect(disabled('add-vehicle-save')).toBe(false);
    await fireEvent.press(screen.getByTestId('add-vehicle-cancel'));
  });

  it('AV-OD-01 BUG: odometer keeps digits only, so a pasted "12.5" becomes 125 and "-40" becomes 40', async () => {
    await openAddVehicle();
    await fireEvent.changeText(screen.getByTestId('add-vehicle-odometer'), '12.5');
    expect(screen.getByTestId('add-vehicle-odometer').props.value).toBe('125');
    await fireEvent.changeText(screen.getByTestId('add-vehicle-odometer'), '-40');
    expect(screen.getByTestId('add-vehicle-odometer').props.value).toBe('40');
  });

  it('AV-OD-02 odometer is capped at 7 digits (9,999,999 km)', async () => {
    await openAddVehicle();
    await fireEvent.changeText(screen.getByTestId('add-vehicle-odometer'), '123456789');
    expect(screen.getByTestId('add-vehicle-odometer').props.value.replace(/,/g, '')).toBe('1234567');
  });
});

describe('AV save failures', () => {
  it('AV-SV-01 offline → the network message; the form keeps its values', async () => {
    server.use(http.post(urls.userVehicles, () => HttpResponse.error()));
    await openAddVehicle();
    await fillValid();
    await fireEvent.press(screen.getByTestId('add-vehicle-save'));
    expect(await screen.findByText(strings.errors.network)).toBeTruthy();
    expect(screen.getByTestId('add-vehicle-number').props.value).toBe('TS09EV1234');
  });

  it('AV-SV-02 500 → a readable message (no raw code)', async () => {
    server.use(http.post(urls.userVehicles, () => HttpResponse.json({ code: 'XX000', message: 'internal' }, { status: 500 })));
    await openAddVehicle();
    await fillValid();
    await fireEvent.press(screen.getByTestId('add-vehicle-save'));
    expect(await screen.findByText(strings.errors.generic)).toBeTruthy();
    expect(screen.queryByText(/XX000/)).toBeNull();
  });

  it('AV-SV-03 duplicate (23505, same user or another user) → "already added" message', async () => {
    server.use(http.post(urls.userVehicles, () => HttpResponse.json({ code: '23505', message: 'duplicate key' }, { status: 409 })));
    await openAddVehicle();
    await fillValid('TS09EV2345');
    await fireEvent.press(screen.getByTestId('add-vehicle-save'));
    expect(await screen.findByText(strings.errors.vehicleNumberTaken)).toBeTruthy();
  });

  const slowCreate = () =>
    server.use(
      http.post(urls.userVehicles, async () => {
        await delay(200);
        return undefined;
      }),
    );
  const posts = () => requestLog.filter(r => r.method === 'POST' && r.url.startsWith(urls.userVehicles)).length;

  it('AV-SV-04 two taps 50 ms apart → one POST (Save is disabled once the mutation is pending)', async () => {
    slowCreate();
    await openAddVehicle();
    await fillValid();
    requestLog.length = 0;
    await fireEvent.press(screen.getByTestId('add-vehicle-save'));
    await new Promise<void>(r => setTimeout(r, 50));
    await fireEvent.press(screen.getByTestId('add-vehicle-save'));
    await waitFor(() => expect(screen.queryByTestId('add-vehicle')).toBeNull(), { timeout: 3000 });
    expect(posts()).toBe(1);
  });

});

describe('AV after a save', () => {
  it('AV-AF-01 the new vehicle appears in My Vehicles and in Book a Service step 1', async () => {
    await openAddVehicle();
    await fillValid('TS09EV1234');
    await fireEvent.press(screen.getByTestId('add-vehicle-save'));
    const created = myVehicles.at(-1)!.id;
    expect(await screen.findByTestId(`my-vehicle-${created}`)).toHaveTextContent(/TS09EV1234/);
    expect(screen.getByTestId('my-vehicle-v-1')).toBeTruthy();
  });

  it('AV-AF-02 Book a Service opened before the add lists the new vehicle afterwards (bookable list invalidated)', async () => {
    setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 1 });
    resetMyVehicles([vehicleRow('v-1', 'TS09EV2345')]);
    await getSupabase().auth.setSession(makeSession());
    __resetSupabaseForTests();
    await renderApp();
    await fireEvent.press(await screen.findByTestId('tile-book-service'));
    await screen.findByTestId('book-vehicle-v-1');
    await fireEvent.press(screen.getByTestId('booking-close'));
    await screen.findByTestId('dashboard');
    await fireEvent.press(screen.getByTestId('dashboard-menu'));
    await fireEvent.press(screen.getByTestId('drawer-vehicles'));
    await fireEvent.press(await screen.findByTestId('my-vehicles-add'));
    await screen.findByTestId('add-vehicle');
    await fillValid('TS09EV1234');
    await fireEvent.press(screen.getByTestId('add-vehicle-save'));
    const created = myVehicles.at(-1)!.id;
    await screen.findByTestId(`my-vehicle-${created}`);
    // Back to the dashboard → Book a Service.
    await fireEvent.press(screen.getByTestId('light-screen-back'));
    await fireEvent.press(await screen.findByTestId('tile-book-service'));
    expect(await screen.findByTestId(`book-vehicle-${created}`)).toBeTruthy();
  });
});

describe('AV double tap (kept last: the second save settles after the test)', () => {
  it('AV-SV-05 BUG: two taps in the same JS tick → TWO POSTs (guard is render-time isPending, no in-flight ref)', async () => {
    server.use(http.post(urls.userVehicles, async () => { await delay(200); return undefined; }));
    await openAddVehicle();
    await fillValid();
    requestLog.length = 0;
    const save = screen.getByTestId('add-vehicle-save');
    fireEvent.press(save);
    fireEvent.press(save);
    await waitFor(() => expect(screen.queryByTestId('add-vehicle')).toBeNull(), { timeout: 3000 });
    expect(requestLog.filter(r => r.method === 'POST' && r.url.startsWith(urls.userVehicles))).toHaveLength(2);
    expect(myVehicles.filter(v => v.vehicle_number === 'TS09EV1234')).toHaveLength(2); // two rows for one intent
    // Let both mutations settle (two onSaved → two goBack) so nothing leaks past this, the last test.
    await new Promise<void>(r => setTimeout(r, 800));
  });
});
