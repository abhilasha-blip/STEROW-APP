import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import CreditCardIcon from '@/assets/icons/booking-detail/credit-card.svg';
import DownloadIcon from '@/assets/icons/booking-detail/download.svg';
import PrinterIcon from '@/assets/icons/booking-detail/printer.svg';
import CheckCircleIcon from '@/assets/icons/check-circle.svg';
import CloudUploadIcon from '@/assets/icons/dashboard/cloud-upload.svg';
import StoreIcon from '@/assets/icons/dashboard/store.svg';
import ClockIcon from '@/assets/icons/loyalty/clock.svg';
import ShareIcon from '@/assets/icons/loyalty/share-nodes.svg';
import StarIcon from '@/assets/icons/loyalty/star.svg';
import AppText from '@/components/AppText';
import { initialInvoicePaymentMethod } from '@/config/bookingDetail';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { BookingInvoice, InvoicePaymentMethod, PaymentStatus } from '@/types/bookingDetail';
import { formatDateTimeIst, formatIndianNumber, formatInr } from '@/utils/booking/bookingDetailFormat';
import { DetailButton, EmptyState, IconTile, StatusChip, makeInnerCard, serviceIcon, useComingSoon, type ChipVariant, type Icon } from './parts';

const v = t.invoice;

/** Paid (green); Unpaid (red outline + clock, design 11); refunded (grey). */
export const INVOICE_CHIPS: Record<PaymentStatus, { label: string; variant: ChipVariant; icon: Icon }> = {
  paid: { label: v.paid, variant: 'success', icon: CheckCircleIcon },
  unpaid: { label: v.unpaid, variant: 'danger', icon: ClockIcon },
  refunded: { label: v.refunded, variant: 'muted', icon: ClockIcon },
};

/** One payment method card: filled primary + white check when selected, outlined otherwise. */
function MethodCard({
  method,
  selected,
  onSelect,
  icon: I,
  label,
  rewardPoints,
}: {
  method: InvoicePaymentMethod;
  selected: boolean;
  onSelect: () => void;
  icon: Icon;
  label: string;
  rewardPoints?: number | null;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const fg = selected ? colors.bookingDetail.onPrimary : colors.bookingDetail.accent;
  const reward = rewardPoints == null ? null : v.rewardPoints(rewardPoints);
  return (
    <Pressable
      testID={`invoice-pay-${method}`}
      onPress={onSelect}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={reward ? `${label}. ${reward}` : label}
      style={({ pressed }) => [styles.method, selected ? styles.methodSelected : styles.methodIdle, pressed && styles.pressed]}
    >
      <View style={styles.methodTitle}>
        <I width={20} height={20} color={fg} />
        <AppText
          variant="centreName"
          color={selected ? 'bookingDetail.onPrimary' : 'bookingDetail.accent'}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={styles.flexShrink}
        >
          {label}
        </AppText>
        {selected && (
          <View style={styles.check} pointerEvents="none">
            <CheckCircleIcon testID={`invoice-pay-${method}-check`} width={18} height={18} color={colors.bookingDetail.onPrimary} />
          </View>
        )}
      </View>
      {!!reward && (
        <AppText testID="invoice-reward" variant="tiny" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.9} color={selected ? 'bookingDetail.onPrimary' : 'bookingDetail.text'} style={styles.reward}>
          <View style={styles.rewardBadge}>
            <StarIcon width={10} height={10} color={colors.bookingDetail.rewardStar} />
          </View>{' '}
          {reward}
        </AppText>
      )}
    </Pressable>
  );
}

/**
 * H. Invoice (08, 11, 12): "Invoice" + payment chip, the invoice number and "Issued on", the Service Items
 * table (icon tile, name, subtitle, amount), Subtotal, Taxes (GST 18%) and the total band.
 * Paid: "Total Paid" and Download Invoice / Share / Print ("Coming soon").
 * Unpaid: a red "Unpaid" chip, "Total Amount", then the payment method: Pay Online (with its reward points
 * line, preselected) or Pay at Center, which shows "Upload Transaction Image" ("Coming soon": the picker
 * comes with the functionality phase). The choice is local state; there is no pay button in the designs.
 */
