import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { __setBookingDetailScenario } from '@/config/bookingDetail';
import { buildBookingDetailFixture } from '@/mocks/bookingDetailMock';
import { Providers } from '../../../../../../test/render';
import { renderDetails, sectionContent, toggleSection } from '../../../../../../test/bookingDetails';
import { resetSeeds } from '../../../../../../test/renderScreen';
import InvoiceSection from '../InvoiceSection';

afterEach(() => {
  __setBookingDetailScenario(null);
  resetSeeds([]);
});

describe('H. Invoice', () => {
  it('paid: chip, number, issued on, items, Subtotal, Taxes (GST 18%), "Total Paid ₹12,508"; three actions → "Coming soon"', async () => {
    await renderDetails('completed', 'invoice');
    const c = sectionContent('invoice');
    expect(within(c).getByTestId('invoice-status')).toHaveTextContent('Paid');
    expect(within(c).getByTestId('invoice-no')).toHaveTextContent('INV-STR-4217');
    expect(within(c).getByTestId('invoice-issued')).toHaveTextContent(/^Issued on: \d{2} \w{3} \d{4}, 05:12 PM$/);
    expect(c).toHaveTextContent(/Service ItemsService ItemAmount \(₹\)/);
    expect(within(c).getByTestId('invoice-line-s1')).toHaveTextContent('Engine Oil & Filter ChangeEngine oil (5W-30) + Oil filter4,500');
    expect(within(c).getByTestId('invoice-line-s5')).toHaveTextContent('General CheckupFluid levels, battery, lights, etc.500');
    expect(within(c).getByTestId('invoice-subtotal')).toHaveTextContent('Subtotal10,600');
    expect(within(c).getByTestId('invoice-taxes')).toHaveTextContent('Taxes (GST 18%)1,908');
    expect(within(c).getByTestId('invoice-total')).toHaveTextContent('Total Paid₹12,508');
    for (const [id, label] of [['invoice-download', 'Download Invoice'], ['invoice-share', 'Share'], ['invoice-print', 'Print']]) {
      expect(within(c).getByTestId(id)).toHaveTextContent(label);
    }
    await fireEvent.press(within(c).getByTestId('invoice-print'));
    expect(await screen.findByText('Coming soon')).toBeTruthy();
  });

  it('unpaid: amber "Pay on delivery" chip and "Total Payable"', async () => {
    const invoice = buildBookingDetailFixture('completed', 'b').invoice!;
    await render(
      <Providers>
        <InvoiceSection invoice={{ ...invoice, paymentStatus: 'unpaid', paidAt: null }} />
      </Providers>,
    );
    expect(screen.getByTestId('invoice-status')).toHaveTextContent('Pay on delivery');
    expect(screen.getByTestId('invoice-total')).toHaveTextContent('Total Payable₹12,508');
  });

  it('no invoice yet: empty state', async () => {
    await renderDetails('inService');
    await toggleSection('invoice');
    expect(within(sectionContent('invoice')).getByTestId('invoice-empty')).toHaveTextContent('No invoice yet.');
  });
});
