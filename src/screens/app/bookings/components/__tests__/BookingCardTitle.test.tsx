import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { Providers } from '../../../../../../test/render';
import BookingCardTitle, { CARD_LINES, orderLine, vehicleLine } from '../BookingCardTitle';

const item = { id: 'b1', bookingNo: 'BK-71390C91', vehicleNumber: 'TS09AB1234', vehicleLabel: 'Hyundai Verna 1.6 VTVT SX' };

describe('My Bookings card title', () => {
  it('line 1 "BK-71390C91 · TS09AB1234", line 2 make model variant (in CARD_LINES order)', async () => {
    expect(CARD_LINES).toEqual([orderLine, vehicleLine]);
    await render(<BookingCardTitle item={item} />, { wrapper: Providers });
    expect(screen.getByTestId('booking-b1-line1')).toHaveTextContent('BK-71390C91 · TS09AB1234', { exact: true });
    expect(screen.getByTestId('booking-b1-line2')).toHaveTextContent('Hyundai Verna 1.6 VTVT SX', { exact: true });
  });

  it('missing plate → just the order ID; missing vehicle label → no second line', async () => {
    await render(<BookingCardTitle item={{ ...item, vehicleNumber: null, vehicleLabel: null }} />, { wrapper: Providers });
    expect(screen.getByTestId('booking-b1-line1')).toHaveTextContent('BK-71390C91', { exact: true });
    expect(screen.queryByTestId('booking-b1-line2')).toBeNull();
  });
});
