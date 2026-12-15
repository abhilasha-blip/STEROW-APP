import { isFinishingBooking, isInBookingFlow, isOnFullScreenDetail } from '@/navigation/bookingFlow';

const home = (...routes: { name: string; params?: object }[]) => ({
  name: 'Tabs',
  state: { index: 0, routes: [{ name: 'HomeTab', state: { index: routes.length - 1, routes } }, { name: 'HelpTab' }] },
});

describe('isInBookingFlow (tabs hidden, drawer swipe off)', () => {
  it('true for any focused flow screen, at any depth', () => {
    expect(isInBookingFlow(home({ name: 'Home' }, { name: 'BookService', params: { screen: 'BookSlot' } }))).toBe(true);
    expect(isInBookingFlow(home({ name: 'Home' }, { name: 'BookingSuccess' }))).toBe(true);
    // "Add another vehicle" from step 1 sits on top of the flow.
    expect(isInBookingFlow(home({ name: 'Home' }, { name: 'BookService' }, { name: 'AddVehicle', params: { selectForBooking: true } }))).toBe(true);
  });

  it('false elsewhere: the dashboard, My Bookings, a plain Add Vehicle, another tab', () => {
    expect(isInBookingFlow(home({ name: 'Home' }))).toBe(false);
    expect(isInBookingFlow(home({ name: 'Home' }, { name: 'MyBookings' }))).toBe(false);
    expect(isInBookingFlow(home({ name: 'Home' }, { name: 'AddVehicle' }))).toBe(false);
    expect(isInBookingFlow({ name: 'Tabs', state: { index: 1, routes: [{ name: 'HomeTab' }, { name: 'HelpTab' }] } })).toBe(false);
  });

  it('before the nested state exists: the `{ screen }` params it was opened with', () => {
    expect(isInBookingFlow({ name: 'Tabs', params: { screen: 'HomeTab', params: { screen: 'BookService' } } })).toBe(true);
  });
});

it('isFinishingBooking: only the reset to Congratulations skips the leave confirm', () => {
  expect(isFinishingBooking({ type: 'RESET', payload: { routes: [{ name: 'Home' }, { name: 'BookingSuccess' }] } })).toBe(true);
  expect(isFinishingBooking({ type: 'GO_BACK' })).toBe(false);
  expect(isFinishingBooking({ type: 'RESET', payload: { routes: [{ name: 'Home' }] } })).toBe(false);
});

describe('isOnFullScreenDetail (Booking Details hides the tab bar)', () => {
  const tabs = (tab: string, routes: { name: string }[]) => ({
    name: 'Tabs',
    state: { index: 0, routes: [{ name: tab, state: { index: routes.length - 1, routes } }] },
  });
  it('true on Booking Details in either tab; false on the list or elsewhere', () => {
    expect(isOnFullScreenDetail(tabs('ServicesTab', [{ name: 'MyBookings' }, { name: 'BookingDetails' }]))).toBe(true);
    expect(isOnFullScreenDetail(tabs('HomeTab', [{ name: 'Home' }, { name: 'MyBookings' }, { name: 'BookingDetails' }]))).toBe(true);
    expect(isOnFullScreenDetail(tabs('ServicesTab', [{ name: 'MyBookings' }]))).toBe(false);
    expect(isOnFullScreenDetail(tabs('HomeTab', [{ name: 'Home' }]))).toBe(false);
  });
});
