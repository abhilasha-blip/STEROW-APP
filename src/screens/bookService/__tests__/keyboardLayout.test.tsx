import { act, fireEvent, screen } from '@testing-library/react-native';
import { DeviceEventEmitter, Keyboard, StyleSheet } from 'react-native';
import { isDisabled, openBookService, step1, step2Service, step3 } from '../../../../test/bookingFlow';
import { resetAppState } from '../../../../test/render';

beforeEach(resetAppState);
afterEach(resetAppState);

type Node = ReturnType<typeof screen.getByTestId>;
const ancestors = (node: Node) => {
  const out: Node[] = [];
  for (let n = node.parent; n; n = n.parent) {
    out.push(n as Node);
  }
  return out;
};
const isScroll = (n: Node) => n.type === 'RCTScrollView';
const insideScroll = (node: Node) => ancestors(node).some(isScroll);
/** The step's scroll area: the scroll view around its content. */
const stepScroll = (contentId: string) => ancestors(screen.getByTestId(contentId)).find(isScroll)!;
const footerOf = (stepId: string) => screen.getByTestId(`${stepId}-footer`);
/** The footer sits in the screen's KeyboardAvoidingView (iOS padding), so it moves up with the keyboard. */
const inKeyboardAvoiding = (stepId: string, node: Node) => ancestors(node).includes(screen.getByTestId(`${stepId}-keyboard-avoiding`));

/** iOS keyboard events, as the native side sends them. */
function keyboard(open: boolean) {
  const event = { endCoordinates: { screenX: 0, screenY: open ? 500 : 844, width: 390, height: open ? 344 : 0 }, duration: 0, easing: 'keyboard' };
  return act(async () => {
    DeviceEventEmitter.emit(open ? 'keyboardWillShow' : 'keyboardWillHide', event);
  });
}

describe('Book a Service: keyboard-safe layout (fixed header, scrolling list, pinned footer)', () => {
  it('step 3: title + search are pinned above the list; Next/Back stay in the footer, above the keyboard', async () => {
    await openBookService();
    await step1();
    await step2Service();
    await screen.findByTestId('centre-branch-1');
    const search = screen.getByTestId('centre-search');
    // The search box is not inside the scrolling list, so it can't scroll away when the keyboard opens.
    expect(insideScroll(search)).toBe(false);
    expect(insideScroll(screen.getByTestId('centre-fixed-top'))).toBe(false);
    expect(insideScroll(screen.getByTestId('centre-branch-1'))).toBe(true);
    // The list: taps go through with the keyboard up; dragging hides it.
    const scroll = stepScroll('centre-branch-1');
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    expect(scroll.props.keyboardDismissMode).toBe('on-drag');
    // Footer: outside the scroll, inside the padding KeyboardAvoidingView (moves up with the keyboard).
    const footer = footerOf('book-centre');
    expect(insideScroll(footer)).toBe(false);
    expect(inKeyboardAvoiding('book-centre', footer)).toBe(true);
    expect(ancestors(screen.getByTestId('book-centre-next'))).toContain(footer);

    // Keyboard open + typing: the search stays, the list filters, Next stays in the footer; a centre can
    // be chosen with the keyboard up.
    await act(async () => search.props.onFocus?.({}));
    await keyboard(true);
    await fireEvent.changeText(search, 'kondapur');
    expect(screen.getByTestId('centre-search').props.value).toBe('kondapur');
    expect(ancestors(screen.getByTestId('book-centre-next'))).toContain(footerOf('book-centre'));
    // The home-indicator padding goes while the keyboard is up (the footer sits right on it).
    expect(StyleSheet.flatten(footerOf('book-centre').props.style).paddingBottom).not.toBeGreaterThan(16);
    await fireEvent.press(screen.getByTestId('centre-branch-1'));
    expect(isDisabled('book-centre-next')).toBe(false);
    await keyboard(false);
    expect(Keyboard.isVisible()).toBe(false);
  });

  it.each([
    ['step 1 (odometer)', 'book-vehicle', 'book-odometer-input'],
    ['step 2 (concern)', 'book-services', 'concern-input'],
    ['step 4 (address, phone)', 'book-slot', 'pickup-text'],
  ] as const)('%s: the same pattern (input scrolls, footer pinned outside the scroll)', async (_label, stepId, inputId) => {
    await openBookService();
    if (stepId === 'book-vehicle') {
      await fireEvent.press(await screen.findByTestId('book-vehicle-v-1'));
    } else {
      await step1();
    }
    if (stepId === 'book-slot') {
      await step2Service();
      await step3();
    }
    const input = await screen.findByTestId(inputId);
    expect(insideScroll(input)).toBe(true);
    const scroll = stepScroll(inputId);
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    expect(scroll.props.keyboardDismissMode).toBe('on-drag');
    const footer = footerOf(stepId);
    expect(insideScroll(footer)).toBe(false);
    expect(inKeyboardAvoiding(stepId, footer)).toBe(true);
    expect(ancestors(screen.getByTestId(`${stepId}-next`))).toContain(footer);
  });
});
