import React, { useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import AppText from '@/components/AppText';
import LightScreen from '@/components/LightScreen';
import LinkButton from '@/components/LinkButton';
import OutlineButton from '@/components/OutlineButton';
import { STATUS_REQUESTED } from '@/constants/bookingEnums';
import { strings } from '@/constants/strings';
import { useAcceptCountdown } from '@/hooks/booking/useAcceptCountdown';
import { useBookingCentres, useBookingDetail } from '@/hooks/booking/useBookingData';
import type { HomeStackScreenProps } from '@/navigation/types';
import { useTheme, useThemedStyles } from '@/theme';
import { formatRupees } from '@/utils/booking/price';
import { statusKey, statusLabel, titleCase } from '@/utils/booking/status';
import { longDate } from '@/utils/booking/time';
import { makeBookingsStyles } from './bookingsStyles';
import BookingStatusBadge from './components/BookingStatusBadge';
import CancelBookingSheet from './components/CancelBookingSheet';
import { slotText } from './MyBookingsScreen';

const t = strings.myBookings;

function Row({ label, value, testID }: { label: string; value: string; testID?: string }) {
  const styles = useThemedStyles(makeBookingsStyles);
  return (
    <View style={styles.row} testID={testID}>
      <AppText variant="rowSubtitle" color="booking.subtitle" style={styles.label}>
        {label}
      </AppText>
      <AppText variant="body" color="booking.text" style={styles.value}>
        {value}
      </AppText>
    </View>
  );
}

function Section({ title, children, testID }: { title: string; children: React.ReactNode; testID?: string }) {
  const styles = useThemedStyles(makeBookingsStyles);
  return (
    <View style={styles.section} testID={testID}>
      <AppText variant="sectionTitleSmall" color="booking.title" style={styles.sectionTitle}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

/**
 * Booking detail (/bookings/:id on the web; no Figma yet): status, the "waiting for the center" countdown
 * (client-side, created_at + 10 min), vehicle, centre (tap to call), slot, logistics, payment, requested
 * services or the concern, pickup / drop legs, driver / technician, the status log (oldest first), and
 * placeholders for estimate and inspections. Reschedule / Cancel / Change drop address are disabled
 * ("Coming soon") until the backend confirms their calls.
 */
export default function BookingDetailScreen({ navigation, route }: HomeStackScreenProps<'BookingDetail'>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeBookingsStyles);
  const q = useBookingDetail(route.params.id);
  const centres = useBookingCentres();
  const [cancelOpen, setCancelOpen] = useState(false);
  const b = q.data;
  const requested = !!b && statusKey(b.status) === STATUS_REQUESTED;
  const countdown = useAcceptCountdown(b?.createdAt ?? null, requested);
  const centre = centres.data?.find(c => c.branchId === b?.branchId);
  const phone = centre?.phone ?? null;

  return (
    <LightScreen testID="booking-detail" title={b ? t.detailTitle(b.bookingNo) : t.title} onBack={() => navigation.goBack()} aboveTabs>
      {q.isLoading ? (
        <ActivityIndicator color={colors.input.lightSpinner} style={styles.state} />
      ) : !b ? (
        <View testID="booking-detail-error" style={styles.state}>
          <AppText variant="body" color="booking.subtitle">
            {t.loadError}
          </AppText>
          <LinkButton label={t.retry} onPress={() => q.refetch()} />
        </View>
      ) : (
        <>
          <View style={styles.cardHeader}>
            <AppText variant="sectionTitle" color="booking.title">
              {b.bookingNo}
            </AppText>
            <BookingStatusBadge status={b.status} testID="booking-detail-status" />
          </View>

          {requested && (
            <View testID="booking-waiting" style={styles.banner}>
              <AppText variant="rowTitle" color="booking.statusPending">
                {countdown ? t.waitingCountdown(countdown) : t.waiting}
              </AppText>
              {!!countdown && (
                <AppText variant="rowSubtitle" color="booking.subtitle">
                  {t.waitingHelp}
                </AppText>
              )}
            </View>
          )}

          <Section title={t.vehicle}>
            <Row label={t.vehicle} value={[b.vehicleNumber, b.vehicleLabel].filter(Boolean).join(' · ') || '—'} />
            {b.odometer !== null && <Row label={t.odometer} value={`${b.odometer} km`} />}
          </Section>

          <Section title={t.centre} testID="booking-detail-centre">
            <AppText variant="body" color="booking.text">
              {[b.centreName, b.branchName].filter(Boolean).join(' - ') || '—'}
            </AppText>
            {!!b.branchAddress && (
              <AppText variant="rowSubtitle" color="booking.subtitle">
                {b.branchAddress}
              </AppText>
            )}
            {!!phone && (
              <LinkButton
                testID="booking-detail-call"
                label={`${t.call} ${phone}`}
                accessibilityLabel={t.callA11y(phone)}
                onPress={() => Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`)}
                style={styles.call}
              />
            )}
          </Section>

          <Section title={t.slot}>
            <Row label={t.slot} value={slotText(b) || '—'} />
            <Row label={t.logistics} value={(b.logisticsMode && (t.modes[b.logisticsMode] ?? titleCase(b.logisticsMode))) || '—'} />
            <Row label={t.payment} value={(b.paymentPreference && (t.payments[b.paymentPreference] ?? titleCase(b.paymentPreference))) || '—'} />
          </Section>

          <Section title={t.requestedServices} testID="booking-detail-services">
            {b.items.map(i => (
              <Row key={i.id} label={i.name} value={i.price !== null ? formatRupees(i.price) : ''} />
            ))}
            {!!b.concernText && <Row label={t.concern} value={b.concernText} testID="booking-detail-concern" />}
            <Row label={t.consultation} value={b.talkToTechnician ? t.talkToTechnician : t.notRequested} />
          </Section>

          <Section title={t.logistics} testID="booking-detail-legs">
            {b.legs.length === 0 ? (
              <AppText variant="body" color="booking.subtitle">
                {strings.bookService.slot.modes.self.title}
              </AppText>
            ) : (
              b.legs.map(l => (
                <View key={l.leg}>
                  <Row
                    label={t.legs[l.leg as 'pickup' | 'drop'] ?? titleCase(l.leg)}
                    value={l.confirmLater ? t.confirmLater : l.addressText || '—'}
                  />
                  <Row label="" value={[l.contactPhone, l.status ? statusLabel(l.status) : t.pending].filter(Boolean).join(' · ')} />
                </View>
              ))
            )}
            <View style={styles.divider} />
            {(['driver', 'technician'] as const).map(role => {
              const s = b.staff.find(x => x.role.toLowerCase() === role);
              return <Row key={role} label={t[role]} value={s ? s.name : t.notAssigned} />;
            })}
          </Section>

          <Section title={t.timeline} testID="booking-detail-timeline">
            {b.history.map(h => (
              <View key={h.id} style={styles.timelineItem}>
                <View style={styles.timelineDot} />
                <View style={styles.timelineBody}>
                  <AppText variant="rowTitle" color="booking.title">
                    {statusLabel(h.to)}
                  </AppText>
                  {!!h.note && (
                    <AppText variant="rowSubtitle" color="booking.subtitle">
                      {h.note}
                    </AppText>
                  )}
                  <AppText variant="hint" color="booking.meta">
                    {longDate(h.at)}
                  </AppText>
                </View>
              </View>
            ))}
          </Section>

          <Section title={t.estimate}>
            <AppText variant="body" color="booking.subtitle">
              {t.noEstimate}
            </AppText>
          </Section>
          <Section title={t.inspections}>
            <AppText variant="body" color="booking.subtitle">
              {t.noInspections}
            </AppText>
          </Section>

          <View style={styles.actions}>
            {[t.reschedule, t.cancel, t.changeDrop].map(label => (
              <View key={label} style={styles.actionDisabled}>
                <OutlineButton testID={`booking-action-${label}`} label={label} disabled onPress={() => setCancelOpen(true)} />
              </View>
            ))}
            <AppText testID="booking-actions-soon" variant="hint" color="booking.subtitle" style={styles.center}>
              {t.comingSoon}
            </AppText>
          </View>
          <CancelBookingSheet visible={cancelOpen} bookingNo={b.bookingNo} onClose={() => setCancelOpen(false)} />
        </>
      )}
    </LightScreen>
  );
}
