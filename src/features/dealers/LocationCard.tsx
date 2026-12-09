import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';
import Pin from '@/assets/icons/book-service/pin.svg';
import ChevronDown from '@/assets/icons/loyalty/chevron-down.svg';
import Directions from '@/assets/icons/loyalty/directions.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import Card from '@/features/common/Card';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { formatDistance } from '@/utils/booking/haversine';
import type { BranchSchedule } from '@/utils/booking/slots';
import { istWeekday, openStatus, upcomingHolidays, weeklyHours } from './hours';

const t = strings.dealers;

type Props = {
  address: string;
  distanceKm: number | null;
  schedule: BranchSchedule | null;
  now: Date;
  canDirect: boolean;
  onDirections: () => void;
};

/** Location: address + Directions, map preview (tap = directions), distance, Open / Closed + weekly hours. */
export default function LocationCard({ address, distanceKm, schedule, now, canDirect, onDirections }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reduced = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const status = schedule ? openStatus(schedule, now) : null;
  const week = schedule ? weeklyHours(schedule) : [];
  const holidays = schedule ? upcomingHolidays(schedule, now) : [];
  const today = istWeekday(now);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: withTiming(expanded ? '180deg' : '0deg', { duration: reduced ? 0 : 200 }) }] }));
  const hasHours = week.some(d => d.hours);

  return (
    <Card style={styles.card} testID="dealer-location">
      <View style={styles.top}>
        <Pin width={22} height={22} color={colors.loyalty.accent} />
        <View style={styles.topText}>
          <AppText variant="cardTitle" color="loyalty.heading" accessibilityRole="header">
            {t.location}
          </AppText>
          {!!address && (
            <AppText testID="dealer-address" variant="meta" color="loyalty.grey" numberOfLines={3} style={styles.address}>
              {address}
            </AppText>
          )}
        </View>
        {canDirect && (
          <Pressable testID="dealer-directions" onPress={onDirections} accessibilityRole="link" accessibilityLabel={t.directionsA11y} hitSlop={8} style={styles.directions}>
            <AppText variant="linkSmall" color="loyalty.accent" maxFontSizeMultiplier={1.2}>
              {t.directions}
            </AppText>
            <Directions width={18} height={18} color={colors.loyalty.accent} />
          </Pressable>
        )}
      </View>

      {canDirect && (
        <Pressable testID="dealer-map" onPress={onDirections} accessibilityRole="button" accessibilityLabel={t.directionsA11y} style={styles.map}>
          <View style={styles.halo} />
          <View style={styles.pin}>
            <Pin width={26} height={26} color={colors.loyalty.mapPin} />
          </View>
        </Pressable>
      )}

      {(distanceKm !== null || status) && (
        <View style={styles.bottom}>
          {distanceKm !== null && (
            <View style={styles.distance}>
              <AppText testID="dealer-distance" variant="sectionTitle" color="loyalty.heading" numberOfLines={1}>
                {formatDistance(distanceKm)}
              </AppText>
            </View>
          )}
          {distanceKm !== null && status && <View style={styles.divider} />}
          {status && (
            <Pressable
              testID="dealer-hours-toggle"
              onPress={() => setExpanded(e => !e)}
              disabled={!hasHours}
              accessibilityRole="button"
              accessibilityLabel={t.hoursA11y(status.open)}
              accessibilityState={{ expanded }}
              style={styles.status}
            >
              <View style={styles.flex}>
                <AppText testID="dealer-open-status" variant="sectionTitle" color={status.open ? 'loyalty.open' : 'loyalty.closed'} numberOfLines={1}>
                  {status.open ? t.openNow : t.closed}
                </AppText>
                <AppText testID="dealer-today-hours" variant="meta" color="loyalty.grey" numberOfLines={2}>
                  {status.holiday ? t.holiday : status.today ?? t.closedToday}
                </AppText>
              </View>
              {hasHours && (
                <Animated.View style={chevron}>
                  <ChevronDown width={24} height={24} color={colors.loyalty.title} />
                </Animated.View>
              )}
            </Pressable>
          )}
        </View>
      )}

      {expanded && (
        <View testID="dealer-week" style={styles.week}>
          {week.map(d => (
            <View key={d.weekday} style={styles.dayRow} accessible accessibilityLabel={`${d.day}, ${d.hours ?? t.closed}`}>
              <AppText variant={d.weekday === today ? 'smallStrong' : 'small'} color="loyalty.text" style={styles.flex}>
                {d.day}
              </AppText>
              <AppText variant={d.weekday === today ? 'smallStrong' : 'small'} color={d.hours ? 'loyalty.text' : 'loyalty.closed'} style={styles.dayHours}>
                {d.hours ?? t.closed}
              </AppText>
            </View>
          ))}
          {holidays.length > 0 && (
            <View testID="dealer-holidays" style={styles.holidays}>
              <AppText variant="smallStrong" color="loyalty.heading">
                {t.upcomingHolidays}
              </AppText>
              {holidays.map(h => (
                <AppText key={h} variant="small" color="loyalty.closed">
                  {h}
                </AppText>
              ))}
            </View>
          )}
        </View>
      )}
    </Card>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    card: { padding: 16 },
    flex: { flex: 1, minWidth: 0 },
    top: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    topText: { flex: 1, minWidth: 0 },
    address: { marginTop: 4 },
    directions: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, marginTop: -10 },
    map: { marginTop: 14, height: 180, borderRadius: radius.md, backgroundColor: colors.loyalty.map, alignItems: 'center', justifyContent: 'center' },
    halo: { position: 'absolute', width: 56, height: 20, borderRadius: 28, backgroundColor: colors.loyalty.mapPinHalo, top: 98 },
    pin: { marginBottom: 18 },
    bottom: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
    distance: { flexShrink: 1, paddingRight: 16, minWidth: 0 },
    divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.loyalty.track, marginRight: 16 },
    status: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 8 },
    week: { marginTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.loyalty.hairline, paddingTop: 10, gap: 6 },
    dayRow: { flexDirection: 'row', gap: 12 },
    dayHours: { flexShrink: 1, textAlign: 'right' },
    holidays: { marginTop: 8, gap: 2 },
  });
