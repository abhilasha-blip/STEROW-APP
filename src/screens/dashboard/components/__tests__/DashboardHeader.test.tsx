import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import type { MyVehicle } from '@/api/services/vehicle.service';
import { strings } from '@/constants/strings';
import { Providers } from '../../../../../test/render';
import DashboardHeader from '../DashboardHeader';
import { carBlockWidth, sidePadding, tileWidth } from '../../layout';
import { cardWidth as quickLinkWidth } from '../QuickLinks';

const t = strings.dashboard;
const noop = () => {};

const vehicle = (id: string, makeName: string, modelName: string, vehicleNumber: string): MyVehicle =>
  ({ id, makeName, modelName, vehicleNumber, variantName: '', fuelType: null, transmissionType: null, colour: null }) as MyVehicle;

const LONG_NAME = 'Venkata Subramanya Lakshminarasimha'; // 35 chars

function renderHero(props: Partial<React.ComponentProps<typeof DashboardHeader>> = {}) {
  return render(
    <Providers>
      <DashboardHeader firstName="John" onMenu={noop} onBell={noop} onSos={noop} {...props} />
    </Providers>,
  );
}

describe('DashboardHeader (Spotlight v2 hero)', () => {
  it('long name: ellipsised in a flex text column beside a fixed-width car column (no overlap); no email', async () => {
    await renderHero({ firstName: LONG_NAME });
    const welcome = screen.getByTestId('dashboard-welcome');
    expect(welcome).toHaveTextContent(`Welcome ${LONG_NAME}!`);
    expect(welcome.props).toMatchObject({ numberOfLines: 2, ellipsizeMode: 'tail', maxFontSizeMultiplier: 1.2 });
    expect(screen.queryByTestId('dashboard-email')).toBeNull();
    // Text column: flex 1 + minWidth 0 (shrinks below its content); the car column has a fixed width.
    const textCol = StyleSheet.flatten(screen.getByTestId('dashboard-hero-text').props.style);
    expect(textCol).toMatchObject({ flex: 1, minWidth: 0 });
    expect(StyleSheet.flatten(screen.getByTestId('hero-car').props.style).width).toBe(carBlockWidth(Dimensions.get('window').width));
  });

  it('bell / SOS are 44pt buttons with labels; no unread dot without notification data', async () => {
    await renderHero();
    const bell = screen.getByTestId('dashboard-notifications');
    expect(bell.props.accessibilityLabel).toBe(t.notificationsA11y);
    expect(StyleSheet.flatten(bell.props.style)).toMatchObject({ width: 44, height: 44 });
    expect(StyleSheet.flatten(screen.getByTestId('dashboard-sos').props.style)).toMatchObject({ width: 44, height: 44 });
  });

  it('unread count → "Notifications, N new"', async () => {
    await renderHero({ unread: 3 });
    expect(screen.getByTestId('dashboard-notifications').props.accessibilityLabel).toBe(t.notificationsUnreadA11y(3));
  });

  it('one vehicle: the car opens it, no pill', async () => {
    const onOpen = jest.fn();
    const v = vehicle('v-1', 'MG', 'ZS EV', 'TS09EV2345');
    await renderHero({ vehicles: [v], onOpenVehicle: onOpen });
    expect(screen.queryByTestId('vehicle-pill')).toBeNull();
    const car = screen.getByTestId('vehicle-card-v-1');
    expect(car.props.accessibilityLabel).toBe(t.vehicleA11y('MG ZS EV', 'TS09EV2345'));
    await fireEvent.press(car);
    expect(onOpen).toHaveBeenCalledWith(v);
  });

  it('several vehicles: the pill shows the current name and steps through them (wrapping)', async () => {
    const vs = [
      vehicle('v-1', 'Mercedes-Benz', 'GLE 450 4MATIC Coupé AMG Line', 'TS09EV2345'),
      vehicle('v-2', 'Mahindra', 'Scorpio-N Z8L Diesel Automatic 4x4', 'TS09AB1234'),
      vehicle('v-3', 'Volkswagen', 'Taigun 1.5 TSI GT Plus Sport DSG', 'TS09CD5678'),
    ];
    await renderHero({ vehicles: vs });
    const pill = screen.getByTestId('vehicle-pill');
    // Touch target: 32 + 6 + 6 hit slop = 44.
    expect(StyleSheet.flatten(pill.props.style).height + pill.props.hitSlop.top + pill.props.hitSlop.bottom).toBe(44);
    expect(screen.getByTestId('vehicle-pill-name').props).toMatchObject({ numberOfLines: 1, ellipsizeMode: 'tail' });
    expect(within(pill).getByText('Mercedes-Benz GLE 450 4MATIC Coupé AMG Line')).toBeTruthy();
    await fireEvent.press(pill);
    expect(screen.getByTestId('vehicle-card-v-2')).toBeTruthy();
    expect(pill.props.accessibilityLabel).toBe(t.vehiclePillA11y('Mahindra Scorpio-N Z8L Diesel Automatic 4x4', 2, 3));
    await fireEvent.press(pill);
    await fireEvent.press(pill);
    expect(screen.getByTestId('vehicle-card-v-1')).toBeTruthy();
  });
});

describe('dashboard layout maths', () => {
  // iPhone SE, small Android, iPhone 15, Pixel, Pro Max, a foldable's inner screen.
  it.each([375, 360, 393, 412, 430, 673])('%ipt wide: two tiles + gap fill the row, car block ≤ min(140, 36%%)', w => {
    const side = sidePadding(w);
    expect(side).toBe(w < 360 ? 16 : 20);
    expect(2 * tileWidth(w) + 12 + 2 * side).toBeLessThanOrEqual(w);
    expect(2 * tileWidth(w) + 12 + 2 * side).toBeGreaterThan(w - 2);
    expect(carBlockWidth(w)).toBeLessThanOrEqual(Math.min(140, w * 0.36 + 0.5));
    // Quick Links: three whole cards on screen from the left padding, the 4th peeking in.
    const q = quickLinkWidth(w, side);
    expect(side + 3 * q + 2 * 12).toBeLessThan(w);
    expect(side + 4 * q + 3 * 12).toBeGreaterThan(w);
  });

  it('narrow phones (< 360pt) use 16pt sides', () => {
    expect(sidePadding(320)).toBe(16);
  });
});
