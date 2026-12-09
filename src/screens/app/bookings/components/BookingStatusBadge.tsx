import React, { memo } from 'react';
import { View } from 'react-native';
import AppText from '@/components/AppText';
import { useTheme, useThemedStyles, type ColorToken } from '@/theme';
import { statusKey, statusLabel } from '@/utils/booking/status';
import { makeBookingsStyles } from '../bookingsStyles';

export type Tone = 'pending' | 'progress' | 'done' | 'stopped';

/** Display grouping only (the backend's state machine is unverified). Unknown statuses → pending. */
const TONE: Readonly<Record<string, Tone>> = {
  requested: 'pending',
  accepted: 'progress',
  picked_up: 'progress',
  at_center: 'progress',
  estimate_sent: 'progress',
  estimate_approved: 'progress',
  in_service: 'progress',
  service_completed: 'done',
  invoiced: 'progress',
  paid: 'done',
  out_for_delivery: 'progress',
  delivered: 'done',
  rejected: 'stopped',
  estimate_rejected: 'stopped',
  cancelled: 'stopped',
};

type Shade = 'Pending' | 'Progress' | 'Done' | 'Stopped';
const SHADE: Record<Tone, Shade> = { pending: 'Pending', progress: 'Progress', done: 'Done', stopped: 'Stopped' };

/** The tint, dot and (darker, >= 4.5:1) text colour of each group. */
export const badgeColors = (tone: Tone) => {
  const s = SHADE[tone];
  return { bg: `status${s}Bg`, dot: `status${s}`, text: `status${s}Text` } as const;
};
export const BADGE_TONES: readonly Tone[] = ['pending', 'progress', 'done', 'stopped'];

/** The booking status pill: mapped label (any unknown value title-cased, never a crash). */
function BookingStatusBadge({ status, testID }: { status: string; testID?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeBookingsStyles);
  const c = badgeColors(TONE[statusKey(status)] ?? 'pending');
  return (
    <View testID={testID} style={[styles.badge, { backgroundColor: colors.booking[c.bg] }]}>
      <View style={[styles.badgeDot, { backgroundColor: colors.booking[c.dot] }]} />
      <AppText variant="tinyStrong" color={`booking.${c.text}` as ColorToken}>
        {statusLabel(status)}
      </AppText>
    </View>
  );
}

export default memo(BookingStatusBadge);
