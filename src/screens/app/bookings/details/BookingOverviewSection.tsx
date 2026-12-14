import React from 'react';
import { StyleSheet, View } from 'react-native';
import CalendarClockIcon from '@/assets/icons/booking-detail/calendar-clock.svg';
import TruckIcon from '@/assets/icons/booking-detail/truck.svg';
import UserIcon from '@/assets/icons/booking-detail/user.svg';
import StoreIcon from '@/assets/icons/dashboard/store.svg';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { BookingOverview } from '@/types/bookingDetail';
import { formatSlotDay, formatSlotRange } from '@/utils/booking/bookingDetailFormat';
import type { Icon } from './parts';

const o = t.overview;

/** "Tomorrow, 28 Oct 2026 • 2:00 PM – 5:00 PM" (the collapsed row's summary). */
export const overviewSummary = (ov: BookingOverview, now?: Date) =>
  [formatSlotDay(ov.slotDate, now), formatSlotRange(ov.slotStart, ov.slotEnd)].filter(Boolean).join(' • ');

/** "Yes – Pickup: Gachibowli", "Yes" (no pickup leg) or "Not assigned". */
export const driverText = (ov: BookingOverview) =>
  ov.driverAssigned ? (ov.driverPickupArea ? o.driverPickup(ov.driverPickupArea) : o.driverYes) : o.notAssigned;

function Row({ icon: I, label, children, first, testID }: { icon: Icon; label: string; children: React.ReactNode; first?: boolean; testID?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID={testID} style={styles.row} accessible>
      <I width={24} height={24} color={colors.bookingDetail.icon} />
      <View style={[styles.rowBody, !first && styles.rowDivider]}>
        <AppText variant="cardSubtitle" color="bookingDetail.muted" style={styles.label}>
          {label}
        </AppText>
        {first && <View style={styles.vDivider} />}
        <View style={styles.value}>{children}</View>
      </View>
    </View>
  );
}

/** A. Booking Overview (01): slot (relative day + range, two lines), centre, driver, technician. */
export default function BookingOverviewSection({ overview, now }: { overview: BookingOverview; now?: Date }) {
  return (
    <View testID="overview-rows">
      <Row icon={CalendarClockIcon} label={o.slot} first testID="overview-slot">
        <AppText variant="cardSubtitle" color="bookingDetail.text" style={rowValueStyle}>
          {formatSlotDay(overview.slotDate, now)}
        </AppText>
        <AppText variant="cardSubtitle" color="bookingDetail.text" style={rowValueStyle}>
          {formatSlotRange(overview.slotStart, overview.slotEnd)}
        </AppText>
      </Row>
      <Row icon={StoreIcon} label={o.centre} testID="overview-centre">
        <AppText variant="cardSubtitle" color="bookingDetail.text" style={rowValueStyle}>
          {overview.serviceCenterName}
        </AppText>
      </Row>
      <Row icon={TruckIcon} label={o.driver} testID="overview-driver">
        <AppText variant="cardSubtitle" color="bookingDetail.text" style={rowValueStyle}>
          {driverText(overview)}
        </AppText>
      </Row>
      <Row icon={UserIcon} label={o.technician} testID="overview-technician">
        <AppText variant="cardSubtitle" color="bookingDetail.text" style={rowValueStyle}>
          {overview.technicianName ?? o.notAssigned}
        </AppText>
      </Row>
    </View>
  );
}

const rowValueStyle = { textAlign: 'right' } as const;

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
    rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.bookingDetail.divider },
    label: { flexShrink: 0, maxWidth: '48%' },
    vDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.bookingDetail.divider },
    value: { flex: 1, alignItems: 'flex-end' },
  });
