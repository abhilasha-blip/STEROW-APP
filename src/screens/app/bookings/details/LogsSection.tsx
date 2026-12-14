import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useThemedStyles } from '@/theme';
import type { BookingLogEntry } from '@/types/bookingDetail';
import { formatDateTimeRelative } from '@/utils/booking/bookingDetailFormat';
import { EmptyState } from './parts';

/** I. Logs (09): newest first; the event on the left, "Today, 05:18 PM" / "27 Oct 2026, 08:12 PM" on the right. */
export default function LogsSection({ logs, now }: { logs: BookingLogEntry[] | null; now?: Date }) {
  const styles = useThemedStyles(makeStyles);
  const sorted = useMemo(() => [...(logs ?? [])].sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0)), [logs]);
  if (sorted.length === 0) {
    return <EmptyState title={t.logs.empty} testID="logs-empty" />;
  }
  return (
    <View testID="logs">
      {sorted.map(entry => (
        <View key={entry.id} testID={`log-${entry.id}`} style={styles.row} accessible>
          <AppText variant="cardSubtitle" color="bookingDetail.text" style={styles.title}>
            {entry.title}
          </AppText>
          <AppText variant="meta" color="bookingDetail.subtle">
            {formatDateTimeRelative(entry.at, now)}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40, paddingVertical: 6 },
    title: { flex: 1 },
  });
