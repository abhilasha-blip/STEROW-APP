/** Book a Service navigation for tests (msw booking backend; see test/msw/booking.ts). */
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { getSupabase, __resetSupabaseForTests } from '@/api/supabase';
import { strings } from '@/constants/strings';
import { makeSession, resetMyVehicles, setOnboardingBackend, vehicleRow } from './msw/fixtures';
import { renderApp } from './render';

const b = strings.bookService;
export const isDisabled = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true;

export async function openBookService() {
  setOnboardingBackend({ hasDrivingLicense: true, vehicleCount: 2 });
  resetMyVehicles([vehicleRow('v-1', 'TS09EV2345'), vehicleRow('v-2', 'TS09AB1234')]);
  await getSupabase().auth.setSession(makeSession());
  __resetSupabaseForTests();
  await renderApp();
  await fireEvent.press(await screen.findByTestId('tile-book-service'));
  await screen.findByTestId('book-vehicle');
}

export async function step1(vehicle = 'v-1', reading = '1200') {
  await fireEvent.press(await screen.findByTestId(`book-vehicle-${vehicle}`));
  await screen.findByText(b.vehicle.previousReading('1,000'));
  await fireEvent.changeText(screen.getByTestId('book-odometer-input'), reading);
  await waitFor(() => expect(isDisabled('book-vehicle-next')).toBe(false));
  await fireEvent.press(screen.getByTestId('book-vehicle-next'));
  await screen.findByTestId('book-services');
}

/** Step 2 with a custom service (the app offers only "Describe Your Concern" and "Select Service"). */
export async function step2Service(id = 'svc-ac') {
  await fireEvent.press(screen.getByTestId('service-mode-custom'));
  await fireEvent.press(await screen.findByTestId(`service-${id}`));
  await fireEvent.press(screen.getByTestId('book-services-next'));
  await screen.findByTestId('book-centre');
}

export async function step3(branch = 'branch-1') {
  await fireEvent.press(await screen.findByTestId(`centre-${branch}`));
  await fireEvent.press(screen.getByTestId('book-centre-next'));
  await screen.findByTestId('book-slot');
}
