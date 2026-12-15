import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import BookmarkIcon from '@/assets/icons/booking-detail/bookmark.svg';
import CheckIcon from '@/assets/icons/booking-detail/check.svg';
import PlusIcon from '@/assets/icons/booking-detail/plus.svg';
import RefreshIcon from '@/assets/icons/booking-detail/refresh.svg';
import TrashIcon from '@/assets/icons/booking-detail/trash.svg';
import ChevronRight from '@/assets/icons/dashboard/chevron-right.svg';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import type { EstimateDraftApi } from '@/hooks/booking/useEstimateDraft';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { BookingEstimation, EstimationLine } from '@/types/bookingDetail';
import { formatInr } from '@/utils/booking/bookingDetailFormat';
import { animateNextLayout } from './AccordionSection';
import { DashedAddButton, DetailButton, EmptyState, IconButton, IconTile, StatusChip, useComingSoon } from './parts';

const e = t.estimations;

/** Saved for Later (design 10): header with count + chevron (expanded by default); rows with "+ Add". */
function SavedForLater({ lines, onRestore }: { lines: EstimationLine[]; onRestore?: (id: string) => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(true);
  if (lines.length === 0) {
    return null;
  }
  return (
    <View testID="estimation-saved" style={styles.saved}>
      <Pressable
        testID="estimation-saved-toggle"
        onPress={() => {
          animateNextLayout(reduced);
          setOpen(o => !o);
        }}
        accessibilityRole="button"
        accessibilityLabel={e.saved(lines.length)}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.savedHead, pressed && styles.pressed]}
      >
        <IconTile icon={BookmarkIcon} size={26} iconSize={16} />
        <AppText variant="spotButton" color="bookingDetail.title" style={styles.name}>
          {e.saved(lines.length)}
        </AppText>
        <View style={open ? styles.chevronUp : styles.chevronDown}>
          <ChevronRight width={18} height={18} color={colors.bookingDetail.text} />
        </View>
      </Pressable>
      {open &&
        lines.map(line => (
          <View key={line.id} testID={`estimation-saved-${line.id}`} style={styles.savedRow}>
            <AppText variant="rowSubtitle" color="bookingDetail.title" style={styles.name}>
              {line.name}
            </AppText>
            {onRestore && (
              <Pressable
                testID={`estimation-restore-${line.id}`}
                onPress={() => onRestore(line.id)}
                accessibilityRole="button"
                accessibilityLabel={e.addBackA11y(line.name)}
                hitSlop={6}
                style={({ pressed }) => [styles.addBack, pressed && styles.pressed]}
              >
                <PlusIcon width={16} height={16} color={colors.bookingDetail.accent} />
                <AppText variant="tinyStrong" color="bookingDetail.accent">
                  {e.addBack}
                </AppText>
              </Pressable>
            )}
          </View>
        ))}
    </View>
  );
}

/**
 * C. Estimations (03 → 10): the vendor's estimate. While it waits for the customer (status "sent"), each
 * line has Save for later (bookmark) and Remove (trash, confirmed); saved lines sit in "Saved for Later"
 * and can be added back; Subtotal, Tax and the Total band follow the table at once. Then "+ Add Service /
 * Item", Accept and Revise ("Coming soon"). UI phase: the edits are local (useEstimateDraft, held by the
 * screen) and reset when Booking Details is opened again. Accepted / revision requested: read-only + chip.
 */
