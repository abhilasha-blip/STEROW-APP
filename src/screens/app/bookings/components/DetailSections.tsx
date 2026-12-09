import React from 'react';
import { View } from 'react-native';
import AppText from '@/components/AppText';
import LinkButton from '@/components/LinkButton';
import { strings } from '@/constants/strings';
import type { Estimate, Inspection, Invoice, Loadable } from '@/services/bookingTypes';
import { useThemedStyles } from '@/theme';
import { formatRupees } from '@/utils/booking/price';
import { estimateItemStatusLabel, titleCase } from '@/utils/booking/status';
import { istDateTime } from '@/utils/booking/time';
import { makeBookingsStyles } from '../bookingsStyles';

const t = strings.myBookings;

/**
 * Booking detail building blocks and the web's read-only sections (Estimate, Service progress,
 * Inspections, Invoice & payment). Nothing here writes: no inspection form, no approve / reject, no
 * View / Download invoice.
 */

export function Row({ label, value, testID }: { label: string; value: string; testID?: string }) {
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

export function Section({ title, children, testID }: { title: string; children: React.ReactNode; testID?: string }) {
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

function Note({ children, testID }: { children: string; testID?: string }) {
  return (
    <AppText testID={testID} variant="body" color="booking.subtitle">
      {children}
    </AppText>
  );
}

/** Only this section failed: the rest of the booking still shows. */
function SectionError({ onRetry, testID }: { onRetry: () => void; testID: string }) {
  return (
    <View testID={testID}>
      <Note>{t.sectionError}</Note>
      <LinkButton label={t.retry} onPress={onRetry} />
    </View>
  );
}

const money = (n: number | null) => (n === null ? null : formatRupees(n));

/** Label / amount rows, skipping amounts the server didn't send. */
function AmountRows({ rows, testID }: { rows: [string, number | null][]; testID?: string }) {
  return (
    <View testID={testID}>
      {rows
        .filter(([, n]) => n !== null)
        .map(([label, n]) => (
          <Row key={label} label={label} value={money(n) ?? ''} />
        ))}
    </View>
  );
}

const L = t.estimateLines;

export function EstimateSection({ estimate, technicianId, onRetry }: { estimate: Loadable<Estimate | null>; technicianId: string | null; onRetry: () => void }) {
  const styles = useThemedStyles(makeBookingsStyles);
  if (!estimate.ok) {
    return (
      <Section title={t.estimate} testID="booking-detail-estimate">
        <SectionError testID="booking-detail-estimate-error" onRetry={onRetry} />
      </Section>
    );
  }
  const e = estimate.data;
  if (!e) {
    return (
      <Section title={t.estimate} testID="booking-detail-estimate">
        {!technicianId && <Note>{t.estimateNeedsTechnician}</Note>}
        <Note>{t.noEstimate}</Note>
      </Section>
    );
  }
  const notes = [e.notes, e.changeNote].filter(Boolean).join(' · ');
  return (
    <Section title={t.estimate} testID="booking-detail-estimate">
      <View style={styles.lineGroup}>
        {e.lines.map((line, i) => (
          <Row key={`${i}-${line.name}`} label={`${i + 1}. ${line.name}`} value={money(line.price) ?? ''} />
        ))}
      </View>
      <View style={styles.divider} />
      <AmountRows
        testID="booking-detail-estimate-totals"
        rows={[
          [L.services, e.services],
          [L.labour, e.labour],
          [L.serviceTax, e.serviceTax],
          [L.spareParts, e.spareParts],
          [L.partsTax, e.partsTax],
          [L.platformFee, e.platformFee],
          [L.total, e.total],
        ]}
      />
      {!!notes && <Note>{notes}</Note>}
      {!!e.status && <Note testID="booking-detail-estimate-status">{e.status}</Note>}
    </Section>
  );
}

/** The estimate's items with their work status ("Todo", …); only once there are items with a status. */
export function ServiceProgressSection({ estimate }: { estimate: Loadable<Estimate | null> }) {
  const lines = estimate.ok && estimate.data ? estimate.data.lines.filter(l => l.status) : [];
  if (!lines.length) {
    return null;
  }
  return (
    <Section title={t.serviceProgress} testID="booking-detail-progress">
      {lines.map((l, i) => (
        <Row key={`${i}-${l.name}`} label={l.name} value={estimateItemStatusLabel(l.status)} />
      ))}
    </Section>
  );
}

export function InspectionsSection({ inspections, onRetry }: { inspections: Loadable<Inspection[]>; onRetry: () => void }) {
  return (
    <Section title={t.inspections} testID="booking-detail-inspections">
      {!inspections.ok ? (
        <SectionError testID="booking-detail-inspections-error" onRetry={onRetry} />
      ) : inspections.data.length === 0 ? (
        <Note>{t.noInspections}</Note>
      ) : (
        inspections.data.map(i => (
          <View key={i.id}>
            <AppText variant="rowTitle" color="booking.title">
              {i.stage ? titleCase(i.stage) : '—'}
            </AppText>
            <AppText variant="rowSubtitle" color="booking.subtitle">
              {t.inspectionMeta(i.odometer === null ? '—' : i.odometer.toLocaleString('en-IN'), i.fuelLevel ?? '—')}
            </AppText>
            {!!i.notes && (
              <AppText variant="rowSubtitle" color="booking.subtitle">
                {i.notes}
              </AppText>
            )}
            <AppText variant="hint" color="booking.meta">
              {istDateTime(i.at)}
            </AppText>
          </View>
        ))
      )}
    </Section>
  );
}

const IL = t.invoiceLines;

/** Shown once there is an invoice (the web shows nothing before that), or when the read failed. */
export function InvoiceSection({ invoices, onRetry }: { invoices: Loadable<Invoice[]>; onRetry: () => void }) {
  const styles = useThemedStyles(makeBookingsStyles);
  if (invoices.ok && invoices.data.length === 0) {
    return null;
  }
  return (
    <Section title={t.invoice} testID="booking-detail-invoice">
      {!invoices.ok ? (
        <SectionError testID="booking-detail-invoice-error" onRetry={onRetry} />
      ) : (
        invoices.data.map((inv, i) => (
          <View key={inv.id} style={styles.lineGroup}>
            {i > 0 && <View style={styles.divider} />}
            <Row label={t.invoiceNo} value={inv.invoiceNo ?? '—'} />
            <AmountRows
              rows={[
                [IL.amount, inv.amount],
                [IL.taxes, inv.taxes],
                [IL.spareParts, inv.spareParts],
                [IL.partsTax, inv.partsTax],
                [IL.platformFee, inv.platformFee],
                [IL.total, inv.total],
              ]}
            />
            {!!(inv.paymentStatus || inv.paymentMethod) && (
              <Note testID={`booking-detail-invoice-${inv.id}-payment`}>
                {[inv.paymentStatus, inv.paymentMethod].filter(Boolean).join(' · ')}
              </Note>
            )}
          </View>
        ))
      )}
    </Section>
  );
}
