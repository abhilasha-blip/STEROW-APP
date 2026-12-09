import React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Filter from '@/assets/icons/book-service/filter.svg';
import Search from '@/assets/icons/search.svg';
import { strings } from '@/constants/strings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import HeaderIconButton from './HeaderIconButton';

type Props = {
  value: string;
  onChangeText: (q: string) => void;
  placeholder: string;
  accessibilityLabel: string;
  /** Without it, no filter button. */
  onFilter?: () => void;
  activeFilters?: number;
  /** White field (Service Dealers) instead of the grey one. */
  onWhite?: boolean;
  testID: string;
};

/** Search field (grey or white) and the round filter button with its active-filter count. */
export default function SearchFilterRow({ value, onChangeText, placeholder, accessibilityLabel, onFilter, activeFilters = 0, onWhite, testID }: Props) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <View style={[styles.field, onWhite && styles.fieldWhite]}>
        <Search width={22} height={22} color={colors.loyalty.searchIcon} />
        <TextInput
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.loyalty.muted}
          accessibilityLabel={accessibilityLabel}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
          maxFontSizeMultiplier={1.3}
          style={[typography.variants.inputSmall, styles.input]}
        />
      </View>
      {onFilter && (
        <HeaderIconButton
          testID={`${testID}-filter`}
          icon={Filter}
          onPress={onFilter}
          badge={activeFilters}
          selected={activeFilters > 0}
          accessibilityLabel={strings.loyalty.filterA11y(activeFilters)}
        />
      )}
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center' },
    field: {
      flex: 1,
      minWidth: 0,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      borderRadius: radius.md,
      backgroundColor: colors.loyalty.search,
      borderWidth: 1,
      borderColor: colors.loyalty.cardBorder,
    },
    fieldWhite: { backgroundColor: colors.loyalty.searchOnWhite, minHeight: 48 },
    input: { flex: 1, minWidth: 0, marginLeft: 8, paddingVertical: 10, color: colors.loyalty.text },
  });