export default function EstimationsSection({ estimation, draft }: { estimation: BookingEstimation | null; draft: EstimateDraftApi }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const soon = useComingSoon();
  if (!estimation) {
    return <EmptyState title={e.empty} help={e.emptyHelp} testID="estimation-empty" />;
  }
  const awaiting = estimation.status === 'sent';
  const { lines, saved } = draft.draft;
  const { subtotal, taxAmount, totalAmount } = draft.totals;
  const confirmRemove = (line: EstimationLine) =>
    Alert.alert(e.removeTitle, line.name, [
      { text: e.removeCancel, style: 'cancel' },
      { text: e.removeConfirm, style: 'destructive', onPress: () => draft.remove(line.id) },
    ]);
  return (
    <View testID="estimation">
      <View style={[styles.row, styles.headRow]}>
        <AppText variant="spotButton" color="bookingDetail.title" style={styles.name}>
          {e.columnItems}
        </AppText>
        <AppText variant="spotButton" color="bookingDetail.title">
          {e.columnAmount}
        </AppText>
        {awaiting && <View style={styles.actionsSpacer} />}
      </View>
      {lines.length === 0 && (
        <AppText testID="estimation-table-empty" variant="rowSubtitle" color="bookingDetail.muted" style={styles.tableEmpty}>
          {e.tableEmpty}
        </AppText>
      )}
      {lines.map((line, i) => (
        <View key={line.id} testID={`estimation-line-${line.id}`} style={[styles.row, awaiting && styles.editRow, i > 0 && styles.divider]}>
          <AppText variant="rowSubtitle" color="bookingDetail.title" style={styles.name}>
            {line.name}
          </AppText>
          <AppText variant="spotButton" color="bookingDetail.title" style={styles.amount}>
            {formatInr(line.amount)}
          </AppText>
          {awaiting && (
            <View style={styles.lineActions}>
              <IconButton
                testID={`estimation-save-${line.id}`}
                icon={BookmarkIcon}
                color={colors.bookingDetail.accent}
                compact
                onPress={() => draft.save(line.id)}
                accessibilityLabel={e.saveA11y(line.name)}
              />
              <IconButton
                testID={`estimation-remove-${line.id}`}
                icon={TrashIcon}
                color={colors.bookingDetail.danger}
                compact
                onPress={() => confirmRemove(line)}
                accessibilityLabel={e.removeA11y(line.name)}
              />
            </View>
          )}
        </View>
      ))}
      <View style={styles.totals}>
        <View testID="estimation-subtotal" style={styles.row}>
          <AppText variant="centreName" color="bookingDetail.title" style={styles.name}>
            {e.subtotal}
          </AppText>
          <AppText variant="centreName" color="bookingDetail.title">
            {formatInr(subtotal)}
          </AppText>
          {awaiting && <View style={styles.actionsSpacer} />}
        </View>
        <View testID="estimation-tax" style={styles.row}>
          <AppText variant="meta" color="bookingDetail.muted" style={styles.name}>
            {e.tax(estimation.taxRatePercent)}
          </AppText>
          <AppText variant="meta" color="bookingDetail.muted">
            {formatInr(taxAmount)}
          </AppText>
          {awaiting && <View style={styles.actionsSpacer} />}
        </View>
      </View>
      <View testID="estimation-total" style={styles.band}>
        <AppText variant="centreName" color="bookingDetail.title" style={styles.name}>
          {e.total}
        </AppText>
        <AppText variant="cardTitle" color="bookingDetail.title">
          {formatInr(totalAmount)}
        </AppText>
      </View>
      {awaiting ? (
        <View style={styles.actions}>
          <DashedAddButton testID="estimation-add" label={t.addServiceItem} onPress={soon} />
          <SavedForLater lines={saved} onRestore={draft.restore} />
          <View style={styles.buttons}>
            <DetailButton testID="estimation-accept" label={e.accept} icon={CheckIcon} filled onPress={soon} lines={2} style={styles.button} />
            <DetailButton testID="estimation-revise" label={e.revise} icon={RefreshIcon} onPress={soon} lines={2} style={styles.button} />
          </View>
        </View>
      ) : (
        <>
          {saved.length > 0 && (
            <View style={styles.actions}>
              <SavedForLater lines={saved} />
            </View>
          )}
          {(estimation.status === 'approved' || estimation.status === 'rejected') && (
            <View style={styles.statusChip}>
              <StatusChip
                testID="estimation-status"
                label={estimation.status === 'approved' ? e.statusApproved : e.statusRejected}
                variant={estimation.status === 'approved' ? 'success' : 'warning'}
                icon={estimation.status === 'approved' ? CheckIcon : RefreshIcon}
              />
            </View>
          )}
        </>
      )}
    </View>
  );
}

/** Two compact icon buttons (44pt touch targets via hitSlop) after each amount while the estimate is editable. */
const LINE_ACTIONS_WIDTH = 60;

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
    editRow: { paddingVertical: 0, gap: 6 },
    headRow: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.bookingDetail.divider },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.bookingDetail.divider },
    name: { flex: 1 },
    amount: { minWidth: 64, textAlign: 'right' },
    lineActions: { flexDirection: 'row', justifyContent: 'space-between', width: LINE_ACTIONS_WIDTH },
    actionsSpacer: { width: LINE_ACTIONS_WIDTH },
    tableEmpty: { paddingVertical: 12, textAlign: 'center' },
    totals: { marginTop: 4, borderTopWidth: 1, borderTopColor: colors.bookingDetail.divider },
    band: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginTop: 4,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: radius.md,
      backgroundColor: colors.bookingDetail.band,
    },
    actions: { marginTop: 10, gap: 10 },
    buttons: { flexDirection: 'row', gap: 10 },
    button: { flex: 1 },
    statusChip: { marginTop: 12, flexDirection: 'row' },
    saved: { gap: 6 },
    savedHead: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 },
    chevronUp: { transform: [{ rotate: '-90deg' }] },
    chevronDown: { transform: [{ rotate: '90deg' }] },
    savedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 40,
      paddingHorizontal: 12,
      borderRadius: radius.md,
      backgroundColor: colors.bookingDetail.band,
    },
    addBack: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      minHeight: 32,
      paddingHorizontal: 10,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.bookingDetail.accent,
      backgroundColor: colors.bookingDetail.card,
    },
    pressed: { opacity: 0.7 },
  });
