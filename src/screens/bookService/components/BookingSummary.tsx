import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import type { CatalogItem } from '@/services/bookingTypes';
import type { RequestType } from '@/store/bookingWizardStore';
import { useThemedStyles, type Theme } from '@/theme';
import { effectivePrice, formatRupees, totalPrice } from '@/utils/booking/price';

const t = strings.bookService.service;

type Props = { requestType: RequestType; items: readonly CatalogItem[]; talkToTechnician: boolean; concern: string };

/**
 * "Booking summary" (web): the selected items with their price (discounted ?? price) and the total; for a
 * concern, the request type ("Raise your concern" / "Talk to Technician") and no price; then the estimate note.
 */
function BookingSummary({ requestType, items, talkToTechnician, concern }: Props) {
  const styles = useThemedStyles(makeStyles);
  const concernMode = requestType === 'concern';
  return (
    <View testID="booking-summary" style={styles.card}>
      <AppText variant="sectionTitleSmall" color="booking.title">
        {t.summaryTitle}
      </AppText>
      {concernMode ? (
        <View style={styles.line}>
          <AppText variant="body" color="booking.subtitle">
            {t.summaryRequestType}
          </AppText>
          <AppText testID="booking-summary-type" variant="body" color="booking.title">
            {talkToTechnician && !concern.trim() ? t.summaryTechnician : t.summaryConcern}
          </AppText>
        </View>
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
              {t.summaryTotal}
            </AppText>
            <AppText testID="booking-summary-total" variant="rowTitle" color="booking.title">
              {formatRupees(totalPrice(items))}
            </AppText>
          </View>
        </>
      )}
      {concernMode && talkToTechnician && !!concern.trim() && (
        <AppText testID="booking-summary-technician" variant="body" color="booking.title" style={styles.line}>
          {t.summaryTechnician}
        </AppText>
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
    total: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.booking.divider, paddingTop: 10 },
    note: { marginTop: 12 },
  });
