import { fireEvent, screen, within } from '@testing-library/react-native';
import { __setBookingDetailScenario } from '@/config/bookingDetail';
import { renderDetails, sectionContent, toggleSection } from '../../../../../../test/bookingDetails';
import { resetSeeds } from '../../../../../../test/renderScreen';

afterEach(() => {
  __setBookingDetailScenario(null);
  resetSeeds([]);
});

describe('C. Estimations', () => {
  it('estimate sent: table, Subtotal, Tax (18% GST), total band; Add, Accept and Revise show "Coming soon"', async () => {
    await renderDetails('estimateSent', 'estimations');
    const c = sectionContent('estimations');
    expect(c).toHaveTextContent(/Services \/ ItemsAmount \(₹\)/);
    expect(within(c).getByTestId('estimation-line-e-p1')).toHaveTextContent('Engine Oil & Filter Change₹ 1,800');
    expect(within(c).getByTestId('estimation-line-e-p5')).toHaveTextContent('General Health Check (40 point)₹ 0');
    expect(within(c).getByTestId('estimation-line-e-labour')).toHaveTextContent('Labour Charges₹ 1,200');
    expect(within(c).getByTestId('estimation-line-e-parts')).toHaveTextContent('Spare Parts (Estimated)₹ 2,750');
    expect(within(c).getByTestId('estimation-subtotal')).toHaveTextContent('Subtotal₹ 7,300');
    expect(within(c).getByTestId('estimation-tax')).toHaveTextContent('Tax (18% GST)₹ 1,314');
    expect(within(c).getByTestId('estimation-total')).toHaveTextContent('Total Estimated Amount₹ 8,614');
    // Read-only for the customer: no per-row trash.
    expect(within(c).queryAllByLabelText(/^Remove /)).toHaveLength(0);
    for (const id of ['estimation-add', 'estimation-accept', 'estimation-revise']) {
      expect(within(c).getByTestId(id)).toBeTruthy();
    }
    expect(within(c).getByTestId('estimation-accept')).toHaveTextContent('Accept Estimation');
    expect(within(c).getByTestId('estimation-revise')).toHaveTextContent('Revise Estimation');
    await fireEvent.press(within(c).getByTestId('estimation-accept'));
    expect(await screen.findByText('Coming soon')).toBeTruthy();
  });

  it('accepted: the same table, no action buttons, an "Estimate accepted" chip', async () => {
    await renderDetails('inService', 'estimations');
    const c = sectionContent('estimations');
    expect(within(c).getByTestId('estimation-total')).toHaveTextContent(/₹ 8,614$/);
    for (const id of ['estimation-add', 'estimation-accept', 'estimation-revise']) {
      expect(within(c).queryByTestId(id)).toBeNull();
    }
    expect(within(c).getByTestId('estimation-status')).toHaveTextContent('Estimate accepted');
  });

  it('no estimate yet (Requested): empty state with the helper', async () => {
    await renderDetails('requested');
    await toggleSection('estimations');
    expect(within(sectionContent('estimations')).getByTestId('estimation-empty')).toHaveTextContent('No estimate yet.Available once a technician is assigned.');
  });
});
