import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import AppText from '@/components/AppText';
import { useThemedStyles, type Theme } from '@/theme';
import { CHIP_FONT_SCALE } from './layout';

export type FilterOption = { key: string; label: string };

type Props = {
  visible: boolean;
  title: string;
  options: readonly FilterOption[];
  /** Selected keys; `multi` = several at once, otherwise one (or none = all). */
  selected: readonly string[];
  multi?: boolean;
  onChange: (keys: string[]) => void;
  onClose: () => void;
  testID: string;
};

/** Filter chips in the app's bottom sheet. Choosing applies at once; the sheet stays open until closed. */
export default function FilterSheet({ visible, title, options, selected, multi, onChange, onClose, testID }: Props) {
  const styles = useThemedStyles(makeStyles);
  const toggle = (key: string) => {
    const on = selected.includes(key);
    if (multi) {
      onChange(on ? selected.filter(k => k !== key) : [...selected, key]);
    } else {
      onChange(on ? [] : [key]);
    }
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title} testID={testID}>
      <View style={styles.chips} accessibilityRole={multi ? undefined : 'radiogroup'}>
        {options.map(o => {
          const on = selected.includes(o.key);
          return (
            <Pressable
              key={o.key}
              testID={`${testID}-${o.key}`}
              onPress={() => toggle(o.key)}
              accessibilityRole={multi ? 'checkbox' : 'radio'}
              accessibilityState={multi ? { checked: on } : { selected: on, checked: on }}
              accessibilityLabel={o.label}
              style={[styles.chip, on && styles.chipOn]}
            >
              <AppText variant={on ? 'chipSelected' : 'chip'} color={on ? 'loyalty.sortChipActiveText' : 'loyalty.text'} maxFontSizeMultiplier={CHIP_FONT_SCALE}>
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 16 },
    chip: {
      minHeight: 44,
      paddingHorizontal: 16,
      justifyContent: 'center',
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.loyalty.sortChipBorder,
      backgroundColor: colors.loyalty.sortChip,
    },
    chipOn: { backgroundColor: colors.loyalty.sortChipActive, borderColor: colors.loyalty.sortChipActive },
  });
