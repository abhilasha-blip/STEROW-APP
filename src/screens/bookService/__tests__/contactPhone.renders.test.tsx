/**
 * Regression test for the step 4 "Contact number" lag: typing a digit must not re-render the step (date
 * and slot chips, the mode / payment rows, both address blocks, the layout's KeyboardAvoidingView +
 * ScrollView). Only the phone field may render, and only when it has to correct what was typed.
 * React's <Profiler> records every commit of the step while typing.
 */
import React from 'react';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderCounts, resetRenderCounts } from '../../../../test/renderCounter';
import { openBookService, step1, step2Service, step3 } from '../../../../test/bookingFlow';
import { resetAppState } from '../../../../test/render';
import { strings } from '@/constants/strings';
import { useBookingWizardStore } from '@/store/bookingWizardStore';

type Commit = { phase: string; actualDuration: number };
const commits: Commit[] = [];

jest.mock('@/screens/bookService/SlotPickupScreen', () => {
  const actual = jest.requireActual('@/screens/bookService/SlotPickupScreen');
  const Tracked = require('../../../../test/renderCounter').tracked('Screen', actual).default;
  const { Profiler: P } = require('react');
  const Wrapped = (props: object) => (
    <P id="Step4" onRender={(_id: string, phase: string, actualDuration: number) => commits.push({ phase, actualDuration })}>
      <Tracked {...props} />
    </P>
  );
  return { __esModule: true, ...actual, default: Wrapped };
});
jest.mock('@/screens/bookService/components/BookingLayout', () =>
  require('../../../../test/renderCounter').tracked('BookingLayout', jest.requireActual('@/screens/bookService/components/BookingLayout')),
);
jest.mock('@/screens/bookService/components/AddressFields', () =>
  require('../../../../test/renderCounter').tracked('AddressFields', jest.requireActual('@/screens/bookService/components/AddressFields')),
);
jest.mock('@/components/TextField', () =>
  require('../../../../test/renderCounter').tracked('TextField', jest.requireActual('@/components/TextField')),
);

beforeEach(resetAppState);
afterEach(resetAppState);

async function goToStep4() {
  await openBookService();
  await step1();
  await step2Service();
  await step3();
  // Start from an empty contact number (step 4 pre-fills the user's own).
  await fireEvent.changeText(screen.getByTestId('pickup-phone'), '');
}

async function typeDigits(testID: string, digits: string) {
  await act(async () => {
    resetRenderCounts();
    commits.length = 0;
  });
  /** Step 4 commits caused by each keystroke. */
  const perKey: number[] = [];
  for (let i = 1; i <= digits.length; i++) {
    const before = commits.length;
    await fireEvent.changeText(screen.getByTestId(testID), digits.slice(0, i));
    perKey.push(commits.length - before);
  }
  return { counts: { ...renderCounts }, commits: [...commits], perKey };
}

describe('Step 4 contact number typing performance', () => {
  it('digits 1–9 commit nothing; the 10th re-renders the step once (Submit becomes valid), never the address blocks', async () => {
    await goToStep4();
    const { counts, commits: c, perKey } = await typeDigits('pickup-phone', '9876543210');
    const total = c.reduce((s, x) => s + x.actualDuration, 0);
    (globalThis as unknown as { process: { stdout: { write: (s: string) => void } } }).process.stdout.write(`[perf] step 4 contact number, 10 keystrokes: ${JSON.stringify(counts)}; Step4 commits=${c.length} perKeystroke=${perKey.join(',')}, actualDuration=${total.toFixed(1)}ms\n`);
    // Keystroke 1 may cost one empty commit: BufferedTextField's state updater returns the same state and
    // React bails out after rendering only that component (no children; actualDuration 0). Then nothing.
    expect(perKey[0]).toBeLessThanOrEqual(1);
    expect(perKey.slice(1, 9)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    // The 10th digit makes the number valid: one step render to enable Submit ("validate at 10 digits").
    expect(counts.Screen ?? 0).toBe(1);
    expect(counts.AddressFields ?? 0).toBe(0);
    expect(counts.TextField ?? 0).toBe(0);
    expect(useBookingWizardStore.getState().pickup.phone).toBe('9876543210');
    expect(screen.getByTestId('pickup-phone')).toHaveDisplayValue('9876543210');
  });

  it('the store gets the number only at 10 digits and on blur; the error shows on blur, not while typing', async () => {
    await goToStep4();
    const field = () => screen.getByTestId('pickup-phone');
    await fireEvent.changeText(field(), '98765');
    expect(useBookingWizardStore.getState().pickup.phone).toBe('');
    expect(screen.queryByText(strings.bookService.slot.phoneInvalid)).toBeNull();
    await fireEvent(field(), 'blur');
    expect(useBookingWizardStore.getState().pickup.phone).toBe('98765');
    expect(screen.getByText(strings.bookService.slot.phoneInvalid)).toBeTruthy();
    await fireEvent.changeText(field(), '9876543210');
    expect(useBookingWizardStore.getState().pickup.phone).toBe('9876543210');
    expect(screen.queryByText(strings.bookService.slot.phoneInvalid)).toBeNull();
    // A valid number edited back to 9 digits no longer counts (Submit can't send a stale number).
    await fireEvent.changeText(field(), '987654321');
    expect(useBookingWizardStore.getState().pickup.phone).toBe('987654321');
    // Letters / "+" from the phone pad are dropped.
    await fireEvent.changeText(field(), '+91 98765-4321');
    expect(field()).toHaveDisplayValue('9198765432');
  });

  it('phone-pad keyboard, autofill hints, 10-digit cap', async () => {
    await goToStep4();
    const input = screen.getByTestId('pickup-phone');
    expect(input.props).toMatchObject({ keyboardType: 'phone-pad', textContentType: 'telephoneNumber', autoComplete: 'tel', maxLength: 10 });
  });
});
