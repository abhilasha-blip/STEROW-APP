/**
 * Phone input lag regression (fast typing). Complements MobileEntryScreen.renders.test.tsx (one awaited
 * keystroke at a time) with a burst: 10 keystrokes delivered back to back in a single act, as the native
 * side does when the JS thread is a beat behind. The value must be exact and nothing but the field may
 * render. Uses a fake test number, never a real one.
 */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { strings } from '@/constants/strings';
import { renderCounts, resetRenderCounts } from '../../../../test/renderCounter';
import { renderApp, resetAppState } from '../../../../test/render';

jest.mock('@/screens/auth/MobileEntryScreen', () =>
  require('../../../../test/renderCounter').tracked('Screen', jest.requireActual('@/screens/auth/MobileEntryScreen')),
);
jest.mock('@/components/AuthBackground', () =>
  require('../../../../test/renderCounter').tracked('AuthBackground', jest.requireActual('@/components/AuthBackground')),
);
jest.mock('@/components/TextField', () =>
  require('../../../../test/renderCounter').tracked('TextField', jest.requireActual('@/components/TextField')),
);

const t = strings.mobileEntry;
const FAKE = '9000000001';

beforeEach(resetAppState);
afterEach(resetAppState);

async function openSignIn() {
  await renderApp();
  await screen.findByText(t.signin.title);
  await act(async () => {
    resetRenderCounts();
  });
}

describe('MobileEntry fast typing', () => {
  it('10 digits in one burst: exact value, zero renders outside the field', async () => {
    await openSignIn();
    const input = screen.getByTestId('phone');
    await act(async () => {
      for (let i = 1; i <= FAKE.length; i++) {
        fireEvent.changeText(input, FAKE.slice(0, i));
      }
    });
    expect(screen.getByTestId('phone')).toHaveDisplayValue(FAKE);
    expect(renderCounts.Screen ?? 0).toBe(0);
    expect(renderCounts.AuthBackground ?? 0).toBe(0);
    expect(renderCounts.TextField ?? 0).toBe(0);
  });

  it('extra digits past the max are dropped by the formatter, not by resetting the field', async () => {
    await openSignIn();
    const input = screen.getByTestId('phone');
    await act(async () => {
      for (const s of ['9', '90', '900', '9000000001', '90000000012', '900000000123']) {
        fireEvent.changeText(input, s);
      }
    });
    expect(screen.getByTestId('phone')).toHaveDisplayValue(FAKE);
    expect(renderCounts.Screen ?? 0).toBe(0);
    // Each over-length keystroke is a correction: at most one field render per correction.
    expect(renderCounts.TextField ?? 0).toBeLessThanOrEqual(2);
  });

  it('backspacing quickly to empty leaves an empty, uncontrolled field', async () => {
    await openSignIn();
    const input = screen.getByTestId('phone');
    await act(async () => {
      for (let i = 1; i <= FAKE.length; i++) {
        fireEvent.changeText(input, FAKE.slice(0, i));
      }
      for (let i = FAKE.length - 1; i >= 0; i--) {
        fireEvent.changeText(input, FAKE.slice(0, i));
      }
    });
    expect(screen.getByTestId('phone')).toHaveDisplayValue('');
    expect(screen.getByTestId('phone').props.value).toBeUndefined();
    expect(renderCounts.Screen ?? 0).toBe(0);
  });

  it('the phone input has the keyboard and autofill props that avoid extra native work', async () => {
    await openSignIn();
    const p = screen.getByTestId('phone').props;
    expect(p.keyboardType).toBe('phone-pad');
    expect(p.maxLength).toBe(10);
    expect(p.textContentType).toBe('telephoneNumber');
    expect(p.autoComplete).toBe('tel');
    expect(p.autoCorrect).toBe(false);
    expect(p.spellCheck).toBe(false);
  });
});
