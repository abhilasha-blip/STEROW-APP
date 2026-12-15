import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { __setBookingDetailScenario } from '@/config/bookingDetail';
import { buildBookingDetailFixture } from '@/mocks/bookingDetailMock';
import { Providers } from '../../../../../../test/render';
import { renderDetails, sectionContent } from '../../../../../../test/bookingDetails';
import { resetSeeds } from '../../../../../../test/renderScreen';
import PickupDropSection from '../PickupDropSection';

afterEach(() => {
  __setBookingDetailScenario(null);
  resetSeeds([]);
});

const show = (node: React.ReactElement) => render(<Providers>{node}</Providers>);

describe('D. Pickup / Drop', () => {
  it('driver on the way: pickup address, driver card (call → "Coming soon"), map preview, ETA and distance', async () => {
    await renderDetails('pickupEnRoute', 'pickupDrop');
    const c = sectionContent('pickupDrop');
    expect(within(c).getByTestId('leg-pickup')).toHaveTextContent(/^Pickup Address/);
    expect(within(c).getByTestId('leg-pickup-address')).toHaveTextContent('Flat 502, Sri Sai Residency, Gachibowli, Hyderabad – 500032');
    expect(within(c).getByTestId('leg-pickup-driver')).toHaveTextContent('RKRamesh KumarDriver');
    const call = within(c).getByTestId('leg-pickup-call');
    expect(call.props.accessibilityLabel).toBe('Call Ramesh Kumar');
    expect(within(c).getByTestId('leg-pickup-map').props.accessibilityLabel).toBe('Route preview to AutoCare Garage');
    expect(within(c).getByTestId('leg-pickup-map-driver')).toHaveTextContent('2.3 km away');
    expect(within(c).getByTestId('leg-pickup-map-destination')).toHaveTextContent('AutoCare Garage');
    expect(within(c).getByTestId('leg-pickup-eta')).toHaveTextContent('Estimated Arrival26 mins');
    expect(within(c).getByTestId('leg-pickup-distance')).toHaveTextContent('Distance10.8 km');
    await fireEvent.press(call);
    expect(await screen.findByText('Coming soon')).toBeTruthy();
  });

  it('pickup en route (design 04): the pickup leg only, its rail running on', async () => {
    await renderDetails('pickupEnRoute', 'pickupDrop');
    const c = sectionContent('pickupDrop');
    expect(within(c).getByTestId('leg-pickup')).toBeTruthy();
    expect(within(c).queryByTestId('leg-drop')).toBeNull();
  });

  it('drop to be confirmed later: the note and "Change drop address" ("Coming soon")', async () => {
    await renderDetails('inService', 'pickupDrop');
    const c = sectionContent('pickupDrop');
    expect(within(c).getByTestId('leg-drop')).toHaveTextContent(/^Drop Address/);
    expect(within(c).getByTestId('leg-drop-address')).toHaveTextContent('Address to be confirmed after service completion');
    await fireEvent.press(within(c).getByTestId('leg-drop-change'));
    expect(await screen.findByText('Coming soon')).toBeTruthy();
  });

  it('requested: pickup without a driver yet; no map', async () => {
    await renderDetails('requested', 'pickupDrop');
    const c = sectionContent('pickupDrop');
    expect(within(c).getByTestId('leg-pickup-driver-pending')).toHaveTextContent('Driver not assigned yet');
    expect(within(c).queryByTestId('leg-pickup-map')).toBeNull();
  });

  it('completed: the drop address is known; no change button', async () => {
    await renderDetails('completed', 'pickupDrop');
    const c = sectionContent('pickupDrop');
    expect(within(c).getByTestId('leg-drop-address')).toHaveTextContent(/Gachibowli, Hyderabad/);
    expect(within(c).queryByTestId('leg-drop-change')).toBeNull();
  });

  it('self drop & collect, pickup only, and the empty state', async () => {
    const pd = buildBookingDetailFixture('pickupEnRoute', 'b').pickupDrop;
    const view = await show(<PickupDropSection pickupDrop={{ ...pd, mode: 'self', pickup: null, drop: null }} />);
    expect(screen.getByTestId('pickup-drop-self')).toHaveTextContent(/^Self drop & collect/);
    await view.rerender(
      <Providers>
        <PickupDropSection pickupDrop={{ ...pd, mode: 'pickup', drop: null }} />
      </Providers>,
    );
    expect(screen.getByTestId('leg-pickup')).toBeTruthy();
    expect(screen.queryByTestId('leg-drop')).toBeNull();
    await view.rerender(
      <Providers>
        <PickupDropSection pickupDrop={null} />
      </Providers>,
    );
    expect(screen.getByTestId('pickup-drop-empty')).toHaveTextContent('No pickup or drop details yet.');
  });
});
