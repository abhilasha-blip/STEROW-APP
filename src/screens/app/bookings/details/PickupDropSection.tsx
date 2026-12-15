import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import RouteIcon from '@/assets/icons/booking-detail/route.svg';
import PhoneIcon from '@/assets/icons/booking-detail/phone-filled.svg';
import PinIcon from '@/assets/icons/booking-detail/pin-filled.svg';
import ClockIcon from '@/assets/icons/loyalty/clock.svg';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import InitialAvatar from '@/features/common/InitialAvatar';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { BookingPickupDrop, LogisticsLeg } from '@/types/bookingDetail';
import MapPreview from './MapPreview';
import { EmptyState, IconButton, useComingSoon } from './parts';

const p = t.pickupDrop;
const km = (n: number) => n.toFixed(1);

function DashedLine({ color }: { color: string }) {
  return (
    <View style={dashStyles.line}>
      <Svg width={2} height="100%">
        <Line x1={1} y1={0} x2={1} y2="100%" stroke={color} strokeWidth={1.5} strokeDasharray="4 4" />
      </Svg>
    </View>
  );
}
const dashStyles = StyleSheet.create({ line: { flex: 1, width: 2, marginVertical: 4 } });

/** One leg: pin (+ dashed line to the next leg), address, the driver card and the live route preview. */
function Leg({ leg, centreName, last }: { leg: LogisticsLeg; centreName: string; last: boolean }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const soon = useComingSoon();
  const pickup = leg.leg === 'pickup';
  const c = colors.bookingDetail;
  return (
    <View testID={`leg-${leg.leg}`} style={styles.leg}>
      <View style={styles.rail}>
        <View style={[styles.pinCircle, { backgroundColor: pickup ? c.pickupPinBg : c.dropPinBg }]}>
          <PinIcon width={18} height={18} color={pickup ? c.pickupPin : c.dropPin} />
        </View>
        {/* The rail runs on past the pickup even when it is the only leg (design 04). */}
        {(!last || pickup) && <DashedLine color={c.timeline} />}
      </View>
      <View style={[styles.legBody, !last && styles.legBodyGap]}>
        <AppText variant="rowSubtitle" color="bookingDetail.muted">
          {pickup ? p.pickupAddress : p.dropAddress}
        </AppText>
        {leg.confirmLater ? (
          <>
            <AppText testID={`leg-${leg.leg}-address`} variant="rowSubtitle" color="bookingDetail.subtle">
              {p.confirmLater}
            </AppText>
            {!pickup && (
              <Pressable testID="leg-drop-change" onPress={soon} accessibilityRole="button" accessibilityLabel={p.changeDrop} style={styles.textButton}>
                <AppText variant="linkSmall" color="bookingDetail.accent">
                  {p.changeDrop}
                </AppText>
              </Pressable>
            )}
          </>
        ) : (
          <AppText testID={`leg-${leg.leg}-address`} variant="rowSubtitle" color="bookingDetail.title">
            {leg.addressText}
          </AppText>
        )}
        {leg.driver ? (
          <View style={styles.driverCard}>
            <View testID={`leg-${leg.leg}-driver`} style={styles.driverRow}>
              <InitialAvatar name={leg.driver.name} size={48} max={2} />
              <View style={styles.driverText}>
                <AppText variant="centreName" color="bookingDetail.title">
                  {leg.driver.name}
                </AppText>
                <AppText variant="meta" color="bookingDetail.muted">
                  {p.driverRole}
                </AppText>
              </View>
              <IconButton
                testID={`leg-${leg.leg}-call`}
                icon={PhoneIcon}
                color={c.accent}
                bordered
                onPress={soon}
                accessibilityLabel={p.callA11y(leg.driver.name)}
              />
            </View>
            {leg.tracking && (
              <>
                <View style={styles.mapWrap}>
                  <MapPreview testID={`leg-${leg.leg}-map`} destinationName={centreName} driverDistanceLabel={km(leg.tracking.driverDistanceKm)} />
                </View>
                <View style={styles.stats}>
                  <View testID={`leg-${leg.leg}-eta`} style={styles.stat} accessible>
                    <ClockIcon width={22} height={22} color={c.accent} />
                    <View>
                      <AppText variant="meta" color="bookingDetail.muted">
                        {p.eta}
                      </AppText>
                      <AppText variant="bookingTitle" color="bookingDetail.text">
                        {p.etaValue(leg.tracking.etaMinutes)}
                      </AppText>
                    </View>
                  </View>
                  <View style={styles.statDivider} />
                  <View testID={`leg-${leg.leg}-distance`} style={styles.stat} accessible>
                    <RouteIcon width={22} height={22} color={c.accent} />
                    <View>
                      <AppText variant="meta" color="bookingDetail.muted">
                        {p.distance}
                      </AppText>
                      <AppText variant="bookingTitle" color="bookingDetail.text">
                        {p.distanceValue(km(leg.tracking.routeDistanceKm))}
                      </AppText>
                    </View>
                  </View>
                </View>
              </>
            )}
          </View>
        ) : (
          pickup &&
          leg.status === 'pending' && (
            <AppText testID="leg-pickup-driver-pending" variant="rowSubtitle" color="bookingDetail.subtle" style={styles.pending}>
              {p.driverPending}
            </AppText>
          )
        )}
      </View>
    </View>
  );
}

/**
 * D. Pickup / Drop (04): a vertical timeline, pickup (green pin) then drop (red pin), each with its
 * address; the driver card (call: "Coming soon") and the static route preview with ETA and distance while
 * a driver is on the way. Drop "to be confirmed later": the note + "Change drop address" ("Coming soon").
 * Self drop & collect: one line instead.
 */
export default function PickupDropSection({ pickupDrop }: { pickupDrop: BookingPickupDrop | null }) {
  const styles = useThemedStyles(makeStyles);
  if (!pickupDrop) {
    return <EmptyState title={p.empty} testID="pickup-drop-empty" />;
  }
  const legs = [pickupDrop.pickup, pickupDrop.drop].filter((l): l is LogisticsLeg => !!l);
  if (pickupDrop.mode === 'self' || legs.length === 0) {
    return (
      <View testID="pickup-drop-self" style={styles.self}>
        <AppText variant="rowTitle" color="bookingDetail.text">
          {p.self}
        </AppText>
        <AppText variant="rowSubtitle" color="bookingDetail.muted">
          {p.selfHelp}
        </AppText>
      </View>
    );
  }
  return (
    <View testID="pickup-drop" style={styles.timeline}>
      {legs.map((leg, i) => (
        <Leg key={leg.leg} leg={leg} centreName={pickupDrop.serviceCenterName} last={i === legs.length - 1} />
      ))}
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    timeline: { paddingTop: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.bookingDetail.divider },
    leg: { flexDirection: 'row', gap: 12 },
    rail: { width: 32, alignItems: 'center', paddingTop: 8 },
    pinCircle: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    legBody: { flex: 1, paddingTop: 8, gap: 2 },
    legBodyGap: { paddingBottom: 12 },
    textButton: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
    driverCard: {
      marginTop: 8,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.bookingDetail.divider,
      backgroundColor: colors.bookingDetail.card,
      overflow: 'hidden',
    },
    driverRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, backgroundColor: colors.bookingDetail.band },
    driverText: { flex: 1 },
    mapWrap: { padding: 8 },
    stats: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 10, paddingTop: 2 },
    stat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
    statDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginHorizontal: 8, backgroundColor: colors.bookingDetail.divider },
    pending: { marginTop: 6 },
    self: { paddingVertical: 12, gap: 4 },
  });
