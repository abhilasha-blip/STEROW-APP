import { useCallback, useEffect, useRef, useState } from 'react';
import { NativeModules } from 'react-native';
import { logger } from '@/utils/logger';

export type VoiceInputStatus = 'idle' | 'listening';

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
  start: () => void;
  stop: () => void;
};

/**
 * Speech to text for the concern box (en-IN). `onText` receives the recognised text (partial results while
 * speaking, then the final one); the caller marks the concern as typed by voice.
 */
export function useVoiceInput(onText: (text: string) => void, locale = 'en-IN'): VoiceInput {
  const voice = useRef(voiceModule());
  // Linked = offered. Not isAvailable() on mount: on iOS it triggers the speech-recognition permission
  // prompt; the prompt belongs to the first tap on "Speak" (start()).
  const supported = !!voice.current;
  const [status, setStatus] = useState<VoiceInputStatus>('idle');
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
      setStatus('idle');
    };
    return () => {
      v.destroy()
        .then(() => v.removeAllListeners())
        .catch(() => undefined);
    };
  }, []);

  const start = useCallback(() => {
    voice.current
      ?.start(locale)
      .then(() => setStatus('listening'))
      .catch(e => {
        logger.info('voice start failed', e);
        setStatus('idle');
      });
  }, [locale]);
  const stop = useCallback(() => {
    voice.current?.stop().finally(() => setStatus('idle'));
  }, []);

  return { supported, status, start, stop };
}
