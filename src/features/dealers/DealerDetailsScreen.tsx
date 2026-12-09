import React, { useCallback, useState } from 'react';
import { Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Certified from '@/assets/icons/book-service/certified.svg';
import ShieldCheck from '@/assets/icons/book-service/shield-check.svg';
import Calendar from '@/assets/icons/loyalty/calendar.svg';
import Heart from '@/assets/icons/loyalty/heart.svg';
import HeartFilled from '@/assets/icons/loyalty/heart-filled.svg';
import ShareIcon from '@/assets/icons/loyalty/share.svg';
import Star from '@/assets/icons/loyalty/star.svg';
import AppText from '@/components/AppText';
import LightScreen from '@/components/LightScreen';
import PrimaryButton from '@/components/PrimaryButton';
import { useToast } from '@/components/Toast';
import { strings } from '@/constants/strings';
import { formatNumber, formatRating } from '@/features/common/format';
import HeaderIconButton from '@/features/common/HeaderIconButton';
import { sidePadding } from '@/features/common/layout';
import { Enter, ScreenMotion } from '@/features/common/motion';
import { SkeletonBlock } from '@/features/common/Skeleton';
import { EmptyState, ErrorRetry } from '@/features/common/StateViews';
import { useBookingAccess, useBranchSlots } from '@/hooks/booking/useBookingData';
import type { DealersStackScreenProps } from '@/navigation/types';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { LatLng } from '@/utils/booking/haversine';
import { logger } from '@/utils/logger';
import { Chip } from './DealerChips';
import DealerLogo from './DealerLogo';
import { GallerySection, OffersSection, ReviewsSection, ServicesSection } from './DetailSections';
import LocationCard from './LocationCard';
import { directionsUrl, openDirections } from './maps';
import { useDealers, type DealerView } from './useDealers';
import { dealerFavouritesSource, useDealerDetail, useDealerFavourites } from './useDealerDetail';

const t = strings.dealers;

export async function shareDealer(d: DealerView) {
  try {
    await Share.share({ message: t.shareMessage(d.name, d.address) });
  } catch (e) {
    logger.warn('dealer share failed', e);
  }
}

type Props = { branchId: string; from: LatLng | null; onBack: () => void; onBook: (d: DealerView) => void };

/** Dealers Details (design/new-screens/frames/dealers-details.png). Every section hides without data. */
export function DealerDetailsView({ branchId, from, onBack, onBook }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const toast = useToast();
  const { width } = useWindowDimensions();
  const side = sidePadding(width);
  const contentWidth = width - 2 * side;
  const dealers = useDealers(from);
  const detail = useDealerDetail(branchId);
  const schedule = useBranchSlots(branchId);
  const favourites = useDealerFavourites();
  const access = useBookingAccess();
  const [now, setNow] = useState(() => new Date());
  // Open / Closed is re-checked whenever the screen is shown again.
  useFocusEffect(useCallback(() => setNow(new Date()), []));

  const d = dealers.data.find(x => x.branchId === branchId) ?? null;
  const favourite = !!favourites.data?.includes(branchId);
  const toggleFavourite = async () => {
    try {
      await dealerFavouritesSource.toggle(favourites.uid, branchId, !favourite);
      favourites.refetch();
    } catch {
      toast.error(strings.common.genericError);
    }
  };
  const { services, offers, gallery, distribution, reviews } = detail.data;

  const headerRight = d ? (
    <View style={styles.headerButtons}>
      {favourites.data !== null && (
        <HeaderIconButton
          testID="dealer-favourite"
          icon={favourite ? HeartFilled : Heart}
          onPress={toggleFavourite}
          selected={favourite}
          accessibilityLabel={t.favouriteA11y(favourite)}
        />
      )}
      <HeaderIconButton testID="dealer-share" icon={ShareIcon} onPress={() => shareDealer(d)} accessibilityLabel={t.shareA11y} />
    </View>
  ) : undefined;

  return (
    <LightScreen
      testID="dealer-details"
      title={t.detailsTitle}
      onBack={onBack}
      aboveTabs
      paddingH={side}
      headerRight={headerRight}
      footer={
        d && access.canBook ? (
          <PrimaryButton
            testID="dealer-book"
            label={t.bookNow}
            accessibilityLabel={t.bookNowA11y(d.name)}
            onPress={() => onBook(d)}
            showArrow={false}
            icon={<Calendar width={22} height={22} color={colors.primary.contrastText} />}
          />
        ) : undefined
      }
    >
      {dealers.isLoading ? (
        <View testID="dealer-loading" style={styles.gap}>
          <View style={styles.hero}>
            <SkeletonBlock width={72} height={72} radius={36} />
            <View style={styles.heroText}>
              <SkeletonBlock width="80%" height={20} />
              <SkeletonBlock width="50%" height={16} style={styles.skeletonLine} />
            </View>
          </View>
          <SkeletonBlock height={300} radius={16} />
        </View>
      ) : dealers.error ? (
        <ErrorRetry testID="dealer-error" onRetry={dealers.refetch} />
      ) : !d ? (
        <EmptyState testID="dealer-not-found" title={t.notFound} />
      ) : (
        <View style={styles.sections}>
          <Enter>
            <View style={styles.hero} testID="dealer-hero">
              <DealerLogo dealer={d} size={72} />
              <View style={styles.heroText}>
                <AppText testID="dealer-name" variant="sectionTitle" color="loyalty.title" accessibilityRole="header" numberOfLines={3}>
                  {d.name}
                </AppText>
                {(d.authorised || d.certified) && (
                  <View style={styles.chips}>
                    {d.authorised && <Chip testID="dealer-hero-authorised" icon={ShieldCheck} label={t.authorised} bg="loyalty.chipAuthorised" fg="loyalty.chipAuthorisedText" />}
                    {d.certified && <Chip testID="dealer-hero-certified" icon={Certified} label={t.certified} bg="loyalty.chipCertified" fg="loyalty.chipCertifiedText" />}
                  </View>
                )}
                {(d.rating || d.sinceYear) && (
                  <View style={styles.meta}>
                    {d.rating && (
                      <View style={styles.metaItem} accessible accessibilityLabel={t.ratingA11y(formatRating(d.rating.average), formatNumber(d.rating.count))}>
                        <Star width={16} height={16} color={colors.loyalty.star} />
                        <AppText testID="dealer-hero-rating" variant="smallStrong" color="loyalty.text" maxFontSizeMultiplier={1.2}>
                          {`${formatRating(d.rating.average)} (${t.reviews(formatNumber(d.rating.count))})`}
                        </AppText>
                      </View>
                    )}
                    {!!d.sinceYear && (
                      <View style={styles.metaItem}>
                        <Calendar width={16} height={16} color={colors.loyalty.title} />
                        <AppText testID="dealer-since" variant="smallStrong" color="loyalty.text" maxFontSizeMultiplier={1.2}>
                          {t.since(d.sinceYear)}
                        </AppText>
                      </View>
                    )}
                  </View>
                )}
              </View>
            </View>
          </Enter>

          <Enter delay={60}>
            <LocationCard
              address={d.address}
              distanceKm={d.distanceKm}
              schedule={schedule.data ?? null}
              now={now}
              canDirect={!!directionsUrl(d.centre, d.name)}
              onDirections={() => openDirections(d.centre, d.name)}
            />
          </Enter>

          {services.length > 0 && (
            <Enter delay={120}>
              <ServicesSection services={services} />
            </Enter>
          )}
          {offers.length > 0 && (
            <Enter delay={180}>
              <OffersSection offers={offers} width={contentWidth} />
            </Enter>
          )}
          {gallery.photos.length > 0 && (
            <Enter delay={240}>
              <GallerySection gallery={gallery} width={contentWidth} />
            </Enter>
          )}
          <Enter delay={300}>
            <ReviewsSection rating={d.rating} distribution={distribution} reviews={reviews} now={now} />
          </Enter>
        </View>
      )}
    </LightScreen>
  );
}

/** Book Now starts the existing Book a Service flow (it takes no centre parameter, so nothing is preselected). */
export default function DealerDetailsScreen({ navigation, route }: DealersStackScreenProps<'DealerDetails'>) {
  return (
    <ScreenMotion>
      <DealerDetailsView
        branchId={route.params.branchId}
        from={route.params.from ?? null}
        onBack={() => navigation.goBack()}
        onBook={() => navigation.navigate('HomeTab', { screen: 'BookService' })}
      />
    </ScreenMotion>
  );
}

const makeStyles = (_: Theme) =>
  StyleSheet.create({
    gap: { gap: 16 },
    sections: { gap: 24 },
    headerButtons: { flexDirection: 'row' },
    hero: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
    heroText: { flex: 1, minWidth: 0 },
    skeletonLine: { marginTop: 10 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
    meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 6, marginTop: 10 },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  });
