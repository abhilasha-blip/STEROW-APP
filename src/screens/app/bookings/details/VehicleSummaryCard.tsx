import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import GaugeIcon from '@/assets/icons/booking-detail/gauge.svg';
import vehiclePlaceholder from '@/assets/images/dashboard/vehicle-placeholder.png';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { BookingDetailHeader } from '@/types/bookingDetail';
import { formatOdometer } from '@/utils/booking/bookingDetailFormat';
import { makeDetailCard } from './parts';

/**
 * The vehicle summary (never collapses): "#LD-1028" pill, vehicle photo frame, name, registration and the
 * odometer pill (no status chip: the designs have none; each section shows its own state). No vehicle
 * image source exists yet: the neutral car placeholder fills the frame.
 */
export default function VehicleSummaryCard({ header }: { header: BookingDetailHeader }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID="booking-details-header" style={styles.card}>
      <View style={styles.pill}>
        <AppText testID="booking-details-no" variant="centreName" color="bookingDetail.pillText">
          {t.bookingNo(header.bookingNo)}
        </AppText>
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
            <AppText testID="booking-details-vehicle-name" variant="sectionTitleSmall" color="bookingDetail.title" numberOfLines={2}>
              {header.vehicleName}
            </AppText>
          )}
          {!!header.registrationNumber && (
            <AppText testID="booking-details-registration" variant="rowSubtitle" color="bookingDetail.muted">
              {header.registrationNumber}
            </AppText>
          )}
          {header.odometerKm !== null && (
            <View testID="booking-details-odometer" style={styles.odometer} accessible accessibilityLabel={`${t.odometerLabel} ${formatOdometer(header.odometerKm)}`}>
              <GaugeIcon width={16} height={16} color={colors.bookingDetail.title} />
              <AppText variant="meta" color="bookingDetail.text">
                {`${t.odometerLabel} `}
                <AppText variant="spotButton" color="bookingDetail.text">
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
    card: { ...makeDetailCard(theme), padding: 12, gap: 6, marginBottom: 8 },
    pill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.bookingDetail.pill },
    body: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    imageFrame: {
      width: 120,
      height: 72,
      borderRadius: radius.md,
      backgroundColor: colors.bookingDetail.background,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    image: { width: 112, height: 64 },
    divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.bookingDetail.divider },
    info: { flex: 1, gap: 2 },
    odometer: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      marginTop: 2,
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: radius.pill,
      backgroundColor: colors.bookingDetail.pill,
    },
  });
};
