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
 * price (discounted ?? price) and the running subtotal; for a concern its text; "Talk to Technician" when
 * chosen (step 3); then the web's estimate note. Reads the wizard itself (never the address / phone text,
 * so typing on step 4 doesn't re-render it).
 */
function BookingSummary({ style }: { style?: StyleProp<ViewStyle> }) {
  const styles = useThemedStyles(makeStyles);
  const { requestType, serviceIds, concernText, talkToTechnician } = useBookingWizardStore(
    useShallow(s => ({
      requestType: s.requestType,
      serviceIds: s.serviceIds,
      concernText: s.concernText,
      talkToTechnician: s.talkToTechnician,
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
      <AppText variant="sectionTitleSmall" color="booking.title">
        {t.summaryTitle}
      </AppText>
      <View style={styles.line}>
        <AppText variant="body" color="booking.subtitle">
          {t.summaryRequestType}
        </AppText>
        <AppText testID="booking-summary-type" variant="body" color="booking.title">
          {REQUEST_TYPE_LABEL[requestType]}
        </AppText>
      </View>

      {requestType === 'concern' ? (
        <AppText testID="booking-summary-concern" variant="body" color={concern ? 'booking.text' : 'booking.subtitle'} style={styles.concern} numberOfLines={3}>
          {concern || t.summaryNoConcern}
        </AppText>
      ) : items.length === 0 ? (
        <AppText variant="body" color="booking.subtitle" style={styles.line}>
          {t.summaryNothing}
        </AppText>
      ) : (
        <>
          {items.map(i => (
            <View key={i.id} style={styles.line}>
              <AppText variant="body" color="booking.subtitle" style={styles.name}>
                {i.name}
              </AppText>
              <AppText variant="body" color="booking.title">
                {formatRupees(effectivePrice(i))}
              </AppText>
            </View>
          ))}
          <View style={[styles.line, styles.total]}>
            <AppText variant="rowTitle" color="booking.title">
              {t.summarySubtotal}
            </AppText>
            <AppText testID="booking-summary-total" variant="rowTitle" color="booking.title">
              {formatRupees(totalPrice(items))}
            </AppText>
          </View>
        </>
      )}

      {talkToTechnician && (
        <View testID="booking-summary-technician" style={styles.line}>
          <AppText variant="body" color="booking.subtitle">
            {t.talkToTechnician}
          </AppText>
          <AppText variant="body" color="booking.title">
            {t.summaryTechnicianOn}
          </AppText>
        </View>
      )}
      <AppText variant="hint" color="booking.subtitle" style={styles.note}>
        {t.summaryNote}
      </AppText>
    </View>
  );
}

export default memo(BookingSummary);

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    card: { marginTop: 16, padding: 16, borderRadius: radius.md, backgroundColor: colors.booking.card },
    line: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, gap: 12 },
    name: { flex: 1 },
    concern: { marginTop: 6 },
    total: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.booking.divider, paddingTop: 10 },
    note: { marginTop: 12 },
  });
