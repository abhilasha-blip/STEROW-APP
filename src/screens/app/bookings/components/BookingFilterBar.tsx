import React, { memo } from 'react';
import { View } from 'react-native';
import Search from '@/assets/icons/book-service/search.svg';
import SelectField, { type SelectOption } from '@/components/SelectField';
import TextField from '@/components/TextField';
import { BOOKING_STATUSES, BOOKING_STATUS_LABELS } from '@/constants/bookingEnums';
import { strings } from '@/constants/strings';
import { useTheme, useThemedStyles } from '@/theme';
import { makeBookingsStyles } from '../bookingsStyles';

const t = strings.myBookings;

/** "All" + the 15 statuses, in the web's Status filter order. */
export const ALL = 'all';
const OPTIONS: readonly SelectOption[] = [
  { value: ALL, label: t.all },
  ...BOOKING_STATUSES.map(s => ({ value: s, label: BOOKING_STATUS_LABELS[s] })),
];

type Props = {
  query: string;
  onQuery: (q: string) => void;
  /** A DB status value, or null for all. */
  status: string | null;
  onStatus: (s: string | null) => void;
};

/** My Bookings: the web's "Search records…" and its Status filter (default "All"). */
function BookingFilterBar({ query, onQuery, status, onStatus }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeBookingsStyles);
  return (
    <View style={styles.filters}>
      <TextField
        testID="my-bookings-search"
        variant="light"
        label={t.searchA11y}
        labelHidden
        value={query}
        onChangeText={onQuery}
        placeholder={t.searchPlaceholder}
        leftIcon={<Search width={24} height={24} color={colors.booking.muted} />}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
      <SelectField
        testID="my-bookings-status"
        label={t.statusFilterTitle}
        options={OPTIONS}
        value={status ?? ALL}
        onChange={v => onStatus(v === ALL ? null : v)}
      />
    </View>
  );
}

export default memo(BookingFilterBar);
