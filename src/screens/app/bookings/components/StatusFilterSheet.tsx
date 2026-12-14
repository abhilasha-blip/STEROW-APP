import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import AppText from '@/components/AppText';
import BottomSheet from '@/components/BottomSheet';
import OutlineButton from '@/components/OutlineButton';
import PrimaryButton from '@/components/PrimaryButton';
import { BOOKING_STATUSES, BOOKING_STATUS_LABELS } from '@/constants/bookingEnums';
import { strings } from '@/constants/strings';
import SelectionIndicator from '@/screens/bookService/components/SelectionIndicator';
import { useThemedStyles, type Theme } from '@/theme';

const t = strings.myBookings;

type Props = {
  visible: boolean;
  /** The applied statuses (DB values); the sheet edits a copy until Apply. */
  value: readonly string[];
  onApply: (statuses: string[]) => void;
  onClose: () => void;
};

/**
 * My Bookings filter: a Status multi-select (every status, Cancelled included, in the web's order).
 * Apply sets the ticked ones; Clear removes the filter (and closes); closing without Apply changes nothing.
 */
export default function StatusFilterSheet({ visible, value, onApply, onClose }: Props) {
  const styles = useThemedStyles(makeStyles);
  const { height } = useWindowDimensions();
  const [draft, setDraft] = useState<string[]>([...value]);
  useEffect(() => {
    if (visible) {
      setDraft([...value]);
    }
  }, [visible, value]);
  const toggle = (s: string) => setDraft(d => (d.includes(s) ? d.filter(x => x !== s) : [...d, s]));

  return (
    <BottomSheet testID="bookings-filter-sheet" visible={visible} onClose={onClose} title={t.filterSheetTitle} scrollableContent>
      <AppText variant="sectionTitleSmall" color="booking.text" accessibilityRole="header" style={styles.heading}>
        {t.statusFilterTitle}
      </AppText>
      <ScrollView testID="bookings-filter-list" style={{ maxHeight: height * 0.5 }} contentContainerStyle={styles.list}>
        {BOOKING_STATUSES.map(s => {
          const on = draft.includes(s);
          return (
            <Pressable
              key={s}
              testID={`bookings-filter-status-${s}`}
              onPress={() => toggle(s)}
              accessibilityRole="checkbox"
              accessibilityLabel={BOOKING_STATUS_LABELS[s]}
              accessibilityState={{ checked: on }}
              style={styles.row}
            >
              <SelectionIndicator kind="checkbox" selected={on} />
              <AppText variant="body" color="booking.text" style={styles.label}>
                {BOOKING_STATUS_LABELS[s]}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={styles.footer}>
        <OutlineButton testID="bookings-filter-clear" label={t.filterClear} onPress={() => onApply([])} style={styles.button} />
        <PrimaryButton
          testID="bookings-filter-apply"
          label={t.filterApply}
          labelVariant="buttonStrong"
          showArrow={false}
          onPress={() => onApply(BOOKING_STATUSES.filter(s => draft.includes(s)))}
          style={styles.button}
        />
      </View>
    </BottomSheet>
  );
}

const makeStyles = (_: Theme) =>
  StyleSheet.create({
    heading: { marginBottom: 4 },
    list: { paddingBottom: 8 },
    row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 12 },
    label: { flex: 1 },
    footer: { flexDirection: 'row', gap: 12, marginTop: 12 },
    button: { flex: 1 },
  });
