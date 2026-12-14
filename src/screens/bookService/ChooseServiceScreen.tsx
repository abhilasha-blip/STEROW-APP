import React, { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';
import ListIcon from '@/assets/icons/book-service/list.svg';
import Mic from '@/assets/icons/book-service/mic.svg';
import AppText from '@/components/AppText';
import LinkButton from '@/components/LinkButton';
import { strings } from '@/constants/strings';
import { useBookingCatalogs } from '@/hooks/booking/useBookingData';
import type { BookServiceStackScreenProps } from '@/navigation/types';
import type { CatalogService } from '@/services/bookingTypes';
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

/**
 * The two request types the app offers (the web's third, Packages, was removed), in the web's order.
 * Icons: the mic on Describe Your Concern (it takes voice input), the list on Select Service.
 */
const TYPES: { type: RequestType; title: string; subtitle: string; icon: React.FC<SvgProps> }[] = [
  { type: 'concern', title: t.concernCard, subtitle: t.concernCardSubtitle, icon: Mic },
  { type: 'custom', title: t.customCard, subtitle: t.customCardSubtitle, icon: ListIcon },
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
 * Step 2 – Choose Service (step2.svg look): two request types. Describe Your Concern (required 500-character
 * box with a live counter, Speak = speech to text into the box) → `service_bookings.concern_text`; Select
 * Service (`booking_service_catalog` grouped by category_name, multi select, discounted price + struck list
 * price) → one `booking_packages` row each. Then the "Booking summary" (running subtotal). Next needs a
 * non-empty concern or ≥ 1 service, for the chosen type.
 */
export default function ChooseServiceScreen({ navigation }: BookServiceStackScreenProps<'BookServices'>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const requestType = useBookingWizardStore(s => s.requestType);
  const serviceIds = useBookingWizardStore(s => s.serviceIds);
  // A boolean, not the concern text: typing a concern doesn't re-render this step.
  const canContinue = useBookingWizardStore(canContinueService);
  const { setRequestType, toggleService } = useBookingWizardStore.getState();
  const { services } = useBookingCatalogs();
  const groups = useMemo(() => groupByCategory(services.data ?? []), [services.data]);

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
          const Icon = m.icon;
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
              <View testID={`service-mode-${m.type}-icon`} style={styles.typeIcon}>
                <Icon width={20} height={20} color={colors.booking.link} />
              </View>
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
          <ConcernPanel />
        ) : services.isLoading ? (
          <ActivityIndicator testID="catalog-loading" accessibilityLabel={t.servicesLoading} color={colors.input.lightSpinner} style={styles.loading} />
        ) : services.isError && !services.data ? (
          <View testID="catalog-error" style={styles.state}>
            <AppText variant="body" color="booking.subtitle">
              {strings.bookService.loadError}
            </AppText>
            <LinkButton label={strings.bookService.retry} onPress={() => services.refetch()} />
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

      <BookingSummary />
    </BookingLayout>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    types: { gap: 8, marginTop: 20 },
    type: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 16 },
    typeIcon: {
      width: 36,
      height: 36,
      marginLeft: 12,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.booking.background,
    },
    typeText: { marginLeft: 12, flex: 1 },
    typeSubtitle: { marginTop: 2 },
    panel: { marginTop: 24, padding: 16, borderRadius: radius.md, backgroundColor: colors.booking.card },
    list: { marginTop: 12, gap: 8 },
    group: { marginTop: 20 },
    loading: { marginVertical: 24 },
    state: { marginVertical: 16, alignItems: 'center' },
  });
