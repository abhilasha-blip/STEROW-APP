import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Mic from '@/assets/icons/book-service/mic.svg';
import AppText from '@/components/AppText';
import { CONCERN_MAX_LENGTH, type InputMethod } from '@/constants/bookingEnums';
import { strings } from '@/constants/strings';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { useRevealOnFocus } from './BookingLayout';
import SectionHeading from './SectionHeading';
import SelectableCard from './SelectableCard';
import SelectionIndicator from './SelectionIndicator';

const t = strings.bookService.service;

type Props = {
  value: string;
  onChange: (text: string, method: InputMethod) => void;
  talkToTechnician: boolean;
  onToggleTechnician: () => void;
};

/**
 * "Raise your concern": the "Talk to Technician" radio-toggle ABOVE the box (the agreed design change),
 * then "Describe your concern" with "Speak" (only when speech recognition is available on the device), a
 * 500-character textarea with its counter and the web's placeholder.
 */
export default function ConcernPanel({ value, onChange, talkToTechnician, onToggleTechnician }: Props) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const base = useRef('');
  const voice = useVoiceInput(spoken => onChange(`${base.current}${base.current ? ' ' : ''}${spoken}`, 'voice'));
  const reveal = useRevealOnFocus();
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const listening = voice.status === 'listening';

  return (
    <View testID="concern-panel">
      <SelectableCard
        testID="talk-to-technician"
        role="radio"
        selected={talkToTechnician}
        onPress={onToggleTechnician}
        accessibilityLabel={t.talkToTechnician}
        style={styles.technician}
      >
        <SelectionIndicator kind="radio" selected={talkToTechnician} testID="talk-to-technician-radio" />
        <AppText variant="rowTitle" color="booking.title" style={styles.technicianLabel}>
          {t.talkToTechnician}
        </AppText>
      </SelectableCard>

      <SectionHeading
        title={t.concernTitle}
        subtitle={t.concernSubtitle}
        style={styles.heading}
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
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    technician: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: 16 },
    technicianLabel: { marginLeft: 12, flex: 1 },
    heading: { marginTop: 20 },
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
  });
