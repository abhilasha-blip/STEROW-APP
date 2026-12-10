import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { http, HttpResponse } from 'msw';
import * as env from '@/config/env';
import { strings } from '@/constants/strings';
import { DISPLAY_OTP, DISPLAY_OTP_RESENT, otpRequestData } from '../../../../test/msw/fixtures';
import { requestLog, server } from '../../../../test/msw/server';
import { urls } from '../../../../test/msw/urls';
import { goToVerify, sendOtpButton } from '../../../../test/flows';
import { renderApp, resetAppState } from '../../../../test/render';

/**
 * "Test OTP: 123456" on Verify OTP: shown only when SHOW_TEST_OTP is on AND the OTP request returned
 * a non-empty displayOtp. Every reply comes from msw; no live backend.
 */
const t = strings.verifyOtp;
/** Verify bodies sent while holdVerify() is on. */
let heldVerifies: Record<string, unknown>[] = [];

/** Each OTP request answers with the next code of `codes` (the last one repeats). */
function otpRequestReturns(...codes: (string | undefined)[]) {
  let n = 0;
  server.use(
    http.post(urls.otpRequest, () => {
      const displayOtp = codes[Math.min(n, codes.length - 1)];
      n += 1;
      return HttpResponse.json({
        data: { ...otpRequestData, requestId: `req-${n}`, isNewUser: false, ...(displayOtp !== undefined && { displayOtp }) },
      });
    }),
  );
}

function setShowTestOtp(on: boolean) {
  const real = env.getEnv();
  jest.spyOn(env, 'getEnv').mockReturnValue({ ...real, SHOW_TEST_OTP: on });
}

/** Holds every verify call open so the filled boxes can be asserted before the screen moves on. */
function holdVerify() {
  server.use(
    http.post(urls.otpVerify, async ({ request }) => {
      heldVerifies.push((await request.json()) as Record<string, unknown>);
      return new Promise<never>(() => {});
    }),
  );
}

function skipCooldown() {
  const realNow = Date.now.bind(Date);
  jest.spyOn(Date, 'now').mockImplementation(() => realNow() + 31_000);
}

beforeEach(() => {
  resetAppState();
  requestLog.length = 0;
  heldVerifies = [];
});
afterEach(() => {
  jest.restoreAllMocks();
  resetAppState();
});

async function goToSignupVerify() {
  await renderApp();
  await screen.findByText(strings.mobileEntry.signin.title);
  await fireEvent.press(screen.getByTestId('switch-mode'));
  await fireEvent.changeText(screen.getByTestId('full-name'), 'Asha Rao');
  await fireEvent.changeText(screen.getByTestId('phone'), '9876543210');
  await fireEvent.press(sendOtpButton());
  await screen.findByText(t.title);
}

describe('VerifyOtp test OTP box', () => {
  it('is on by default in dev builds (jest runs with __DEV__)', () => {
    expect(env.getEnv().SHOW_TEST_OTP).toBe(true);
  });

  it('Login: flag on + displayOtp → "Test OTP: …" above the boxes', async () => {
    otpRequestReturns(DISPLAY_OTP);
    setShowTestOtp(true);
    await renderApp();
    await goToVerify();
    expect(screen.getByTestId('test-otp')).toHaveTextContent(t.testOtp(DISPLAY_OTP));
    expect(screen.getByText(`Test OTP: ${DISPLAY_OTP}`)).toBeTruthy();
  });

  it('Signup: flag on + displayOtp → the box is shown too', async () => {
    otpRequestReturns(DISPLAY_OTP);
    setShowTestOtp(true);
    await goToSignupVerify();
    expect(screen.getByTestId('test-otp')).toHaveTextContent(t.testOtp(DISPLAY_OTP));
  });

  it('flag off → hidden even when displayOtp is returned', async () => {
    otpRequestReturns(DISPLAY_OTP);
    setShowTestOtp(false);
    await renderApp();
    await goToVerify();
    expect(screen.queryByTestId('test-otp')).toBeNull();
    expect(screen.queryByText(new RegExp(DISPLAY_OTP))).toBeNull();
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['blank', '   '],
  ])('displayOtp %s → hidden (flag on)', async (_n, code) => {
    otpRequestReturns(code);
    setShowTestOtp(true);
    await renderApp();
    await goToVerify();
    expect(screen.queryByTestId('test-otp')).toBeNull();
    expect(screen.queryByText(/Test OTP/)).toBeNull();
  });

  it('tap → fills the boxes (and auto-submits, like typing the code)', async () => {
    otpRequestReturns(DISPLAY_OTP);
    setShowTestOtp(true);
    holdVerify();
    await renderApp();
    await goToVerify();
    expect(screen.getByTestId('otp-input').props.value).toBe('');
    await fireEvent.press(screen.getByTestId('test-otp'));
    expect(screen.getByTestId('otp-input').props.value).toBe(DISPLAY_OTP);
    expect(screen.getByLabelText(`Digit 1, ${DISPLAY_OTP[0]}`)).toBeTruthy();
    expect(screen.getByLabelText(`Digit 6, ${DISPLAY_OTP[5]}`)).toBeTruthy();
    await waitFor(() => expect(heldVerifies).toEqual([{ requestId: 'req-1', otp: DISPLAY_OTP, purpose: 'signin' }]));
  });

  it('Resend → the box shows the new code; tapping fills the new one', async () => {
    otpRequestReturns(DISPLAY_OTP, DISPLAY_OTP_RESENT);
    setShowTestOtp(true);
    holdVerify();
    await renderApp();
    await goToVerify();
    expect(screen.getByTestId('test-otp')).toHaveTextContent(t.testOtp(DISPLAY_OTP));
    skipCooldown();
    await fireEvent.press(await screen.findByTestId('resend', {}, { timeout: 3000 }));
    expect(await screen.findByText(t.resent)).toBeTruthy();
    expect(screen.getByTestId('test-otp')).toHaveTextContent(t.testOtp(DISPLAY_OTP_RESENT));
    expect(screen.queryByText(t.testOtp(DISPLAY_OTP))).toBeNull();
    await fireEvent.press(screen.getByTestId('test-otp'));
    expect(screen.getByTestId('otp-input').props.value).toBe(DISPLAY_OTP_RESENT);
    await waitFor(() => expect(heldVerifies.at(-1)).toMatchObject({ requestId: 'req-2', otp: DISPLAY_OTP_RESENT }));
  });

  it('Resend without displayOtp → the box goes away', async () => {
    otpRequestReturns(DISPLAY_OTP, undefined);
    setShowTestOtp(true);
    await renderApp();
    await goToVerify();
    expect(screen.getByTestId('test-otp')).toBeTruthy();
    skipCooldown();
    await fireEvent.press(await screen.findByTestId('resend', {}, { timeout: 3000 }));
    await screen.findByText(t.resent);
    expect(screen.queryByTestId('test-otp')).toBeNull();
  });
});
