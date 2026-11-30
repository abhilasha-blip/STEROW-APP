import React from 'react';
import { Linking, NativeModules } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { strings } from '@/constants/strings';
import { classifyVoiceError } from '@/hooks/useVoiceInput';
import { CONCERN_AUDIO_UPLOAD, storeConcernAudio } from '@/services/concernVoice';
import ConcernPanel from '@/screens/bookService/components/ConcernPanel';
import { __resetBookingWizardForTests, useBookingWizardStore } from '@/store/bookingWizardStore';
import { Providers } from '../../../../test/render';

/** A fake @react-native-voice/voice: the panel offers Speak only when the native module is linked. */
const mockVoice = {
  start: jest.fn(() => Promise.resolve()),
  stop: jest.fn(() => Promise.resolve()),
  destroy: jest.fn(() => Promise.resolve()),
  removeAllListeners: jest.fn(),
  isAvailable: jest.fn(() => Promise.resolve(true)),
  onSpeechResults: undefined as undefined | ((e: { value?: string[] }) => void),
  onSpeechPartialResults: undefined as undefined | ((e: { value?: string[] }) => void),
  onSpeechEnd: undefined as undefined | (() => void),
  onSpeechError: undefined as undefined | ((e: unknown) => void),
};
jest.mock('@react-native-voice/voice', () => ({ __esModule: true, default: mockVoice }));

const t = strings.bookService.service;

beforeAll(() => {
  NativeModules.Voice = {};
});
afterAll(() => {
  delete NativeModules.Voice;
});
beforeEach(() => {
  __resetBookingWizardForTests();
  jest.clearAllMocks();
});

const renderPanel = () =>
  render(
    <Providers>
      <ConcernPanel />
    </Providers>,
  );

it('Speak → speech to text into the editable box (after what was typed), counted, stored as a voice concern', async () => {
  await renderPanel();
  await fireEvent.changeText(screen.getByTestId('concern-input'), 'Brakes squeak.');
  await act(async () => fireEvent.press(screen.getByTestId('concern-speak')));
  expect(mockVoice.start).toHaveBeenCalledWith('en-IN');
  expect(screen.getByTestId('concern-speak')).toHaveTextContent(t.listening);
  await act(async () => mockVoice.onSpeechPartialResults?.({ value: ['AC not'] }));
  await act(async () => mockVoice.onSpeechResults?.({ value: ['AC not cooling'] }));
  expect(screen.getByTestId('concern-input').props.value).toBe('Brakes squeak. AC not cooling');
  expect(screen.getByTestId('concern-counter')).toHaveTextContent('29/500');
  expect(useBookingWizardStore.getState()).toMatchObject({ concernText: 'Brakes squeak. AC not cooling', inputMethod: 'voice' });
  // Still editable afterwards.
  await fireEvent.changeText(screen.getByTestId('concern-input'), 'AC not cooling at idle');
  expect(useBookingWizardStore.getState().concernText).toBe('AC not cooling at idle');
});

it('speech / microphone permission denied → the Settings message; typing still works', async () => {
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
  await renderPanel();
  await act(async () => fireEvent.press(screen.getByTestId('concern-speak')));
  await act(async () => mockVoice.onSpeechError?.({ error: { message: 'User denied access to speech recognition' } }));
  expect(screen.getByTestId('concern-voice-denied')).toHaveTextContent(t.voiceDenied, { exact: false });
  expect(screen.getByTestId('concern-speak')).toHaveTextContent(t.speak);
  await fireEvent.press(screen.getByTestId('concern-voice-settings'));
  expect(openSettings).toHaveBeenCalled();
  await fireEvent.changeText(screen.getByTestId('concern-input'), 'Typed instead');
  expect(useBookingWizardStore.getState().concernText).toBe('Typed instead');
  openSettings.mockRestore();
});

it('nothing recognised → "try again" message, cleared by the next Speak', async () => {
  await renderPanel();
  await act(async () => fireEvent.press(screen.getByTestId('concern-speak')));
  await act(async () => mockVoice.onSpeechError?.({ error: { code: 'recognition_fail', message: '1110/No speech detected' } }));
  expect(screen.getByTestId('concern-voice-failed')).toHaveTextContent(t.voiceFailed);
  await act(async () => fireEvent.press(screen.getByTestId('concern-speak')));
  expect(screen.queryByTestId('concern-voice-failed')).toBeNull();
});

describe('Speak errors', () => {
  it('permission: speech denied / not authorised / restricted, Android "Insufficient permissions", or the mic failing to start', () => {
    for (const e of [
      { error: { message: 'User denied access to speech recognition' } },
      { error: { message: 'Speech recognition not yet authorized' } },
      { error: { message: 'Speech recognition restricted on this device' } },
      { error: { message: '9/Insufficient permissions' } },
      { error: { code: 'audio', message: 'x' } },
      { error: { code: 'start_recording' } },
    ]) {
      expect(classifyVoiceError(e)).toBe('permission');
    }
  });
  it('failed: nothing recognised / other recogniser errors', () => {
    expect(classifyVoiceError({ error: { code: 'recognition_fail', message: '1110/No speech detected' } })).toBe('failed');
    expect(classifyVoiceError(undefined)).toBe('failed');
  });
});

it('voice audio storage is switched off and never uploads (UNVERIFIED backend; the app keeps only the transcript)', async () => {
  expect(CONCERN_AUDIO_UPLOAD).toBe(false);
  await expect(storeConcernAudio('b', 'voice', { uri: 'file:///a.m4a', mimeType: 'audio/m4a', name: 'a.m4a' })).resolves.toBeNull();
});
