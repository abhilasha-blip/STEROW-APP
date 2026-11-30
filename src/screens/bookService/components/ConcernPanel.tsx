import React, { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Mic from '@/assets/icons/book-service/mic.svg';
import AppText from '@/components/AppText';
import LinkButton from '@/components/LinkButton';
import { CONCERN_MAX_LENGTH } from '@/constants/bookingEnums';
import { strings } from '@/constants/strings';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { useBookingWizardStore } from '@/store/bookingWizardStore';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { useRevealOnFocus } from './BookingLayout';
import SectionHeading from './SectionHeading';

const t = strings.bookService.service;

/**
 * "Raise your concern": "Describe your concern" with "Speak" (speech to text into the box, only when
 * speech recognition is linked on the device), a 500-character textarea with its live counter and the
 * web's placeholder. Required (step 2 Next needs non-empty text); stored in `concern_text`. "Talk to
 * Technician" is no longer here: it is chosen on step 3 (ChooseCentreScreen) for any request type.
 *
 * Reads and writes the wizard itself, so typing re-renders this panel (and the summary), not step 2.
 */
export default function ConcernPanel() {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const value = useBookingWizardStore(s => s.concernText);
  const onChange = useBookingWizardStore.getState().setConcern;
  const base = useRef('');
  const voice = useVoiceInput(spoken => onChange(`${base.current}${base.current ? ' ' : ''}${spoken}`, 'voice'));
  const reveal = useRevealOnFocus();
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const listening = voice.status === 'listening';

  return (
    <View testID="concern-panel">
      <SectionHeading
        title={t.concernTitle}
        subtitle={t.concernSubtitle}
        right={
          voice.supported ? (
            <Pressable
              testID="concern-speak"
              onPress={() => {
                if (listening) {
                  voice.stop();
                } else {
                  base.current = value.trim();
                  voice.start();
                }
              }}
              accessibilityRole="button"
              accessibilityLabel={listening ? t.micStopA11y : t.micA11y}
              accessibilityState={{ selected: listening }}
              hitSlop={8}
              style={[styles.speak, listening && styles.speakActive]}
            >
              <Mic width={18} height={18} color={colors.booking.link} />
              <AppText variant="linkSmall" color="booking.link">
                {listening ? t.listening : t.speak}
              </AppText>
            </Pressable>
          ) : undefined
        }
      />

      <View style={[styles.box, focused && styles.boxFocused]}>
        <TextInput
          ref={inputRef}
          testID="concern-input"
          value={value}
          onChangeText={text => onChange(text, 'text')}
          multiline
          maxLength={CONCERN_MAX_LENGTH}
          placeholder={t.concernPlaceholder}
          placeholderTextColor={colors.booking.muted}
          accessibilityLabel={t.concernA11y}
          selectionColor={colors.primary.main}
          textAlignVertical="top"
          onFocus={() => {
            setFocused(true);
            reveal(inputRef.current);
          }}
          onBlur={() => setFocused(false)}
          style={[styles.input, typography.variants.body, { color: colors.booking.text }]}
        />
        <AppText testID="concern-counter" variant="hint" color="booking.muted" style={styles.counter}>
          {t.counter(value.length, CONCERN_MAX_LENGTH)}
        </AppText>
      </View>
      {voice.error === 'permission' ? (
        <View testID="concern-voice-denied" style={styles.voiceError}>
          <AppText variant="hint" color="status.errorOnLight" accessibilityLiveRegion="polite">
            {t.voiceDenied}
          </AppText>
          <LinkButton testID="concern-voice-settings" label={t.voiceOpenSettings} onPress={() => Linking.openSettings()} style={styles.settings} />
        </View>
      ) : voice.error === 'failed' ? (
        <AppText testID="concern-voice-failed" variant="hint" color="status.errorOnLight" style={styles.voiceError} accessibilityLiveRegion="polite">
          {t.voiceFailed}
        </AppText>
      ) : null}
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    speak: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      height: 32,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.booking.chipBorder,
    },
    speakActive: { borderColor: colors.booking.cardSelectedBorder },
    box: {
      marginTop: 12,
      minHeight: 140,
      borderRadius: radius.field,
      borderWidth: 1,
      borderColor: colors.booking.fieldBorder,
      backgroundColor: colors.booking.field,
      padding: 12,
    },
    boxFocused: { borderColor: colors.booking.cardSelectedBorder },
    input: { minHeight: 96, padding: 0 },
    counter: { alignSelf: 'flex-end', marginTop: 4 },
    voiceError: { marginTop: 8 },
    settings: { alignSelf: 'flex-start' },
  });
