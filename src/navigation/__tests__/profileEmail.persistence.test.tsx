/**
 * Bug B reproduction: "After I fill in Email and come back to Profile, the email is gone."
 * Real app tree (RootNavigator → drawer → My Profile), network mocked with MSW. The user_details mock is
 * STATEFUL here (a PATCH changes what the next GET returns), unlike the shared handler.
 */
import { http, HttpResponse } from 'msw';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { getSupabase, __resetSupabaseForTests } from '@/api/supabase';
import { strings } from '@/constants/strings';
import {
  makeSession,
  resetMyVehicles,
  resetUserDetails,
  setOnboardingBackend,
  setUserDetails,
  setVdocs,
  userDetailsOverrides,
  userDetailsRow,
  vehicleRow,
} from '../../../test/msw/fixtures';
import { requestLog, server } from '../../../test/msw/server';
import { urls } from '../../../test/msw/urls';
import { renderApp, resetAppState } from '../../../test/render';

const PLACEHOLDER = '9999999999@phone.local';
const NEW_EMAIL = 'ravi@example.com';

beforeEach(() => {
  resetAppState();
  resetUserDetails();
});
afterEach(() => {
  resetAppState();
  resetUserDetails();
});

/** Phone sign-up: user_details.email is the placeholder; licence, photo and a valid vehicle document are done. */
function seedFiveOfSix() {
  setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 1 });
  resetMyVehicles([vehicleRow('v-1', 'TS09EV2345')]);
  setVdocs('vdocs_insurance', [{ id: 'i1', vehicle_id: 'v-1', insurer: 'ICICI Lombard', end_date: '2099-01-15' }]);
  setUserDetails({ email: PLACEHOLDER, avatar_url: 'uid/1-avatar.png' });
}

/**
 * PATCH user_details: `persist` = the backend keeps the new values; otherwise it answers 200 with the row
 * (RLS allowed it) but the stored email stays the placeholder, as a sync-from-auth trigger would do.
 */
function patchBackend(persist: boolean) {
  server.use(
    http.patch(urls.userDetails, async ({ request }) => {
      const body = (await request.clone().json()) as Record<string, unknown>;
      requestLog.push({ method: 'PATCH', url: request.url, body } as never);
      if (persist) {
        setUserDetails(body);
      } else {
        setUserDetails({ ...body, email: PLACEHOLDER });
      }
      const row = { ...userDetailsRow, ...userDetailsOverrides };
      return HttpResponse.json([{ id: row.id, email: row.email, full_name: row.full_name, avatar_url: row.avatar_url }]);
    }),
  );
}

async function openProfile() {
  await fireEvent.press(await screen.findByTestId('dashboard-menu'));
  await fireEvent.press(screen.getByTestId('drawer-profile'));
  await screen.findByTestId('my-profile');
}

async function saveEmail(value: string) {
  await fireEvent.press(await screen.findByTestId('my-profile-contact-edit'));
  await fireEvent.changeText(await screen.findByTestId('my-profile-edit-input'), value);
  await fireEvent.press(screen.getByTestId('my-profile-edit-save'));
}

async function start() {
  seedFiveOfSix();
  await getSupabase().auth.setSession(makeSession());
  __resetSupabaseForTests();
  await renderApp();
}

describe('My Profile email (bug B)', () => {
  it('fill email → Save → leave → return: the email is shown and the percentage goes 83% → 100%', async () => {
    patchBackend(true);
    await start();
    expect(await screen.findByTestId('profile-pending')).toHaveTextContent(/83%/);
    await openProfile();
    await waitFor(() => expect(screen.getByTestId('my-profile-completion')).toHaveTextContent(/83% Completed/));
    expect(screen.getByTestId('my-profile-email')).toHaveTextContent(new RegExp(strings.myProfile.add));

    await saveEmail(`  ${NEW_EMAIL} `);
    expect(await screen.findByText(strings.myProfile.saved)).toBeTruthy();
    expect(requestLog.find(r => r.method === 'PATCH')?.body).toEqual({ email: NEW_EMAIL });

    await fireEvent.press(screen.getByTestId('light-screen-back'));
    await screen.findByTestId('dashboard-menu');
    // Dashboard: 6/6, so the "Your profile is pending" banner is gone.
    await waitFor(() => expect(screen.queryByTestId('profile-pending')).toBeNull());
    await openProfile();
    await waitFor(() => expect(screen.getByTestId('my-profile-email')).toHaveTextContent(new RegExp(NEW_EMAIL)));
    await waitFor(() => expect(screen.getByTestId('my-profile-completion')).toHaveTextContent(/100% Completed/));
  });

  it('the backend accepts the PATCH but keeps the old email: a specific error, never "Saved"', async () => {
    patchBackend(false);
    await start();
    await openProfile();
    await waitFor(() => expect(screen.getByTestId('my-profile-completion')).toHaveTextContent(/83% Completed/));

    await saveEmail(NEW_EMAIL);
    expect(await screen.findByText(strings.errors.emailNotSaved)).toBeTruthy();
    expect(screen.queryByText(strings.myProfile.saved)).toBeNull();
    // The sheet stays open with what was typed, so the user can retry.
    expect(screen.getByTestId('my-profile-edit-input').props.value).toBe(NEW_EMAIL);
  });

  it('RLS denies the PATCH (0 rows): a specific error, never "Saved"', async () => {
    server.use(http.patch(urls.userDetails, () => HttpResponse.json([])));
    await start();
    await openProfile();
    await saveEmail(NEW_EMAIL);
    expect(await screen.findByText(strings.errors.profileNotSaved)).toBeTruthy();
    expect(screen.queryByText(strings.myProfile.saved)).toBeNull();
  });
});
