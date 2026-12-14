import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import CarIcon from '@/assets/icons/dashboard/car.svg';
import PinIcon from '@/assets/icons/book-service/pin.svg';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { LatLng } from '@/utils/booking/haversine';

export type MapPreviewProps = {
  /** "AutoCare Garage": the destination pin's label (+ "Service Center"). */
  destinationName: string;
  /** "2.3": km between the driver and the pickup (the bubble). */
  driverDistanceLabel: string;
  /** For the maps SDK (next phase); the placeholder ignores them. */
  driverLocation?: LatLng | null;
  destination?: LatLng | null;
  testID?: string;
};

/** Area names drawn on the placeholder (its own illustration, not real map data). */
const AREAS = [
  { label: 'Gachibowli', left: '6%', top: '24%' },
  { label: 'Kondapur', left: '20%', top: '84%' },
  { label: 'Hitec City', left: '50%', top: '72%' },
] as const;

/**
 * Static route preview (04) until a maps SDK is added: a drawn placeholder with the driver's car, the
 * "Driver · 2.3 km away" bubble, the route and the destination pin. Takes the real props already.
 */
export default function MapPreview({ destinationName, driverDistanceLabel, testID }: MapPreviewProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const c = colors.bookingDetail;
  return (
    <View testID={testID} style={styles.map} accessible accessibilityRole="image" accessibilityLabel={t.pickupDrop.mapA11y(destinationName)}>
      <Svg width="100%" height="100%" viewBox="0 0 320 120" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={320} height={120} fill={c.mapLand} />
        <Path d="M-10 30 C 20 20, 30 50, 10 70 S -10 90, -10 90 Z" fill={c.mapWater} />
        <Path d="M250 80 C 270 70, 300 85, 290 105 S 250 110, 250 80 Z" fill={c.mapWater} />
        <Path d="M60 85 C 80 75, 110 90, 100 110 L 50 115 Z" fill={c.mapPark} />
        <Path d="M180 5 C 200 0, 225 15, 210 30 S 170 25, 180 5 Z" fill={c.mapPark} />
        <Path d="M0 55 L 320 40 M 90 0 L 120 120 M 200 0 L 170 120 M 0 100 L 320 95 M 260 0 L 300 120" stroke={c.mapRoad} strokeWidth={5} />
        <Path d="M240 120 L 320 50" stroke={c.mapHighway} strokeWidth={3} />
        <Path d="M38 86 L 70 98 L 120 88 L 150 76 L 165 82 L 200 80 L 225 60 L 245 48 L 262 46" stroke={c.mapRoute} strokeWidth={3} fill="none" strokeLinejoin="round" />
      </Svg>
      {AREAS.map(a => (
        <AppText key={a.label} variant="meta" color="bookingDetail.mapLabel" style={[styles.area, { left: a.left, top: a.top }]} maxFontSizeMultiplier={1}>
          {a.label}
        </AppText>
      ))}
      <View style={styles.car}>
        <CarIcon width={14} height={14} color={c.onPrimary} />
      </View>
      <View style={styles.driverBubble}>
        <AppText variant="spotCount" color="bookingDetail.text" maxFontSizeMultiplier={1}>
          {t.pickupDrop.driverBubble}
        </AppText>
        <AppText testID={testID ? `${testID}-driver` : undefined} variant="spotCount" color="bookingDetail.text" maxFontSizeMultiplier={1}>
          {t.pickupDrop.driverAway(driverDistanceLabel)}
        </AppText>
      </View>
      <View style={styles.pin}>
        <PinIcon width={24} height={24} color={c.mapPin} />
      </View>
      <View style={styles.destBubble}>
        <AppText testID={testID ? `${testID}-destination` : undefined} variant="spotCount" color="bookingDetail.text" numberOfLines={1} maxFontSizeMultiplier={1}>
          {destinationName}
        </AppText>
        <AppText variant="spotCount" color="bookingDetail.text" maxFontSizeMultiplier={1}>
          {t.pickupDrop.serviceCenterSuffix}
        </AppText>
      </View>
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) => {
  const bubble = {
    position: 'absolute' as const,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.bookingDetail.mapBubble,
    shadowColor: colors.bookingDetail.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  };
  return StyleSheet.create({
    map: { height: 120, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bookingDetail.mapLand },
    area: { position: 'absolute' },
    /** Markers sit on the route's ends: (38, 86) and (262, 46) of the 320 x 120 drawing. */
    car: {
      position: 'absolute',
      left: '11.9%',
      top: '71.7%',
      marginLeft: -12,
      marginTop: -12,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.bookingDetail.mapRoute,
      alignItems: 'center',
      justifyContent: 'center',
    },
    driverBubble: { ...bubble, left: '18%', top: '40%' },
    pin: { position: 'absolute', left: '81.9%', top: '38.3%', marginLeft: -12, marginTop: -22 },
    destBubble: { ...bubble, right: '21%', top: 6, maxWidth: '52%' },
  });
};
