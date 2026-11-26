import React, { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import AppText from '@/components/AppText';
import LinkButton from '@/components/LinkButton';
import { strings } from '@/constants/strings';
import { useBookingCatalogs } from '@/hooks/booking/useBookingData';
import type { BookServiceStackScreenProps } from '@/navigation/types';
import type { CatalogItem, CatalogService } from '@/services/bookingTypes';
import { useBookingWizardStore, type RequestType } from '@/store/bookingWizardStore';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { canContinueService } from '@/utils/booking/rules';
import { categoryLabel } from '@/utils/booking/status';
import BookingLayout from './components/BookingLayout';
import BookingSummary from './components/BookingSummary';
import CatalogRow from './components/CatalogRow';
import ConcernPanel from './components/ConcernPanel';
import SectionHeading from './components/SectionHeading';
import SelectableCard from './components/SelectableCard';
import SelectionIndicator from './components/SelectionIndicator';

const t = strings.bookService.service;

/** The web's three request types, in its order. */
const TYPES: { type: RequestType; title: string; subtitle: string }[] = [
  { type: 'packages', title: t.packagesCard, subtitle: t.packagesCardSubtitle },
  { type: 'concern', title: t.concernCard, subtitle: t.concernCardSubtitle },
  { type: 'custom', title: t.customCard, subtitle: t.customCardSubtitle },
];

/** Custom services grouped by category (title-cased labels), in the catalogue's order. */
export function groupByCategory(services: readonly CatalogService[]): { label: string; items: CatalogService[] }[] {
  const groups = new Map<string, CatalogService[]>();
  for (const s of services) {
    const label = categoryLabel(s.categoryName);
    groups.set(label, [...(groups.get(label) ?? []), s]);
  }
  return [...groups].map(([label, items]) => ({ label, items }));
}

/**
 * Step 2 – Choose Service (step2.svg look; the web's three request types): Packages (catalogue, multi
 * select, discounted price + struck list price, included services), Raise your concern ("Talk to
 * Technician" above the 500-character box, Speak when available) and Custom service (grouped by
 * category). Then the "Booking summary". Next needs ≥ 1 package, ≥ 1 service, or a concern / Talk to
 * Technician, for the chosen type.
 */
export default function ChooseServiceScreen({ navigation }: BookServiceStackScreenProps<'BookServices'>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const requestType = useBookingWizardStore(s => s.requestType);
  const packageIds = useBookingWizardStore(s => s.packageIds);
  const serviceIds = useBookingWizardStore(s => s.serviceIds);
  const concernText = useBookingWizardStore(s => s.concernText);
  const talkToTechnician = useBookingWizardStore(s => s.talkToTechnician);
  const { setRequestType, togglePackage, toggleService, setConcern, toggleTalkToTechnician } = useBookingWizardStore.getState();
  const { packages, services } = useBookingCatalogs();
  const canContinue = canContinueService({ requestType, packageIds, serviceIds, concernText, talkToTechnician });
  const groups = useMemo(() => groupByCategory(services.data ?? []), [services.data]);

  const selectedItems: CatalogItem[] =
    requestType === 'packages'
      ? (packages.data ?? []).filter(p => packageIds.includes(p.id))
      : requestType === 'custom'
        ? (services.data ?? []).filter(s => serviceIds.includes(s.id))
        : [];

  const active = requestType === 'packages' ? packages : services;

  return (
    <BookingLayout
      testID="book-services"
      step={2}
      onBack={() => navigation.goBack()}
      onPrimary={() => navigation.navigate('BookCentre')}
      primaryDisabled={!canContinue}
    >
      <SectionHeading title={t.title} subtitle={t.subtitle} />

      <View style={styles.types} accessibilityRole="radiogroup" accessibilityLabel={t.modeA11y}>
        {TYPES.map(m => {
          const selected = requestType === m.type;
          return (
            <SelectableCard
              key={m.type}
              testID={`service-mode-${m.type}`}
              role="radio"
              selected={selected}
              onPress={() => setRequestType(m.type)}
              accessibilityLabel={`${m.title}, ${m.subtitle}`}
              style={styles.type}
            >
              <SelectionIndicator kind="radio" selected={selected} />
              <View style={styles.typeText}>
                <AppText variant="rowTitle" color="booking.title">
                  {m.title}
                </AppText>
                <AppText variant="rowSubtitle" color="booking.meta" style={styles.typeSubtitle}>
                  {m.subtitle}
                </AppText>
              </View>
            </SelectableCard>
          );
        })}
      </View>

      <View style={styles.panel}>
        {requestType === 'concern' ? (
          <ConcernPanel
            value={concernText}
            onChange={setConcern}
            talkToTechnician={talkToTechnician}
            onToggleTechnician={toggleTalkToTechnician}
          />
        ) : active.isLoading ? (
          <ActivityIndicator testID="catalog-loading" accessibilityLabel={t.servicesLoading} color={colors.input.lightSpinner} style={styles.loading} />
        ) : active.isError && !active.data ? (
          <View testID="catalog-error" style={styles.state}>
            <AppText variant="body" color="booking.subtitle">
              {strings.bookService.loadError}
            </AppText>
            <LinkButton label={strings.bookService.retry} onPress={() => active.refetch()} />
          </View>
        ) : requestType === 'packages' ? (
          <View testID="packages-panel">
            <SectionHeading title={t.packagesTitle} subtitle={t.packagesSubtitle} />
            <View style={styles.list}>
              {(packages.data ?? []).map(p => (
                <CatalogRow
                  key={p.id}
                  testID={`package-${p.id}`}
                  item={p}
                  included={p.serviceNames}
                  selected={packageIds.includes(p.id)}
                  onToggle={togglePackage}
                />
              ))}
              {!packages.data?.length && (
                <AppText variant="body" color="booking.subtitle">
                  {t.emptyCatalog}
                </AppText>
              )}
            </View>
          </View>
        ) : (
          <View testID="custom-panel">
            <SectionHeading title={t.customTitle} subtitle={t.customSubtitle} />
            {groups.map(g => (
              <View key={g.label} style={styles.group}>
                <AppText testID={`category-${g.label}`} variant="fieldLabel" color="booking.subtitle">
                  {g.label}
                </AppText>
                <View style={styles.list}>
                  {g.items.map(s => (
                    <CatalogRow key={s.id} testID={`service-${s.id}`} item={s} selected={serviceIds.includes(s.id)} onToggle={toggleService} />
                  ))}
                </View>
              </View>
            ))}
            {!groups.length && (
              <AppText variant="body" color="booking.subtitle" style={styles.state}>
                {t.emptyCatalog}
              </AppText>
            )}
          </View>
        )}
      </View>

      <BookingSummary requestType={requestType} items={selectedItems} talkToTechnician={talkToTechnician} concern={concernText} />
    </BookingLayout>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    types: { gap: 8, marginTop: 20 },
    type: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 16 },
    typeText: { marginLeft: 12, flex: 1 },
    typeSubtitle: { marginTop: 2 },
    panel: { marginTop: 24, padding: 16, borderRadius: radius.md, backgroundColor: colors.booking.card },
    list: { marginTop: 12, gap: 8 },
    group: { marginTop: 20 },
    loading: { marginVertical: 24 },
    state: { marginVertical: 16, alignItems: 'center' },
  });
