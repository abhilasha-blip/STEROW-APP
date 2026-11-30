import { useCallback, useEffect, useRef, useState } from 'react';
import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { logger } from '@/utils/logger';

export type VoiceInputStatus = 'idle' | 'listening';
/**
 * Why the last attempt stopped: `permission` = microphone / speech recognition is denied or the microphone
 * couldn't start (the UI points to Settings); `failed` = nothing recognised / a recogniser error (try again).
 */
export type VoiceInputError = 'permission' | 'failed';

/**
 * Sorts a recogniser error. iOS (@react-native-voice/voice): "User denied access to speech recognition",
 * "… not yet authorized", "… restricted" (speech permission), codes `audio` / `start_recording` / `input`
 * (the microphone couldn't start, e.g. mic access denied). Android: "9/Insufficient permissions".
 */
export function classifyVoiceError(e: unknown): VoiceInputError {
  const err = (e as { error?: { code?: unknown; message?: unknown } } | null)?.error ?? (e as { code?: unknown; message?: unknown } | null);
  const code = typeof err?.code === 'string' ? err.code : '';
  const message = typeof err?.message === 'string' ? err.message : '';
  if (/denied|authori[sz]ed|restricted|permission/i.test(message) || ['audio', 'start_recording', 'input'].includes(code)) {
    return 'permission';
  }
  return 'failed';
}

/** Android needs RECORD_AUDIO at runtime; iOS asks for microphone + speech on the recogniser's first start. */
async function ensureMicPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  return r === PermissionsAndroid.RESULTS.GRANTED;
}

type VoiceModule = {
  start: (locale: string) => Promise<void>;
  stop: () => Promise<void>;
  destroy: () => Promise<void>;
  removeAllListeners: () => void;
  isAvailable: () => Promise<boolean | number>;
  onSpeechResults?: (e: { value?: string[] }) => void;
  onSpeechPartialResults?: (e: { value?: string[] }) => void;
  onSpeechEnd?: () => void;
  onSpeechError?: (e: unknown) => void;
};

/** @react-native-voice/voice, only when its native module is linked (else the Speak button is hidden). */
function voiceModule(): VoiceModule | null {
  if (!NativeModules.Voice) {
    return null;
  }
  try {
    const mod = require('@react-native-voice/voice');
    return (mod?.default ?? mod) as VoiceModule;
  } catch {
    return null;
  }
}

export type VoiceInput = {
  /** The recogniser is linked and the device can recognise speech. */
  supported: boolean;
  status: VoiceInputStatus;
  /** The last attempt's problem (cleared by the next start). */
  error: VoiceInputError | null;
  start: () => void;
  stop: () => void;
};

/**
 * Speech to text for the concern box (en-IN). `onText` receives the recognised text (partial results while
 * speaking, then the final one); the caller marks the concern as typed by voice. Only text comes back: the
 * recogniser keeps no audio file (see services/concernVoice.ts). Mic / speech permission is asked on the
 * first Speak (Android: RECORD_AUDIO first); a denial or failure sets `error` for the UI.
 */
export function useVoiceInput(onText: (text: string) => void, locale = 'en-IN'): VoiceInput {
  const voice = useRef(voiceModule());
  // Linked = offered. Not isAvailable() on mount: on iOS it triggers the speech-recognition permission
  // prompt; the prompt belongs to the first tap on "Speak" (start()).
  const supported = !!voice.current;
  const [status, setStatus] = useState<VoiceInputStatus>('idle');
  const [error, setError] = useState<VoiceInputError | null>(null);
  const handler = useRef(onText);
  handler.current = onText;

  useEffect(() => {
    const v = voice.current;
    if (!v) {
      return;
    }
    const take = (e: { value?: string[] }) => e.value?.[0] && handler.current(e.value[0]);
    v.onSpeechResults = take;
    v.onSpeechPartialResults = take;
    v.onSpeechEnd = () => setStatus('idle');
    v.onSpeechError = e => {
      logger.info('voice error', e);
      setError(classifyVoiceError(e));
      setStatus('idle');
    };
    return () => {
      v.destroy()
        .then(() => v.removeAllListeners())
        .catch(() => undefined);
    };
  }, []);

  const start = useCallback(() => {
    const v = voice.current;
    if (!v) {
      return;
    }
    setError(null);
    ensureMicPermission()
      .then(granted => {
        if (!granted) {
          setError('permission');
          return;
        }
        return v.start(locale).then(() => setStatus('listening'));
      })
      .catch(e => {
        logger.info('voice start failed', e);
        setError(classifyVoiceError(e));
        setStatus('idle');
      });
  }, [locale]);
  const stop = useCallback(() => {
    voice.current?.stop().finally(() => setStatus('idle'));
  }, []);

  return { supported, status, error, start, stop };
}
