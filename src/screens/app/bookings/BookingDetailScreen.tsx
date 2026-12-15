import React, { useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { toUserError } from '@/api/errorMessages';
import AppText from '@/components/AppText';
import LightScreen from '@/components/LightScreen';
import LinkButton from '@/components/LinkButton';
import OutlineButton from '@/components/OutlineButton';
import { ITEM_TYPE, STATUS_REQUESTED } from '@/constants/bookingEnums';
import { strings } from '@/constants/strings';
import { useAcceptCountdown } from '@/hooks/booking/useAcceptCountdown';
import { useBookingCentres, useBookingDetail } from '@/hooks/booking/useBookingData';
import type { BookingsScreenProps } from '@/navigation/types';
import type { StatusEvent } from '@/services/bookingTypes';
import { useTheme, useThemedStyles } from '@/theme';
import { formatRupees } from '@/utils/booking/price';
import { statusKey, statusLabel, titleCase } from '@/utils/booking/status';
import { istDateTime } from '@/utils/booking/time';
import { makeBookingsStyles } from './bookingsStyles';
import BookingStatusBadge from './components/BookingStatusBadge';
import CancelBookingSheet from './components/CancelBookingSheet';
import { EstimateSection, InspectionsSection, InvoiceSection, Row, Section, ServiceProgressSection } from './components/DetailSections';
import { slotText } from './MyBookingsScreen';

const t = strings.myBookings;

/** One optional part of the booking didn't load: say so in place, with Retry (the rest still shows). */
function PartFailed({ part, onRetry }: { part: keyof typeof t.partFailed; onRetry: () => void }) {
  return (
    <View testID={`booking-detail-${part}-failed`}>
      <AppText variant="hint" color="booking.subtitle">
        {t.partFailed[part]}
      </AppText>
      <LinkButton testID={`booking-detail-${part}-retry`} label={t.retry} onPress={onRetry} />
    </View>
  );
}

/** The whole booking didn't load: no internet / session expired as such, otherwise this screen's own text. */
function detailErrorText(error: unknown): string {
  const e = toUserError(error);
  return e.kind === 'network' || e.kind === 'timeout' || e.action === 'GO_SIGN_IN' ? e.userMessage : t.detailLoadError;
}

/** The web's log line: "Requested — Booking created", "Accepted → In service". */
export const timelineText = (h: StatusEvent) =>
  `${h.from ? `${statusLabel(h.from)} → ${statusLabel(h.to)}` : statusLabel(h.to)}${h.note ? ` — ${h.note}` : ''}`;

/**
 * Booking detail (/bookings/:id on the web; no Figma yet): status, "Center hasn't accepted yet" with the
 * countdown (client-side, created_at + 10 min), vehicle, centre (tap to call), slot, logistics, payment,
 * requested services or the concern, pickup / drop legs, driver / technician, then the read-only
 * Inspections, Estimate, Service progress and Invoice & payment, and the status log (oldest first).
 * Actions are disabled ("Coming soon") until the backend confirms their calls: Reschedule, Choose another
 * service center and Change drop address only while Requested; Cancel as before.
 */
export default function BookingDetailScreen({ navigation, route }: BookingsScreenProps<'BookingDetail'>) {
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
  const retry = () => {
    q.refetch();
  };

  return (
    <LightScreen testID="booking-detail" title={b ? t.detailTitle(b.bookingNo) : t.detailLoadingTitle} onBack={() => navigation.goBack()} aboveTabs>
      {q.isLoading ? (
        <ActivityIndicator color={colors.input.lightSpinner} style={styles.state} />
      ) : !b ? (
        <View testID="booking-detail-error" style={styles.state}>
          <AppText variant="body" color="booking.subtitle">
            {detailErrorText(q.error)}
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
            {b.failed.labels && <PartFailed part="labels" onRetry={retry} />}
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
            <Row label={t.logisticsSummary} value={(b.logisticsMode && (t.modes[b.logisticsMode] ?? titleCase(b.logisticsMode))) || '—'} />
            <Row label={t.payment} value={(b.paymentPreference && (t.payments[b.paymentPreference] ?? titleCase(b.paymentPreference))) || '—'} />
          </Section>

          <Section title={t.requestedServices} testID="booking-detail-services">
            {b.failed.items && <PartFailed part="items" onRetry={retry} />}
            {b.items.map(i => (
              <View key={i.id}>
                <Row label={i.type === ITEM_TYPE.package ? `📦 ${i.name}` : i.name} value={i.price !== null ? formatRupees(i.price) : ''} />
                {i.includes.map(name => (
                  <AppText key={name} variant="rowSubtitle" color="booking.subtitle" style={styles.subRow}>
                    {`• ${name}`}
                  </AppText>
                ))}
              </View>
            ))}
            {b.items.length === 0 && !b.concernText && !b.failed.items && (
              <AppText testID="booking-detail-services-none" variant="body" color="booking.subtitle">
                {t.none}
              </AppText>
            )}
            {!!b.concernText && <Row label={t.concern} value={b.concernText} testID="booking-detail-concern" />}
          </Section>

          <Section title={t.logistics} testID="booking-detail-legs">
            {b.failed.legs ? (
              <PartFailed part="legs" onRetry={retry} />
            ) : b.legs.length === 0 ? (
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
            {b.failed.staff ? (
              <PartFailed part="staff" onRetry={retry} />
            ) : (
              (['driver', 'technician'] as const).map(role => {
                const s = b.staff.find(x => x.role.toLowerCase() === role);
                return <Row key={role} label={t[role]} value={s ? s.name : t.notAssigned} />;
              })
            )}
          </Section>

          <InspectionsSection inspections={b.inspections} onRetry={retry} />
          <EstimateSection estimate={b.estimate} technicianId={b.technicianId} onRetry={retry} />
          <ServiceProgressSection estimate={b.estimate} />
          <InvoiceSection invoices={b.invoices} onRetry={retry} />

          <Section title={t.timeline} testID="booking-detail-timeline">
            {b.failed.history && <PartFailed part="history" onRetry={retry} />}
            {b.history.map(h => (
              <View key={h.id} style={styles.timelineItem}>
                <View style={styles.timelineDot} />
                <View style={styles.timelineBody}>
                  <AppText variant="rowTitle" color="booking.title">
                    {timelineText(h)}
                  </AppText>
                  <AppText variant="hint" color="booking.meta">
                    {istDateTime(h.at)}
                  </AppText>
                </View>
              </View>
            ))}
          </Section>

          <View style={styles.actions}>
            {(requested ? [t.reschedule, t.changeCentre, t.cancel, t.changeDrop] : [t.cancel]).map(label => (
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
