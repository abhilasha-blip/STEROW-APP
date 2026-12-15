import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, type LayoutChangeEvent, type ScrollView } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import CalculatorIcon from '@/assets/icons/booking-detail/calculator.svg';
import CalendarClockIcon from '@/assets/icons/booking-detail/calendar-clock.svg';
import CameraIcon from '@/assets/icons/booking-detail/camera.svg';
import ClipboardListIcon from '@/assets/icons/booking-detail/clipboard-list.svg';
import FileTextIcon from '@/assets/icons/booking-detail/file-text.svg';
import ImageIcon from '@/assets/icons/booking-detail/image.svg';
import TruckIcon from '@/assets/icons/booking-detail/truck.svg';
import PinIcon from '@/assets/icons/book-service/pin.svg';
import WrenchIcon from '@/assets/icons/dashboard/wrench.svg';
import AppText from '@/components/AppText';
import LightScreen from '@/components/LightScreen';
import LinkButton from '@/components/LinkButton';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useBookingDetailSections } from '@/hooks/booking/useBookingDetailSections';
import { useEstimateDraft, type EstimateDraftApi } from '@/hooks/booking/useEstimateDraft';
import type { BookingsScreenProps } from '@/navigation/types';
import { useTheme, useThemedStyles } from '@/theme';
import { qaAlignOpenSectionEnd } from '@/config/bookingDetail';
import { BOOKING_DETAIL_SECTIONS, type BookingDetailSectionKey, type BookingDetailSections } from '@/types/bookingDetail';
import AccordionSection, { animateNextLayout } from './details/AccordionSection';
import BookingOverviewSection, { overviewSummary } from './details/BookingOverviewSection';
import EstimationsSection from './details/EstimationsSection';
import InspectionsSection from './details/InspectionsSection';
import InvoiceSection from './details/InvoiceSection';
import LogsSection from './details/LogsSection';
import type { Icon } from './details/parts';
import PickupDropSection from './details/PickupDropSection';
import ServiceDetailsSection from './details/ServiceDetailsSection';
import ServiceGallerySection from './details/ServiceGallerySection';
import TrackServiceSection from './details/TrackServiceSection';
import VehicleSummaryCard from './details/VehicleSummaryCard';

const ICONS: Record<BookingDetailSectionKey, Icon> = {
  overview: CalendarClockIcon,
  services: WrenchIcon,
  estimations: CalculatorIcon,
  pickupDrop: TruckIcon,
  inspections: CameraIcon,
  track: PinIcon,
  gallery: ImageIcon,
  invoice: FileTextIcon,
  logs: ClipboardListIcon,
};

/** Gap kept above a section scrolled into view. */
const SCROLL_GAP = 8;

/** One section's body (props in, no data fetching: everything comes from useBookingDetailSections). */
function SectionBody({ sectionKey, data, estimateDraft }: { sectionKey: BookingDetailSectionKey; data: BookingDetailSections; estimateDraft: EstimateDraftApi }) {
  switch (sectionKey) {
    case 'overview':
      return <BookingOverviewSection overview={data.overview} />;
    case 'services':
      return <ServiceDetailsSection services={data.services} />;
    case 'estimations':
      return <EstimationsSection estimation={data.estimation} draft={estimateDraft} />;
    case 'pickupDrop':
      return <PickupDropSection pickupDrop={data.pickupDrop} />;
    case 'inspections':
      return <InspectionsSection inspections={data.inspections} />;
    case 'track':
      return <TrackServiceSection track={data.track} />;
    case 'gallery':
      return <ServiceGallerySection gallery={data.gallery} />;
    case 'invoice':
      return <InvoiceSection invoice={data.invoice} />;
    case 'logs':
      return <LogsSection logs={data.logs} />;
  }
}

/**
 * Booking Details (docs/design/booking-details 01–12): the vehicle summary card, then nine accordion
 * sections (all one scroll, as in the designs), full screen (no tab bar). One section open at a time (default Booking
 * Overview); tapping the open one closes it. Opening scrolls only as far as needed to show the section's
 * end, never past its header, so a short section opens in place with the rows above it still on screen
 * (as in the designs). 200 ms expand / collapse, none under Reduce Motion.
 * UI phase: data from useBookingDetailSections (fixtures), every action shows "Coming soon".
 */
export default function BookingDetailsScreen({ navigation, route }: BookingsScreenProps<'BookingDetails'>) {
  const { bookingId, section } = route.params;
  const { data, isLoading, refetch } = useBookingDetailSections(bookingId);
  /** The customer's local estimate edits: kept while the screen is open, across collapsing the section. */
  const estimateDraft = useEstimateDraft(data?.estimation ?? null);
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<BookingDetailSectionKey | null>(section ?? 'overview');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  /** The section to scroll to once its new layout is known (after it opens). */
  const pendingScroll = useRef<BookingDetailSectionKey | null>(section && section !== 'overview' ? section : null);

  const toggle = useCallback(
    (key: BookingDetailSectionKey) => {
      animateNextLayout(reduced);
      setOpen(current => {
        const next = current === key ? null : key;
        pendingScroll.current = next;
        return next;
      });
    },
    [reduced],
  );

  const onSectionLayout = (key: BookingDetailSectionKey) => (e: LayoutChangeEvent) => {
    if (pendingScroll.current === key) {
      pendingScroll.current = null;
      const { y, height } = e.nativeEvent.layout;
      const qaEnd = qaAlignOpenSectionEnd();
      scrollRef.current?.measure((_x, _y, _w, viewport) => {
        const end = y + height + SCROLL_GAP - viewport;
        // DEV QA screenshots may align the section's end even past its header (11, 12: the pay options).
        const target = qaEnd ? end : Math.min(y - SCROLL_GAP, end);
        scrollRef.current?.scrollTo({ y: Math.max(0, target), animated: !reduced && !qaEnd });
      });
    }
  };

  return (
    <LightScreen
      testID="booking-details"
      title={t.title}
      onBack={() => navigation.goBack()}
      centerTitle
      compactHeader
      paddingH={16}
      scrollRef={scrollRef}
    >
      {!data &&
        (isLoading ? (
          <ActivityIndicator testID="booking-details-loading" color={colors.bookingDetail.accent} style={styles.state} />
        ) : (
          <View testID="booking-details-error" style={styles.state}>
            <AppText variant="body" color="bookingDetail.muted">
              {t.loadError}
            </AppText>
            <LinkButton label={t.retry} onPress={refetch} />
          </View>
        ))}
      {data && <VehicleSummaryCard header={data.header} />}
      {data &&
        BOOKING_DETAIL_SECTIONS.map(key => (
        <AccordionSection
          key={key}
          testID={`section-${key}`}
          title={t.sections[key]}
          icon={ICONS[key]}
          open={open === key}
          onToggle={() => toggle(key)}
          reduced={reduced}
          variant={key === 'overview' ? 'overview' : 'default'}
          summary={key === 'overview' ? overviewSummary(data.overview) : undefined}
          onLayout={onSectionLayout(key)}
        >
          <SectionBody sectionKey={key} data={data} estimateDraft={estimateDraft} />
        </AccordionSection>
      ))}
      <View style={{ height: insets.bottom }} />
    </LightScreen>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    state: { marginTop: 40, alignItems: 'center', gap: 8 },
  });
