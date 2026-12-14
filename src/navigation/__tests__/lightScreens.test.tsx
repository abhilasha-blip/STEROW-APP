import { StyleSheet } from 'react-native';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { getSupabase, __resetSupabaseForTests } from '@/api/supabase';
import { strings } from '@/constants/strings';
import {
  makeSession,
  resetMyVehicles,
  setOnboardingBackend,
  setDrivingLicense,
  setShareRows,
  setVdocs,
  vehicleRow,
} from '../../../test/msw/fixtures';
import { requestLog } from '../../../test/msw/server';
import { urls } from '../../../test/msw/urls';
import { renderApp, resetAppState } from '../../../test/render';

beforeEach(resetAppState);

type Node = { props: { children?: unknown }; children: unknown[] };
/** Host nodes in document (screen) order. */
const preorder = (node: Node): unknown[] => [
  node,
  ...(node.children as unknown[]).flatMap(c => (typeof c === 'string' ? [] : preorder(c as Node))),
];
/** All text under a node, joined (to compare a card before and after a change). */
const textOf = (node: { props: { children?: unknown }; children: unknown[] }): string =>
  (node.children as unknown[]).map(c => (typeof c === 'string' ? c : textOf(c as typeof node))).join('');
afterEach(resetAppState);

/** Signed in, onboarding done, two vehicles; then a drawer row. */
async function openFromDrawer(row: string) {
  setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 2 });
  resetMyVehicles([vehicleRow('v-1', 'TS09EV2345'), vehicleRow('v-2', 'TS09AB1234')]);
  await getSupabase().auth.setSession(makeSession());
  __resetSupabaseForTests();
  await renderApp();
  await fireEvent.press(await screen.findByTestId('dashboard-menu'));
  await fireEvent.press(screen.getByTestId(`drawer-${row}`));
}

