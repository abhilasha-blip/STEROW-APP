import React from 'react';
import { StyleSheet, View } from 'react-native';
import RefreshIcon from '@/assets/icons/booking-detail/refresh.svg';
import CheckCircleIcon from '@/assets/icons/check-circle.svg';
import ClockIcon from '@/assets/icons/loyalty/clock.svg';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { BookingTrackService, ServiceItemStatus } from '@/types/bookingDetail';
import { formatDateTimeRelative } from '@/utils/booking/bookingDetailFormat';
import { EmptyState, IconButton, IconTile, StatusChip, makeInnerCard, serviceIcon, useComingSoon, type ChipVariant, type Icon } from './parts';

const k = t.track;

/** Completed (green, check), In Progress (purple, sync), Pending (grey, clock). */
export const TRACK_CHIPS: Record<ServiceItemStatus, { variant: ChipVariant; icon: Icon }> = {
  completed: { variant: 'success', icon: CheckCircleIcon },
  in_progress: { variant: 'info', icon: RefreshIcon },
  pending: { variant: 'muted', icon: ClockIcon },
};

/**
 * F. Track Service (06): "Service Items (5)", "Last updated: Today, 2:18 PM" (one line each) and a refresh button
 * ("Coming soon"); one row per service with its icon tile, name, subtitle and status chip.
 */
export default function TrackServiceSection({ track, now }: { track: BookingTrackService | null; now?: Date }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const soon = useComingSoon();
  if (!track || track.items.length === 0) {
    return <EmptyState title={k.empty} testID="track-empty" />;
  }
  return (
    <View testID="track" style={styles.panel}>
      <View style={styles.head}>
        <AppText variant="cardTitle" color="bookingDetail.title" numberOfLines={1} style={styles.title}>
          {k.items(track.items.length)}
        </AppText>
        <AppText
          testID="track-updated"
          variant="tiny"
          color="bookingDetail.muted"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          style={styles.updated}
        >
          {k.lastUpdated(formatDateTimeRelative(track.lastUpdatedAt, now, { padHour: false }))}
        </AppText>
        <IconButton testID="track-refresh" icon={RefreshIcon} color={colors.bookingDetail.accent} onPress={soon} accessibilityLabel={k.refreshA11y} />
      </View>
      {track.items.map(item => {
        const chip = TRACK_CHIPS[item.status] ?? TRACK_CHIPS.pending;
        return (
          <View key={item.id} testID={`track-${item.id}`} style={styles.row}>
            <IconTile icon={serviceIcon(item.icon)} size={30} iconSize={18} style={styles.round} />
            <View style={styles.flex}>
              <AppText variant="spotButton" color="bookingDetail.title">
                {item.name}
              </AppText>
              <AppText variant="tiny" color="bookingDetail.muted">
                {item.subtitle}
              </AppText>
            </View>
            <StatusChip testID={`track-${item.id}-status`} label={k.status[item.status] ?? k.status.pending} variant={chip.variant} icon={chip.icon} />
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (theme: Theme) => {
  const { colors, radius } = theme;
  return StyleSheet.create({
    panel: { ...makeInnerCard(theme), padding: 8, gap: 6 },
    head: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    flex: { flex: 1 },
    /** One line each: the title keeps its width; "Updated: …" takes what's left (shrinks a little if it must). */
    title: { flexShrink: 0 },
    updated: { flex: 1, textAlign: 'right' },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 8,
      paddingVertical: 6,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.bookingDetail.divider,
    },
    round: { borderRadius: 15 },
  });
};
