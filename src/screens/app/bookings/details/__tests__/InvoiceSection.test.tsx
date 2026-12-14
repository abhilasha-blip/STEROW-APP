import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { __setBookingDetailScenario, __setInvoicePaymentMethod } from '@/config/bookingDetail';
import { buildBookingDetailFixture } from '@/mocks/bookingDetailMock';
import { Providers } from '../../../../../../test/render';
import { renderDetails, sectionContent, toggleSection } from '../../../../../../test/bookingDetails';
import { resetSeeds } from '../../../../../../test/renderScreen';
import InvoiceSection from '../InvoiceSection';

afterEach(() => {
  __setBookingDetailScenario(null);
  __setInvoicePaymentMethod(null);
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

  it('unpaid (design 11): red "Unpaid" chip, "Total Amount", Pay Online preselected with its reward line; no Download / Share / Print', async () => {
    await renderDetails('invoiceUnpaid', 'invoice');
    const c = sectionContent('invoice');
    expect(within(c).getByTestId('invoice-status')).toHaveTextContent('Unpaid');
    expect(within(c).getByTestId('invoice-total')).toHaveTextContent('Total Amount₹12,508');
    for (const id of ['invoice-download', 'invoice-share', 'invoice-print']) {
      expect(within(c).queryByTestId(id)).toBeNull();
    }
    expect(within(c).getByTestId('invoice-methods').props.accessibilityLabel).toBe('Payment method');
    const online = within(c).getByTestId('invoice-pay-online');
    const center = within(c).getByTestId('invoice-pay-center');
    expect(online.props.accessibilityState).toMatchObject({ checked: true });
    expect(center.props.accessibilityState).toMatchObject({ checked: false });
    expect(online.props.accessibilityLabel).toBe('Pay Online. Gain 120 reward points on online payment');
    expect(within(c).getByTestId('invoice-reward')).toHaveTextContent(/Gain 120 reward points on online payment/);
    expect(within(c).getByTestId('invoice-pay-online-check')).toBeTruthy();
    expect(center).toHaveTextContent('Pay at Center');
    expect(within(c).queryByTestId('invoice-upload')).toBeNull();
  });

  it('Pay at Center (design 12): selected, the upload zone appears ("Coming soon"); back to Pay Online hides it', async () => {
    await renderDetails('invoiceUnpaid', 'invoice');
    const c = sectionContent('invoice');
    await fireEvent.press(within(c).getByTestId('invoice-pay-center'));
    expect(within(c).getByTestId('invoice-pay-center').props.accessibilityState).toMatchObject({ checked: true });
    expect(within(c).getByTestId('invoice-pay-online').props.accessibilityState).toMatchObject({ checked: false });
    expect(within(c).getByTestId('invoice-pay-center-check')).toBeTruthy();
    const upload = within(c).getByTestId('invoice-upload');
    expect(upload).toHaveTextContent('Upload Transaction ImagePNG, JPEG (Max 10 MB)');
    expect(upload.props.accessibilityLabel).toBe('Upload Transaction Image');
    await fireEvent.press(upload);
    expect(await screen.findByText('Coming soon')).toBeTruthy();
    await fireEvent.press(within(c).getByTestId('invoice-pay-online'));
    expect(within(c).queryByTestId('invoice-upload')).toBeNull();
  });

  it('no reward points known: Pay Online without the reward line; the QA preselect opens on Pay at Center', async () => {
    const invoice = buildBookingDetailFixture('invoiceUnpaid', 'b').invoice!;
    __setInvoicePaymentMethod('center');
    await render(
      <Providers>
        <InvoiceSection invoice={{ ...invoice, rewardPointsOnline: null }} />
      </Providers>,
    );
    expect(screen.queryByTestId('invoice-reward')).toBeNull();
    expect(screen.getByTestId('invoice-pay-online').props.accessibilityLabel).toBe('Pay Online');
    expect(screen.getByTestId('invoice-pay-center').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('invoice-upload')).toBeTruthy();
  });

  it('no invoice yet: empty state', async () => {
    await renderDetails('inService');
    await toggleSection('invoice');
    expect(within(sectionContent('invoice')).getByTestId('invoice-empty')).toHaveTextContent('No invoice yet.');
  });
});
