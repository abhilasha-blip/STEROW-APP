import { Alert } from 'react-native';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { __setBookingDetailScenario } from '@/config/bookingDetail';
import { renderDetails, sectionContent, toggleSection } from '../../../../../../test/bookingDetails';
import { resetSeeds } from '../../../../../../test/renderScreen';

afterEach(() => {
  __setBookingDetailScenario(null);
  resetSeeds([]);
  jest.restoreAllMocks();
});

const c = () => sectionContent('estimations');
const expectTotals = (subtotal: string, tax: string, total: string) => {
  expect(within(c()).getByTestId('estimation-subtotal')).toHaveTextContent(`Subtotal₹ ${subtotal}`);
  expect(within(c()).getByTestId('estimation-tax')).toHaveTextContent(`Tax (18% GST)₹ ${tax}`);
  expect(within(c()).getByTestId('estimation-total')).toHaveTextContent(`Total Estimated Amount₹ ${total}`);
};
/** Alert.alert stand-in that taps the button labelled `choice`. */
const answerAlert = (choice: 'Cancel' | 'Remove') =>
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => buttons?.find(b => b.text === choice)?.onPress?.());

describe('C. Estimations (design 10)', () => {
  it('estimate sent: 7 lines each with Save for later + Remove, the totals, Add, Saved for Later (2), Accept / Revise', async () => {
    await renderDetails('estimateSent', 'estimations');
    expect(c()).toHaveTextContent(/Services \/ ItemsAmount \(₹\)/);
    expect(within(c()).getByTestId('estimation-line-e-p1')).toHaveTextContent('Engine Oil & Filter Change₹ 1,800');
    expect(within(c()).getByTestId('estimation-line-e-p5')).toHaveTextContent('General Health Check (40 point)₹ 0');
    expect(within(c()).getByTestId('estimation-line-e-labour')).toHaveTextContent('Labour Charges₹ 1,200');
    expect(within(c()).getByTestId('estimation-line-e-parts')).toHaveTextContent('Spare Parts (Estimated)₹ 2,750');
    expectTotals('7,300', '1,314', '8,614');
    expect(within(c()).getAllByLabelText(/^Save .* for later$/)).toHaveLength(7);
    expect(within(c()).getAllByLabelText(/^Remove /)).toHaveLength(7);
    expect(within(c()).getByLabelText('Save Labour Charges for later')).toBeTruthy();
    expect(within(c()).getByLabelText('Remove Spare Parts (Estimated)')).toBeTruthy();
    expect(within(c()).getByTestId('estimation-saved-toggle')).toHaveTextContent('Saved for Later (2)');
    expect(within(c()).getByTestId('estimation-saved-toggle').props.accessibilityState).toMatchObject({ expanded: true });
    expect(within(c()).getByTestId('estimation-saved-e-wheel')).toHaveTextContent('Wheel Alignment & BalancingAdd');
    expect(within(c()).getByLabelText('Add Battery Health Check back to the estimate')).toBeTruthy();
    expect(within(c()).getByTestId('estimation-accept')).toHaveTextContent('Accept Estimation');
    expect(within(c()).getByTestId('estimation-revise')).toHaveTextContent('Revise Estimation');
    await fireEvent.press(within(c()).getByTestId('estimation-accept'));
    expect(await screen.findByText('Coming soon')).toBeTruthy();
  });

  it('bookmark: the line moves to Saved for Later (3) and the totals recompute at once', async () => {
    await renderDetails('estimateSent', 'estimations');
    await fireEvent.press(within(c()).getByLabelText('Save Engine Oil & Filter Change for later'));
    expect(within(c()).queryByTestId('estimation-line-e-p1')).toBeNull();
    expect(within(c()).getByTestId('estimation-saved-toggle')).toHaveTextContent('Saved for Later (3)');
    expect(within(c()).getByTestId('estimation-saved-e-p1')).toHaveTextContent('Engine Oil & Filter ChangeAdd');
    expectTotals('5,500', '990', '6,490');
  });

  it('trash: asks "Remove this item from the estimate?"; Cancel keeps it, Remove drops it and recomputes', async () => {
    await renderDetails('estimateSent', 'estimations');
    const cancel = answerAlert('Cancel');
    await fireEvent.press(within(c()).getByLabelText('Remove Spare Parts (Estimated)'));
    expect(cancel).toHaveBeenCalledWith('Remove this item from the estimate?', 'Spare Parts (Estimated)', expect.any(Array));
    expect(within(c()).getByTestId('estimation-line-e-parts')).toBeTruthy();
    expectTotals('7,300', '1,314', '8,614');
    answerAlert('Remove');
    await fireEvent.press(within(c()).getByLabelText('Remove Spare Parts (Estimated)'));
    expect(within(c()).queryByTestId('estimation-line-e-parts')).toBeNull();
    expect(within(c()).queryByTestId('estimation-saved-e-parts')).toBeNull(); // removed, not saved
    expectTotals('4,550', '819', '5,369');
  });

  it('+ Add moves a saved line back above Labour; the block hides at 0; the chevron collapses it', async () => {
    await renderDetails('estimateSent', 'estimations');
    await fireEvent.press(within(c()).getByTestId('estimation-saved-toggle'));
    expect(within(c()).queryByTestId('estimation-saved-e-wheel')).toBeNull();
    expect(within(c()).getByTestId('estimation-saved-toggle').props.accessibilityState).toMatchObject({ expanded: false });
    await fireEvent.press(within(c()).getByTestId('estimation-saved-toggle'));
    await fireEvent.press(within(c()).getByTestId('estimation-restore-e-wheel'));
    expectTotals('8,900', '1,602', '10,502');
    const order = within(c())
      .getAllByTestId(/^estimation-line-/)
      .map(n => n.props.testID);
    expect(order.slice(-3)).toEqual(['estimation-line-e-wheel', 'estimation-line-e-labour', 'estimation-line-e-parts']);
    await fireEvent.press(within(c()).getByTestId('estimation-restore-e-battery'));
    expect(within(c()).queryByTestId('estimation-saved')).toBeNull();
    expectTotals('9,200', '1,656', '10,856');
  });

  it('edits survive collapsing and reopening the Estimations section', async () => {
    await renderDetails('estimateSent', 'estimations');
    await fireEvent.press(within(c()).getByLabelText('Save AC Filter Cleaning for later'));
    await toggleSection('estimations');
    await toggleSection('estimations');
    expect(within(c()).queryByTestId('estimation-line-e-p3')).toBeNull();
    expectTotals('6,700', '1,206', '7,906');
  });

  it('every line saved / removed: "No items in the estimate." and ₹ 0 totals', async () => {
    await renderDetails('estimateSent', 'estimations');
    answerAlert('Remove');
    for (const id of ['e-p1', 'e-p2', 'e-p3', 'e-p4', 'e-p5', 'e-labour']) {
      await fireEvent.press(within(c()).getByTestId(`estimation-save-${id}`));
    }
    await fireEvent.press(within(c()).getByTestId('estimation-remove-e-parts'));
    expect(within(c()).getByTestId('estimation-table-empty')).toHaveTextContent('No items in the estimate.');
    expectTotals('0', '0', '0');
  });

  it('accepted: read-only (no bookmark, trash, Add, Accept or Revise), an "Estimate accepted" chip', async () => {
    await renderDetails('inService', 'estimations');
    expect(within(c()).getByTestId('estimation-total')).toHaveTextContent(/₹ 8,614$/);
    expect(within(c()).queryAllByLabelText(/^Save .* for later$|^Remove /)).toHaveLength(0);
    for (const id of ['estimation-add', 'estimation-accept', 'estimation-revise', 'estimation-saved']) {
      expect(within(c()).queryByTestId(id)).toBeNull();
    }
    expect(within(c()).getByTestId('estimation-status')).toHaveTextContent('Estimate accepted');
  });

  it('no estimate yet (Requested): empty state with the helper', async () => {
    await renderDetails('requested');
    await toggleSection('estimations');
    expect(within(sectionContent('estimations')).getByTestId('estimation-empty')).toHaveTextContent('No estimate yet.Available once a technician is assigned.');
  });
});
