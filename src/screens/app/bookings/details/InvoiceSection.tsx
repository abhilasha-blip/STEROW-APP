import React from 'react';
import { StyleSheet, View } from 'react-native';
import DownloadIcon from '@/assets/icons/booking-detail/download.svg';
import PrinterIcon from '@/assets/icons/booking-detail/printer.svg';
import CheckCircleIcon from '@/assets/icons/check-circle.svg';
import ClockIcon from '@/assets/icons/loyalty/clock.svg';
import ShareIcon from '@/assets/icons/loyalty/share-nodes.svg';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useThemedStyles, type Theme } from '@/theme';
import type { BookingInvoice, PaymentStatus } from '@/types/bookingDetail';
import { formatDateTimeIst, formatIndianNumber, formatInr } from '@/utils/booking/bookingDetailFormat';
import { DetailButton, EmptyState, IconTile, StatusChip, serviceIcon, useComingSoon, type ChipVariant, type Icon } from './parts';

const v = t.invoice;

/** Paid (green); unpaid = "Pay on delivery" (amber: online payment was removed); refunded (grey). */
export const INVOICE_CHIPS: Record<PaymentStatus, { label: string; variant: ChipVariant; icon: Icon }> = {
  paid: { label: v.paid, variant: 'success', icon: CheckCircleIcon },
  unpaid: { label: v.payOnDelivery, variant: 'warning', icon: ClockIcon },
  refunded: { label: v.refunded, variant: 'muted', icon: ClockIcon },
};

/**
 * H. Invoice (08): "Invoice" + payment chip, the invoice number and "Issued on", the Service Items table
 * (icon tile, name, subtitle, amount), Subtotal, Taxes (GST 18%), the "Total Paid" band ("Total Payable"
 * while unpaid) and Download Invoice / Share / Print ("Coming soon").
 */
export default function InvoiceSection({ invoice }: { invoice: BookingInvoice | null }) {
  const styles = useThemedStyles(makeStyles);
  const soon = useComingSoon();
  if (!invoice) {
    return <EmptyState title={v.empty} testID="invoice-empty" />;
  }
  const chip = INVOICE_CHIPS[invoice.paymentStatus] ?? INVOICE_CHIPS.unpaid;
  const paid = invoice.paymentStatus === 'paid';
  return (
    <View testID="invoice" style={styles.panel}>
      <View style={styles.titleRow}>
        <AppText variant="sectionTitle" color="bookingDetail.title" style={styles.flex}>
          {v.title}
        </AppText>
        <StatusChip testID="invoice-status" label={chip.label} variant={chip.variant} icon={chip.icon} />
      </View>
      <View style={styles.metaRow}>
        <AppText testID="invoice-no" variant="cardSubtitle" color="bookingDetail.muted" style={styles.flex}>
          {invoice.invoiceNo}
        </AppText>
        <AppText testID="invoice-issued" variant="meta" color="bookingDetail.subtle">
          {v.issuedOn(formatDateTimeIst(invoice.issuedAt))}
        </AppText>
      </View>
      <View style={styles.rule} />
      <AppText variant="rowTitle" color="bookingDetail.text">
        {v.serviceItems}
      </AppText>
      <View style={styles.tableHead}>
        <AppText variant="rowSubtitle" color="bookingDetail.text" style={styles.flex}>
          {v.columnItem}
        </AppText>
        <AppText variant="rowSubtitle" color="bookingDetail.text">
          {v.columnAmount}
        </AppText>
      </View>
      {invoice.lines.map((line, i) => (
        <View key={line.id} testID={`invoice-line-${line.id}`} style={[styles.line, i > 0 && styles.divider]}>
          <IconTile icon={serviceIcon(line.icon)} size={36} iconSize={20} style={styles.round} />
          <View style={styles.flex}>
            <AppText variant="centreName" color="bookingDetail.text">
              {line.name}
            </AppText>
            <AppText variant="meta" color="bookingDetail.muted">
              {line.subtitle}
            </AppText>
          </View>
          <AppText variant="cardSubtitle" color="bookingDetail.text">
            {formatIndianNumber(line.amount)}
          </AppText>
        </View>
      ))}
      <View style={styles.totals}>
        <View testID="invoice-subtotal" style={styles.totalRow}>
          <AppText variant="cardSubtitle" color="bookingDetail.text" style={styles.flex}>
            {v.subtotal}
          </AppText>
          <AppText variant="cardSubtitle" color="bookingDetail.text">
            {formatIndianNumber(invoice.subtotal)}
          </AppText>
        </View>
        <View testID="invoice-taxes" style={styles.totalRow}>
          <AppText variant="cardSubtitle" color="bookingDetail.text" style={styles.flex}>
            {v.taxes(invoice.taxRatePercent)}
          </AppText>
          <AppText variant="cardSubtitle" color="bookingDetail.text">
            {formatIndianNumber(invoice.taxes)}
          </AppText>
        </View>
      </View>
      <View testID="invoice-total" style={styles.band}>
        <AppText variant="bookingTitle" color="bookingDetail.text" style={styles.flex}>
          {paid ? v.totalPaid : v.totalPayable}
        </AppText>
        <AppText variant="sectionTitle" color="bookingDetail.text">
          {formatInr(invoice.totalAmount, { space: false })}
        </AppText>
      </View>
      <View style={styles.buttons}>
        <DetailButton testID="invoice-download" label={v.download} icon={DownloadIcon} onPress={soon} lines={2} style={styles.wide} />
        <DetailButton testID="invoice-share" label={v.share} icon={ShareIcon} onPress={soon} style={styles.flex} />
        <DetailButton testID="invoice-print" label={v.print} icon={PrinterIcon} onPress={soon} style={styles.flex} />
      </View>
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    panel: { gap: 8 },
    flex: { flex: 1 },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.bookingDetail.divider, marginVertical: 4 },
    tableHead: { flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.sm, backgroundColor: colors.bookingDetail.tableHeader },
    line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.bookingDetail.divider },
    round: { borderRadius: 18 },
    totals: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.bookingDetail.divider, paddingTop: 6, gap: 6 },
    totalRow: { flexDirection: 'row', alignItems: 'center' },
    band: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.bookingDetail.band },
    buttons: { flexDirection: 'row', gap: 8, marginTop: 6 },
    wide: { flex: 1.5 },
  });
