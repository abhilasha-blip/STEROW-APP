import React, { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Filter from '@/assets/icons/book-service/filter.svg';
import Search from '@/assets/icons/book-service/search.svg';
import TextField from '@/components/TextField';
import { strings } from '@/constants/strings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';

const t = strings.myBookings;

type Props = {
  query: string;
  onQuery: (q: string) => void;
  /** How many statuses the filter keeps (0 = none: no dot). */
  activeFilters: number;
  onFilter: () => void;
  /** Other screens (Service Dealers) reuse the bar: their testID prefix and texts. Defaults: My Bookings. */
  testID?: string;
  placeholder?: string;
  searchA11y?: string;
  /** Hide the filter button (nothing to filter yet). */
  showFilter?: boolean;
};

/**
 * Search field (flex) + filter icon button on one row; used by My Bookings and Service Dealers.
 * My Bookings: the web's "Search records…" and a filter icon button in the Status control's place (field
 * height, at least 44×44, label "Filter"); a dot shows while a filter is active. It opens StatusFilterSheet.
 */
function BookingFilterBar({ query, onQuery, activeFilters, onFilter, testID = 'my-bookings', placeholder = t.searchPlaceholder, searchA11y = t.searchA11y, showFilter = true }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const active = activeFilters > 0;
  return (
    <View testID={`${testID}-search-row`} style={styles.row}>
      <View style={styles.search}>
        <TextField
          testID={`${testID}-search`}
          variant="light"
          label={searchA11y}
          labelHidden
          value={query}
          onChangeText={onQuery}
          placeholder={placeholder}
          leftIcon={<Search width={24} height={24} color={colors.booking.muted} />}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
        />
      </View>
      {showFilter && (
      <Pressable
        testID={`${testID}-filter`}
        onPress={onFilter}
        accessibilityRole="button"
        accessibilityLabel={t.filterA11y}
        accessibilityValue={active ? { text: t.filterActiveA11y(activeFilters) } : undefined}
        accessibilityState={{ selected: active }}
        hitSlop={4}
        style={({ pressed }) => [styles.button, active && styles.buttonActive, pressed && styles.pressed]}
      >
        <Filter width={24} height={24} color={active ? colors.booking.cardSelectedBorder : colors.booking.text} />
        {active && <View testID={`${testID}-filter-dot`} style={styles.dot} />}
      </Pressable>
      )}
    </View>
  );
}

export default memo(BookingFilterBar);

const makeStyles = ({ colors, radius, sizes }: Theme) =>
  StyleSheet.create({
    row: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
    search: { flex: 1, minWidth: 0 },
    button: {
      width: Math.max(44, sizes.inputHeightLight),
      height: Math.max(44, sizes.inputHeightLight),
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.field,
      borderWidth: 1,
      borderColor: colors.booking.cardBorder,
      backgroundColor: colors.booking.card,
    },
    buttonActive: { borderColor: colors.booking.cardSelectedBorder },
    pressed: { opacity: 0.7 },
    dot: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.booking.cardSelectedBorder,
      borderWidth: 1,
      borderColor: colors.booking.card,
    },
  });
