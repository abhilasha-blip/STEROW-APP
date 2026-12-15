/** Step 4 "Booking summary": aligned two-column card that matches the step's other card. */
import { act, screen, within } from '@testing-library/react-native';
import { DeviceEventEmitter, StyleSheet } from 'react-native';
import { openBookService, step1, step2Service, step3 } from '../../../../test/bookingFlow';
import { resetAppState } from '../../../../test/render';
import { SUMMARY_LABEL_WIDTH } from '../components/BookingSummary';

beforeEach(resetAppState);
afterEach(resetAppState);

type Node = ReturnType<typeof screen.getByTestId>;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const ancestors = (node: Node) => {
  const out: Node[] = [];
  for (let n = node.parent; n; n = n.parent) {
    out.push(n as Node);
  }
  return out;
};
const insideScroll = (n: Node) => ancestors(n).some(a => a.type === 'RCTScrollView');

async function toStep4() {
  await openBookService();
  await step1();
  await step2Service();
  await step3();
}

it('card: the step card\'s margin, padding and radius; rows: fixed label column, wrapping left-aligned value, thin dividers', async () => {
  await toStep4();
  const summary = screen.getByTestId('booking-summary');
  const stepCard = ancestors(screen.getByTestId('payment-cod')).find(n => flat(n).borderRadius !== undefined && flat(n).padding === 16)!;
  const { marginTop, padding, borderRadius, marginHorizontal } = flat(stepCard);
  expect(flat(summary)).toMatchObject({ marginTop, padding, borderRadius });
  expect(flat(summary).marginHorizontal).toBe(marginHorizontal);

  const rows = within(summary).getAllByTestId('booking-summary-row');
  expect(rows.length).toBeGreaterThanOrEqual(3); // type, services, subtotal
  rows.forEach((row, i) => {
    const s = flat(row);
    expect(s).toMatchObject({ flexDirection: 'row', paddingVertical: 10 });
    expect(s.borderTopWidth).toBe(i === 0 ? undefined : StyleSheet.hairlineWidth);
    const [label, value] = row.children as Node[];
    expect(flat(label)).toMatchObject({ width: SUMMARY_LABEL_WIDTH, flexShrink: 0 });
    expect(flat(value)).toMatchObject({ flex: 1, minWidth: 0, alignItems: 'flex-start' });
  });
  // No text is cut to a line count: long values wrap inside the value column.
  within(summary)
    .queryAllByText(/.+/)
    .forEach(t => expect(t.props.numberOfLines).toBeUndefined());
});

it('the Cash on delivery text and the estimate note share the same left edge', async () => {
  await toStep4();
  const codInset = flat(screen.getByTestId('payment-cod')).paddingHorizontal;
  const note = flat(screen.getByTestId('slot-estimate-note'));
  expect(note.paddingHorizontal ?? note.paddingLeft).toBe(codInset);
});

it('nothing clipped above Submit, keyboard open or not: the summary scrolls, Submit is pinned outside the scroll', async () => {
  await toStep4();
  for (const open of [false, true]) {
    await act(async () => {
      DeviceEventEmitter.emit(open ? 'keyboardWillShow' : 'keyboardWillHide', {
        endCoordinates: { screenX: 0, screenY: open ? 500 : 844, width: 390, height: open ? 344 : 0 },
        duration: 0,
        easing: 'keyboard',
      });
    });
    expect(insideScroll(screen.getByTestId('booking-summary'))).toBe(true);
    expect(insideScroll(screen.getByTestId('book-slot-next'))).toBe(false);
    expect(ancestors(screen.getByTestId('book-slot-next'))).toContain(screen.getByTestId('book-slot-keyboard-avoiding'));
  }
});