export default function InvoiceSection({ invoice }: { invoice: BookingInvoice | null }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const soon = useComingSoon();
  const [method, setMethod] = useState<InvoicePaymentMethod>(initialInvoicePaymentMethod);
  if (!invoice) {
    return <EmptyState title={v.empty} testID="invoice-empty" />;
  }
  const chip = INVOICE_CHIPS[invoice.paymentStatus] ?? INVOICE_CHIPS.unpaid;
  const paid = invoice.paymentStatus === 'paid';
  const unpaid = invoice.paymentStatus === 'unpaid';
  return (
    <View testID="invoice" style={styles.panel}>
      <View style={styles.titleRow}>
        <AppText variant="bookingTitle" color="bookingDetail.title" style={styles.flex}>
          {v.title}
        </AppText>
        <StatusChip testID="invoice-status" label={chip.label} variant={chip.variant} icon={chip.icon} />
      </View>
      <View style={styles.metaRow}>
        <AppText testID="invoice-no" variant="rowSubtitle" color="bookingDetail.muted" style={styles.flex}>
          {invoice.invoiceNo}
        </AppText>
        <AppText testID="invoice-issued" variant="tiny" color="bookingDetail.muted">
          {v.issuedOn(formatDateTimeIst(invoice.issuedAt))}
        </AppText>
      </View>
      <View style={styles.rule} />
      <AppText variant="centreName" color="bookingDetail.title">
        {v.serviceItems}
      </AppText>
      <View style={styles.tableHead}>
        <AppText variant="meta" color="bookingDetail.text" style={styles.flex}>
          {v.columnItem}
        </AppText>
        <AppText variant="meta" color="bookingDetail.text">
          {v.columnAmount}
        </AppText>
      </View>
      {invoice.lines.map((line, i) => (
        <View key={line.id} testID={`invoice-line-${line.id}`} style={[styles.line, i > 0 && styles.divider]}>
          <IconTile icon={serviceIcon(line.icon)} size={30} iconSize={18} style={styles.round} />
          <View style={styles.flex}>
            <AppText variant="spotButton" color="bookingDetail.title">
              {line.name}
            </AppText>
            <AppText variant="tiny" color="bookingDetail.muted">
              {line.subtitle}
            </AppText>
          </View>
          <AppText variant="spotButton" color="bookingDetail.title">
            {formatIndianNumber(line.amount)}
          </AppText>
        </View>
      ))}
      <View style={styles.totals}>
        <View testID="invoice-subtotal" style={styles.totalRow}>
          <AppText variant="rowSubtitle" color="bookingDetail.text" style={styles.flex}>
            {v.subtotal}
          </AppText>
          <AppText variant="spotButton" color="bookingDetail.title">
            {formatIndianNumber(invoice.subtotal)}
          </AppText>
        </View>
        <View testID="invoice-taxes" style={styles.totalRow}>
          <AppText variant="rowSubtitle" color="bookingDetail.text" style={styles.flex}>
            {v.taxes(invoice.taxRatePercent)}
          </AppText>
          <AppText variant="spotButton" color="bookingDetail.title">
            {formatIndianNumber(invoice.taxes)}
          </AppText>
        </View>
      </View>
      <View testID="invoice-total" style={styles.band}>
        <AppText variant="cardTitle" color="bookingDetail.title" style={styles.flex}>
          {paid ? v.totalPaid : v.totalAmount}
        </AppText>
        <AppText variant="bookingTitle" color="bookingDetail.title">
          {formatInr(invoice.totalAmount, { space: false })}
        </AppText>
      </View>
      {unpaid ? (
        <>
          <View testID="invoice-methods" accessibilityRole="radiogroup" accessibilityLabel={v.paymentMethod} style={styles.methods}>
            <MethodCard
              method="online"
              selected={method === 'online'}
              onSelect={() => setMethod('online')}
              icon={CreditCardIcon}
              label={v.payOnline}
              rewardPoints={invoice.rewardPointsOnline}
            />
            <MethodCard method="center" selected={method === 'center'} onSelect={() => setMethod('center')} icon={StoreIcon} label={v.payAtCenter} />
          </View>
          {method === 'center' && (
            <Pressable
              testID="invoice-upload"
              onPress={soon}
              accessibilityRole="button"
              accessibilityLabel={v.upload}
              accessibilityHint={v.uploadHint}
              style={({ pressed }) => [styles.upload, pressed && styles.pressed]}
            >
              <CloudUploadIcon width={28} height={28} color={colors.bookingDetail.accent} />
              <View>
                <AppText variant="centreName" color="bookingDetail.accent">
                  {v.upload}
                </AppText>
                <AppText variant="meta" color="bookingDetail.muted" style={styles.center}>
                  {v.uploadHint}
                </AppText>
              </View>
            </Pressable>
          )}
        </>
      ) : (
        <View style={styles.buttons}>
          <DetailButton testID="invoice-download" label={v.download} icon={DownloadIcon} onPress={soon} shrink style={styles.wide} />
          <DetailButton testID="invoice-share" label={v.share} icon={ShareIcon} onPress={soon} style={styles.flex} />
          <DetailButton testID="invoice-print" label={v.print} icon={PrinterIcon} onPress={soon} style={styles.flex} />
        </View>
      )}
    </View>
  );
}

const makeStyles = (theme: Theme) => {
  const { colors, radius } = theme;
  return StyleSheet.create({
    panel: { ...makeInnerCard(theme), gap: 6 },
    flex: { flex: 1 },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.bookingDetail.divider, marginVertical: 4 },
    tableHead: { flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.sm, backgroundColor: colors.bookingDetail.tableHeader },
    line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.bookingDetail.divider },
    round: { borderRadius: 15 },
    totals: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.bookingDetail.divider, paddingTop: 6, gap: 4 },
    totalRow: { flexDirection: 'row', alignItems: 'center' },
    band: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.md, backgroundColor: colors.bookingDetail.band },
    buttons: { flexDirection: 'row', gap: 6, marginTop: 6 },
    wide: { flex: 1.9 },
    methods: { flexDirection: 'row', gap: 10, marginTop: 6 },
    method: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 56, paddingHorizontal: 8, paddingVertical: 8, borderRadius: radius.md },
    methodSelected: { backgroundColor: colors.bookingDetail.primary, borderWidth: 1, borderColor: colors.bookingDetail.primary },
    methodIdle: { backgroundColor: colors.bookingDetail.card, borderWidth: 1, borderColor: colors.bookingDetail.outline },
    methodTitle: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
    reward: { textAlign: 'center' },
    rewardBadge: { width: 14, height: 14, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bookingDetail.rewardBadge },
    /** The selected card's check: top-right, out of the content's way. */
    check: { marginLeft: 4 },
    flexShrink: { flexShrink: 1 },
    upload: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
      minHeight: 72,
      marginTop: 4,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.bookingDetail.dashed,
    },
    center: { textAlign: 'center' },
    pressed: { opacity: 0.8 },
  });
};
