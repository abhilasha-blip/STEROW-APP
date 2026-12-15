import React, { memo, useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { useBookingCatalogs } from '@/hooks/booking/useBookingData';
import type { CatalogItem } from '@/services/bookingTypes';
import { useBookingWizardStore, type RequestType } from '@/store/bookingWizardStore';
import { useThemedStyles, type Theme } from '@/theme';
import { effectivePrice, formatRupees, totalPrice } from '@/utils/booking/price';

const t = strings.bookService.service;

export const REQUEST_TYPE_LABEL: Record<RequestType, string> = {
  concern: t.concernCard,
  custom: t.customCard,
};

/**
 * "Booking summary" (steps 2–4): the request type; for Select Service the selected services with their
 * price (discounted ?? price) and the running subtotal; for a concern its text; then the web's estimate
 * note. Reads the wizard itself (never the address / phone text,
 * so typing on step 4 doesn't re-render it).
 */
function BookingSummary({ style }: { style?: StyleProp<ViewStyle> }) {
  const styles = useThemedStyles(makeStyles);
  const { requestType, serviceIds, concernText } = useBookingWizardStore(
    useShallow(s => ({
      requestType: s.requestType,
      serviceIds: s.serviceIds,
      concernText: s.concernText,
    })),
  );
  const { services } = useBookingCatalogs();
  const items: CatalogItem[] = useMemo(
    () => (requestType === 'custom' ? (services.data ?? []).filter(s => serviceIds.includes(s.id)) : []),
    [requestType, serviceIds, services.data],
  );
  const concern = concernText.trim();

  return (
    <View testID="booking-summary" style={[styles.card, style]}>
      <AppText variant="sectionTitleSmall" color="booking.title" style={styles.title}>
        {t.summaryTitle}
      </AppText>
      <SummaryRow label={t.summaryRequestType} first>
        <AppText testID="booking-summary-type" variant="body" color="booking.title">
          {REQUEST_TYPE_LABEL[requestType]}
        </AppText>
      </SummaryRow>

      {requestType === 'concern' ? (
        <SummaryRow label={t.summaryConcern}>
          <AppText testID="booking-summary-concern" variant="body" color={concern ? 'booking.text' : 'booking.subtitle'}>
            {concern || t.summaryNoConcern}
          </AppText>
        </SummaryRow>
      ) : (
        <>
          <SummaryRow label={t.summaryServices}>
            {items.length === 0 ? (
              <AppText variant="body" color="booking.subtitle">
                {t.summaryNothing}
              </AppText>
            ) : (
              items.map(i => (
                <View key={i.id} testID={`booking-summary-service-${i.id}`} style={styles.item}>
                  <AppText variant="body" color="booking.title" style={styles.itemName}>
                    {i.name}
                  </AppText>
                  <AppText variant="body" color="booking.title">
                    {formatRupees(effectivePrice(i))}
                  </AppText>
                </View>
              ))
            )}
          </SummaryRow>
          {items.length > 0 && (
            <SummaryRow label={t.summarySubtotal}>
              <AppText testID="booking-summary-total" variant="rowTitle" color="booking.title">
                {formatRupees(totalPrice(items))}
              </AppText>
            </SummaryRow>
          )}
        </>
      )}

      <AppText testID="booking-summary-note" variant="hint" color="booking.subtitle" style={styles.note}>
        {t.summaryNote}
      </AppText>
    </View>
  );
}

/** Fixed-width muted label column + a value column that wraps; a thin divider above every row but the first. */
function SummaryRow({ label, first, children }: { label: string; first?: boolean; children: React.ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID="booking-summary-row" style={[styles.row, !first && styles.divided]}>
      <AppText variant="body" color="booking.subtitle" style={styles.label}>
        {label}
      </AppText>
      <View style={styles.value}>{children}</View>
    </View>
  );
}

export default memo(BookingSummary);

/** Label column width: fixed, so every value starts at the same x. */
export const SUMMARY_LABEL_WIDTH = 112;

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    // The same margin / padding / radius as the step's other cards (SlotPickupScreen styles.card).
    card: { marginTop: 24, padding: 16, borderRadius: radius.md, backgroundColor: colors.booking.card },
    title: { marginBottom: 4 },
    row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 10, gap: 12 },
    divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.booking.divider },
    label: { width: SUMMARY_LABEL_WIDTH, flexShrink: 0 },
    value: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: 6 },
    item: { flexDirection: 'row', alignSelf: 'stretch', gap: 8 },
    itemName: { flex: 1, minWidth: 0 },
    note: { marginTop: 8, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.booking.divider },
  });
