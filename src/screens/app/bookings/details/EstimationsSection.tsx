import React from 'react';
import { StyleSheet, View } from 'react-native';
import CheckIcon from '@/assets/icons/booking-detail/check.svg';
import RefreshIcon from '@/assets/icons/booking-detail/refresh.svg';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useThemedStyles, type Theme } from '@/theme';
import type { BookingEstimation } from '@/types/bookingDetail';
import { formatInr } from '@/utils/booking/bookingDetailFormat';
import { DashedAddButton, DetailButton, EmptyState, StatusChip, useComingSoon } from './parts';

const e = t.estimations;

/**
 * C. Estimations (03): the vendor's estimate, read-only for the customer: items, labour, spare parts,
 * Subtotal, Tax (18% GST), the Total band. While it waits for the customer (status "sent"): "+ Add Service /
 * Item", Accept Estimation and Revise Estimation ("Coming soon"). Accepted / revision requested: a chip.
 */
export default function EstimationsSection({ estimation }: { estimation: BookingEstimation | null }) {
  const styles = useThemedStyles(makeStyles);
  const soon = useComingSoon();
  if (!estimation) {
    return <EmptyState title={e.empty} help={e.emptyHelp} testID="estimation-empty" />;
  }
  const awaiting = estimation.status === 'sent';
  return (
    <View testID="estimation">
      <View style={[styles.row, styles.headRow]}>
        <AppText variant="centreName" color="bookingDetail.muted" style={styles.name}>
          {e.columnItems}
        </AppText>
        <AppText variant="centreName" color="bookingDetail.muted">
          {e.columnAmount}
        </AppText>
      </View>
      {estimation.lines.map((line, i) => (
        <View key={line.id} testID={`estimation-line-${line.id}`} style={[styles.row, i > 0 && styles.divider]}>
          <AppText variant="rowSubtitle" color="bookingDetail.text" style={styles.name}>
            {line.name}
          </AppText>
          <AppText variant="rowSubtitle" color="bookingDetail.text" style={styles.amount}>
            {formatInr(line.amount)}
          </AppText>
        </View>
      ))}
      <View style={styles.totals}>
        <View testID="estimation-subtotal" style={styles.row}>
          <AppText variant="rowTitle" color="bookingDetail.text" style={styles.name}>
            {e.subtotal}
          </AppText>
          <AppText variant="rowTitle" color="bookingDetail.text">
            {formatInr(estimation.subtotal)}
          </AppText>
        </View>
        <View testID="estimation-tax" style={styles.row}>
          <AppText variant="rowSubtitle" color="bookingDetail.subtle" style={styles.name}>
            {e.tax(estimation.taxRatePercent)}
          </AppText>
          <AppText variant="rowSubtitle" color="bookingDetail.subtle">
            {formatInr(estimation.taxAmount)}
          </AppText>
        </View>
      </View>
      <View testID="estimation-total" style={styles.band}>
        <AppText variant="rowTitle" color="bookingDetail.text" style={styles.name}>
          {e.total}
        </AppText>
        <AppText variant="bookingTitle" color="bookingDetail.text">
          {formatInr(estimation.totalAmount)}
        </AppText>
      </View>
      {awaiting ? (
        <View style={styles.actions}>
          <DashedAddButton testID="estimation-add" label={t.addServiceItem} onPress={soon} />
          <View style={styles.buttons}>
            <DetailButton testID="estimation-accept" label={e.accept} icon={CheckIcon} filled onPress={soon} style={styles.button} />
            <DetailButton testID="estimation-revise" label={e.revise} icon={RefreshIcon} onPress={soon} style={styles.button} />
          </View>
        </View>
      ) : estimation.status === 'approved' || estimation.status === 'rejected' ? (
        <View style={styles.statusChip}>
          <StatusChip
            testID="estimation-status"
            label={estimation.status === 'approved' ? e.statusApproved : e.statusRejected}
            variant={estimation.status === 'approved' ? 'success' : 'warning'}
            icon={estimation.status === 'approved' ? CheckIcon : RefreshIcon}
          />
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
    headRow: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.bookingDetail.divider },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.bookingDetail.divider },
    name: { flex: 1 },
    amount: { minWidth: 72, textAlign: 'right' },
    totals: { marginTop: 4, borderTopWidth: 1, borderTopColor: colors.bookingDetail.divider },
    band: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginTop: 4,
      paddingHorizontal: 12,
      paddingVertical: 12,
      borderRadius: radius.md,
      backgroundColor: colors.bookingDetail.band,
    },
    actions: { marginTop: 14, gap: 12 },
    buttons: { flexDirection: 'row', gap: 12 },
    button: { flex: 1 },
    statusChip: { marginTop: 12, flexDirection: 'row' },
  });
