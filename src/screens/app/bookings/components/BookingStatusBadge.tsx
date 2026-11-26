import React, { memo } from 'react';
import { View } from 'react-native';
import AppText from '@/components/AppText';
import { useTheme, useThemedStyles, type ColorToken } from '@/theme';
import { statusKey, statusLabel } from '@/utils/booking/status';
import { makeBookingsStyles } from '../bookingsStyles';

type Tone = 'pending' | 'progress' | 'done' | 'stopped';

/** Display grouping only (the backend's state machine is unverified). Unknown statuses → pending. */
const TONE: Readonly<Record<string, Tone>> = {
  requested: 'pending',
  accepted: 'progress',
  picked_up: 'progress',
  at_service_center: 'progress',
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

const COLORS: Record<Tone, { fg: 'statusPending' | 'statusProgress' | 'statusDone' | 'statusStopped'; bg: 'statusPendingBg' | 'statusProgressBg' | 'statusDoneBg' | 'statusStoppedBg' }> = {
  pending: { fg: 'statusPending', bg: 'statusPendingBg' },
  progress: { fg: 'statusProgress', bg: 'statusProgressBg' },
  done: { fg: 'statusDone', bg: 'statusDoneBg' },
  stopped: { fg: 'statusStopped', bg: 'statusStoppedBg' },
};

/** The booking status pill: mapped label (any unknown value title-cased, never a crash). */
function BookingStatusBadge({ status, testID }: { status: string; testID?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeBookingsStyles);
  const c = COLORS[TONE[statusKey(status)] ?? 'pending'];
  return (
    <View testID={testID} style={[styles.badge, { backgroundColor: colors.booking[c.bg] }]}>
      <View style={[styles.badgeDot, { backgroundColor: colors.booking[c.fg] }]} />
      <AppText variant="tinyStrong" color={`booking.${c.fg}` as ColorToken}>
        {statusLabel(status)}
      </AppText>
    </View>
  );
}

export default memo(BookingStatusBadge);
