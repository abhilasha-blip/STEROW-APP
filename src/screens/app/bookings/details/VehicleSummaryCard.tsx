import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import GaugeIcon from '@/assets/icons/booking-detail/gauge.svg';
import vehiclePlaceholder from '@/assets/images/dashboard/vehicle-placeholder.png';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { BookingDetailHeader } from '@/types/bookingDetail';
import { formatOdometer } from '@/utils/booking/bookingDetailFormat';
import BookingStatusBadge from '../components/BookingStatusBadge';
import { makeDetailCard } from './parts';

/**
 * The vehicle summary (never collapses): "#LD-1028" pill + status chip (the shared status mapper; an
 * addition to the design), vehicle photo frame, name, registration and the odometer pill. No vehicle
 * image source exists yet: the neutral car placeholder fills the frame.
 */
export default function VehicleSummaryCard({ header }: { header: BookingDetailHeader }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID="booking-details-header" style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.pill}>
          <AppText testID="booking-details-no" variant="cardTitle" color="bookingDetail.pillText">
            {t.bookingNo(header.bookingNo)}
          </AppText>
        </View>
        {!!header.status && <BookingStatusBadge status={header.status} testID="booking-details-status" />}
      </View>
      <View style={styles.body}>
        <View style={styles.imageFrame}>
          <Image
            testID="booking-details-vehicle-image"
            source={header.imageUri ? { uri: header.imageUri } : vehiclePlaceholder}
            resizeMode="contain"
            style={styles.image}
            accessible
            accessibilityLabel={t.vehicleImageA11y}
          />
        </View>
        <View style={styles.divider} />
        <View style={styles.info}>
          {!!header.vehicleName && (
            <AppText testID="booking-details-vehicle-name" variant="bookingTitle" color="bookingDetail.title" numberOfLines={2}>
              {header.vehicleName}
            </AppText>
          )}
          {!!header.registrationNumber && (
            <AppText testID="booking-details-registration" variant="cardSubtitle" color="bookingDetail.muted">
              {header.registrationNumber}
            </AppText>
          )}
          {header.odometerKm !== null && (
            <View testID="booking-details-odometer" style={styles.odometer} accessible accessibilityLabel={`${t.odometerLabel} ${formatOdometer(header.odometerKm)}`}>
              <GaugeIcon width={18} height={18} color={colors.bookingDetail.accent} />
              <AppText variant="rowSubtitle" color="bookingDetail.text">
                {`${t.odometerLabel} `}
                <AppText variant="centreName" color="bookingDetail.text">
                  {formatOdometer(header.odometerKm)}
                </AppText>
              </AppText>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const makeStyles = (theme: Theme) => {
  const { colors, radius } = theme;
  return StyleSheet.create({
    card: { ...makeDetailCard(theme), padding: 12, gap: 8 },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    pill: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.bookingDetail.pill },
    body: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    imageFrame: {
      width: 112,
      height: 72,
      borderRadius: radius.md,
      backgroundColor: colors.bookingDetail.background,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    image: { width: 104, height: 64 },
    divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.bookingDetail.divider },
    info: { flex: 1, gap: 4 },
    odometer: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
      backgroundColor: colors.bookingDetail.pill,
    },
  });
};