describe('My Documents', () => {
  it('the first vehicle + its documents with status pills; Change switches the vehicle', async () => {
    const soon = new Date();
    soon.setDate(soon.getDate() + 10);
    const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setVdocs('vdocs_insurance', [{ id: 'i1', vehicle_id: 'v-1', insurer: 'ICICI Lombard', end_date: '2099-01-15' }]);
    setVdocs('vdocs_pollution', [{ id: 'p1', vehicle_id: 'v-1', validity_expiry_date: iso(soon) }]);
    setVdocs('vdocs_regcertificate', [{ id: 'r1', vehicle_id: 'v-1', valid_upto: '2020-03-20' }]);
    setVdocs('vdocs_fastag', [{ id: 'f1', vehicle_id: 'v-2', fastag_id: 'FT1' }]);
    await openFromDrawer('documents');
    expect(await screen.findByTestId('my-documents-vehicle')).toHaveTextContent(/TS09EV2345/);
    const insurance = await screen.findByTestId('my-document-insurance');
    expect(insurance).toHaveTextContent(/ICICI Lombard • Expires: 15\/01\/2099/);
    expect(screen.getByTestId('my-document-insurance-status')).toHaveTextContent(strings.myDocuments.active);
    expect(screen.getByTestId('my-document-pollution-status')).toHaveTextContent(strings.myDocuments.expiringSoon);
    expect(screen.getByTestId('my-document-rc-status')).toHaveTextContent(strings.myDocuments.expired);
    // The licence is per user: its own card (not in the vehicle's list), Active → no upload.
    expect(screen.queryByTestId('my-document-drivingLicence')).toBeNull();
    const licence = await screen.findByTestId('my-documents-licence-row');
    expect(licence).toHaveTextContent(new RegExp(strings.myDocuments.names.drivingLicence));
    expect(screen.getByTestId('my-documents-licence-row-status')).toHaveTextContent(strings.myDocuments.active);
    expect(screen.queryByTestId('my-documents-licence-upload')).toBeNull();
    const licenceText = textOf(licence);

    // "Change" + a drop-down chevron: one tappable row, at least 44pt high.
    const change = screen.getByTestId('my-documents-change');
    expect(within(change).getByTestId('my-documents-change-chevron')).toBeTruthy();
    expect(change).toHaveTextContent(strings.myDocuments.change);
    expect(StyleSheet.flatten(change.props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(change.props.accessibilityLabel).toBe(strings.myDocuments.changeA11y);
    await fireEvent.press(change);
    await fireEvent.press(await screen.findByTestId('my-documents-picker-option-v-2'));
    await waitFor(() => expect(screen.getByTestId('my-documents-vehicle')).toHaveTextContent(/TS09AB1234/));
    expect(await screen.findByTestId('my-document-fastag')).toBeTruthy();
    expect(screen.queryByTestId('my-document-insurance')).toBeNull();
    // Another vehicle: the licence card is unchanged.
    expect(textOf(screen.getByTestId('my-documents-licence-row'))).toBe(licenceText);
  });

  it('the licence card sits above "Document List"; Expired → "Upload new licence" opens Driving Licence', async () => {
    setDrivingLicense({ valid_upto: '2020-01-14' });
    await openFromDrawer('documents');
    await screen.findByTestId('my-documents-licence-row');
    expect(screen.getByTestId('my-documents-licence-row-status')).toHaveTextContent(strings.myDocuments.expired);
    // Order on screen: the licence card, then the "Document List" heading.
    const nodes = preorder(screen.root as unknown as Node);
    expect(nodes.indexOf(screen.getByTestId('my-documents-licence'))).toBeLessThan(
      nodes.indexOf(screen.getByText(strings.myDocuments.documentList)),
    );
    await fireEvent.press(screen.getByTestId('my-documents-licence-upload'));
    expect(await screen.findByTestId('dl-edit')).toBeTruthy();
  });

  it('Expiring soon licence: no upload (only an Expired one can be replaced)', async () => {
    const soon = new Date();
    soon.setDate(soon.getDate() + 5);
    setDrivingLicense({ valid_upto: soon.toISOString().slice(0, 10) });
    await openFromDrawer('documents');
    await screen.findByTestId('my-documents-licence-row');
    expect(screen.getByTestId('my-documents-licence-row-status')).toHaveTextContent(strings.myDocuments.expiringSoon);
    expect(screen.queryByTestId('my-documents-licence-upload')).toBeNull();
  });

  it('"Upload documents" → the document cards → Save adds them to the selected vehicle', async () => {
    await openFromDrawer('documents');
    await fireEvent.press(await screen.findByTestId('my-documents-upload'));
    await screen.findByTestId('upload-documents');
    expect(screen.getByTestId('upload-documents-save').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('document-fastag-manual'));
    await fireEvent.changeText(await screen.findByTestId('document-fastag-details-fastagId'), 'ft-1');
    await fireEvent.press(screen.getByTestId('document-fastag-details-save'));
    await screen.findByTestId('document-fastag-added');
    requestLog.length = 0;
    await fireEvent.press(screen.getByTestId('upload-documents-save'));
    expect(await screen.findByTestId('my-documents')).toBeTruthy();
    expect(requestLog.find(r => r.method === 'POST' && r.url.startsWith(urls.table('vdocs_fastag')))?.body).toMatchObject({
      vehicle_id: 'v-1',
      fastag_id: 'FT-1',
    });
  });

  it('RC "Add Manually" opens the full RC form (not the one-field sheet); Save sends its fields', async () => {
    await openFromDrawer('documents');
    await fireEvent.press(await screen.findByTestId('my-documents-upload'));
    await screen.findByTestId('upload-documents');
    await fireEvent.press(screen.getByTestId('document-rc-manual'));
    await screen.findByTestId('rc-details');
    expect(screen.queryByTestId('document-rc-details-registrationNumber')).toBeNull();
    expect(screen.getByTestId('rc-details-registration').props.value).toBe('TS09EV2345');
    for (const id of ['reg-date', 'valid-upto', 'address', 'body-type', 'fuel', 'chassis', 'engine', 'colour', 'seating', 'gross-weight', 'unladen-weight']) {
      expect(screen.getByTestId(`rc-details-${id}`)).toBeTruthy();
    }
    await waitFor(() => expect(screen.getByTestId('rc-details-next').props.accessibilityState).toMatchObject({ disabled: false }));
    await fireEvent.changeText(screen.getByTestId('rc-details-engine'), 'en9');
    await fireEvent.changeText(screen.getByTestId('rc-details-seating'), '5');
    await fireEvent.press(screen.getByTestId('rc-details-next'));
    await screen.findByTestId('document-rc-added');
    requestLog.length = 0;
    await fireEvent.press(screen.getByTestId('upload-documents-save'));
    expect(await screen.findByTestId('my-documents')).toBeTruthy();
    expect(requestLog.find(r => r.method === 'POST' && r.url.startsWith(urls.table('vdocs_regcertificate')))?.body).toMatchObject({
      vehicle_id: 'v-1',
      registration_number: 'TS09EV2345',
      engine_number: 'EN9',
      seating_capacity: 5,
    });
  });
});

describe('My Profile', () => {
  it('shows name, email (unverified), mobile (verified), completion; DOB / emergency are "Add"', async () => {
    await openFromDrawer('profile');
    await screen.findByTestId('my-profile');
    await waitFor(() => expect(screen.getByTestId('my-profile-name')).toHaveTextContent(/Test User/));
    expect(screen.getByTestId('my-profile-email')).toHaveTextContent(/test-user@sterow\.test/);
    expect(screen.getByLabelText(strings.myProfile.unverifiedA11y)).toBeTruthy();
    expect(screen.getByTestId('my-profile-mobile')).toHaveTextContent(/\+91 99999 99999/);
    expect(screen.getByTestId('my-profile-dob')).toHaveTextContent(new RegExp(strings.myProfile.add));
    expect(screen.getByTestId('my-profile-emergency')).toHaveTextContent(new RegExp(strings.myProfile.add));
    // Same getProfileCompletion as the dashboard: name, email, mobile, licence = 4/6 (no photo / vehicle doc).
    await waitFor(() => expect(screen.getByTestId('my-profile-completion')).toHaveTextContent(/67% Completed/));
    await fireEvent.press(screen.getByTestId('my-profile-dob'));
    expect(await screen.findByText(strings.myProfile.pendingBackend)).toBeTruthy();
  });

  it('Edit (personal) → name → PATCH user_details.full_name', async () => {
    await openFromDrawer('profile');
    await fireEvent.press(await screen.findByTestId('my-profile-personal-edit'));
    const input = await screen.findByTestId('my-profile-edit-input');
    await fireEvent.changeText(input, '  Ravi   Kumar ');
    requestLog.length = 0;
    await fireEvent.press(screen.getByTestId('my-profile-edit-save'));
    expect(await screen.findByText(strings.myProfile.saved)).toBeTruthy();
    expect(requestLog.find(r => r.method === 'PATCH')?.body).toEqual({ full_name: 'Ravi Kumar' });
  });
});

describe('Share Access and My Vehicles', () => {
  it('Share Access: one card per person from vehicle_shares (verified, role, Call, vehicle chips) + the button', async () => {
    setShareRows([
      { id: 's1', vehicle_id: 'v-1', member_user_id: 'u-2', member_phone: '9000000001', member_name: 'Asha Rao', member_role: 'driver', status: 'active' },
      { id: 's2', vehicle_id: 'v-2', member_user_id: 'u-2', member_phone: '9000000001', member_name: 'Asha Rao', member_role: 'driver', status: 'active' },
      { id: 's3', vehicle_id: 'v-2', member_user_id: null, member_phone: '9000000002', member_name: 'Dev Rao', member_role: 'family', status: 'pending' },
    ]);
    await openFromDrawer('share');
    const card = await screen.findByTestId('person-s1');
    expect(card).toHaveTextContent(/Asha Rao/);
    expect(within(card).getByText(strings.shareAccess.verified)).toBeTruthy();
    expect(within(card).getByText(strings.shareAccess.roles.driver)).toBeTruthy();
    await waitFor(() => expect(within(card).getByText('TS09EV2345')).toBeTruthy());
    expect(within(card).getByText('TS09AB1234')).toBeTruthy();
    expect(screen.getByTestId('person-s1-call')).toBeTruthy();
    const pending = screen.getByTestId('person-s3');
    expect(pending).toHaveTextContent(new RegExp(strings.shareAccess.roles.family));
    expect(within(pending).queryByText(strings.shareAccess.verified)).toBeNull();
    expect(screen.queryByTestId('share-access-empty')).toBeNull();
    expect(screen.getByTestId('share-access-cta')).toHaveTextContent(strings.shareAccess.cta);
  });

  it('Share Access with no shares: empty state + the button', async () => {
    await openFromDrawer('share');
    expect(await screen.findByTestId('share-access-empty')).toHaveTextContent(new RegExp(strings.shareAccess.emptyTitle));
    expect(screen.queryByText(/Rajesh|Priya/)).toBeNull();
    expect(screen.getByTestId('share-access-cta')).toBeTruthy();
  });

  it('My Vehicles: the vehicle cards + "Add vehicle"', async () => {
    await openFromDrawer('vehicles');
    expect(await screen.findByTestId('my-vehicle-v-1')).toHaveTextContent(/MG ZS EV/);
    expect(screen.getByTestId('my-vehicle-v-2')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('my-vehicles-add'));
    expect(await screen.findByTestId('add-vehicle')).toBeTruthy();
  });
});
