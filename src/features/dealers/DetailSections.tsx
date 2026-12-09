import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';
import ServiceAc from '@/assets/icons/book-service/service-ac.svg';
import ServiceBattery from '@/assets/icons/book-service/service-battery.svg';
import ServiceEngine from '@/assets/icons/book-service/service-engine.svg';
import ServiceTyre from '@/assets/icons/book-service/service-tyre.svg';
import Gift from '@/assets/icons/dashboard/gift.svg';
import Wrench from '@/assets/icons/dashboard/wrench.svg';
import ClipboardCheck from '@/assets/icons/loyalty/clipboard-check.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import AutoCarousel from '@/features/common/AutoCarousel';
import Card from '@/features/common/Card';
import { formatNumber, formatRating, relativeTime } from '@/features/common/format';
import InitialAvatar from '@/features/common/InitialAvatar';
import { CHIP_FONT_SCALE } from '@/features/common/layout';
import SectionHeader from '@/features/common/SectionHeader';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import RatingBars from './RatingBars';
import Stars from './Stars';
import type { DealerRating } from './useDealers';
import type { DealerDetailData, DealerOffer, ServiceIconKey } from './useDealerDetail';

const t = strings.dealers;
const SERVICES_COLLAPSED = 6;
const GALLERY_COLLAPSED = 3;

const SERVICE_ICONS: Record<ServiceIconKey, React.FC<SvgProps>> = {
  periodic: ServiceEngine,
  repair: Wrench,
  tyres: ServiceTyre,
  battery: ServiceBattery,
  ac: ServiceAc,
  diagnostics: ClipboardCheck,
};

/** 3-column tiles (icon + 2-line label). "View all" expands in place when there are more than six. */
export function ServicesSection({ services }: { services: DealerDetailData['services'] }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [all, setAll] = useState(false);
  const shown = all ? services : services.slice(0, SERVICES_COLLAPSED);
  return (
    <View testID="dealer-services">
      <SectionHeader title={t.services} onViewAll={services.length > SERVICES_COLLAPSED && !all ? () => setAll(true) : undefined} testID="dealer-services-header" />
      <View style={styles.grid}>
        {shown.map(s => {
          const Icon = (s.icon && SERVICE_ICONS[s.icon]) || Wrench;
          return (
            <View key={s.id} testID={`dealer-service-${s.id}`} style={styles.tile} accessible accessibilityLabel={s.label}>
              <Icon width={28} height={28} color={colors.loyalty.title} />
              <AppText variant="smallStrong" color="loyalty.text" numberOfLines={2} maxFontSizeMultiplier={CHIP_FONT_SCALE} style={styles.tileLabel}>
                {s.label}
              </AppText>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function OfferCard({ offer, width }: { offer: DealerOffer; width: number }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card style={[styles.offer, { width }]} testID={`dealer-offer-${offer.id}`}>
      <Gift width={28} height={28} color={colors.loyalty.title} />
      <View style={styles.offerText}>
        <View style={styles.offerChip}>
          <AppText variant="smallStrong" color="loyalty.chipOfferText" numberOfLines={2} maxFontSizeMultiplier={CHIP_FONT_SCALE}>
            {offer.title}
          </AppText>
        </View>
        {!!offer.subtitle && (
          <AppText variant="body" color="loyalty.text" numberOfLines={2} style={styles.offerSub}>
            {offer.subtitle}
          </AppText>
        )}
      </View>
    </Card>
  );
}

/** Offers carousel (auto-advance with dots); "View all" lists them in place. */
export function OffersSection({ offers, width }: { offers: DealerOffer[]; width: number }) {
  const styles = useThemedStyles(makeStyles);
  const [all, setAll] = useState(false);
  return (
    <View testID="dealer-offers">
      <SectionHeader title={t.offers} count={offers.length} onViewAll={offers.length > 1 && !all ? () => setAll(true) : undefined} testID="dealer-offers-header" />
      {all ? (
        <View style={styles.offerList}>
          {offers.map(o => (
            <OfferCard key={o.id} offer={o} width={width} />
          ))}
        </View>
      ) : (
        <AutoCarousel
          testID="dealer-offers-carousel"
          items={offers}
          keyOf={o => o.id}
          width={width}
          dotLabel={(n, total) => `${t.offers} ${n} of ${total}`}
          renderItem={(o, w) => <OfferCard offer={o} width={w} />}
        />
      )}
    </View>
  );
}

/** Thumbnails; the last visible one shows "+N" for the rest. "View all" shows every loaded photo. */
export function GallerySection({ gallery, width }: { gallery: DealerDetailData['gallery']; width: number }) {
  const styles = useThemedStyles(makeStyles);
  const [all, setAll] = useState(false);
  const total = Math.max(gallery.total, gallery.photos.length);
  const gap = 8;
  const size = Math.floor((width - gap * (GALLERY_COLLAPSED - 1)) / GALLERY_COLLAPSED);
  const shown = all ? gallery.photos : gallery.photos.slice(0, GALLERY_COLLAPSED);
  const more = total - shown.length;
  return (
    <View testID="dealer-gallery">
      <SectionHeader
        title={t.gallery}
        count={total}
        onViewAll={gallery.photos.length > GALLERY_COLLAPSED && !all ? () => setAll(true) : undefined}
        testID="dealer-gallery-header"
      />
      <View style={[styles.thumbs, { gap }]}>
        {shown.map((p, i) => {
          const overflow = !all && i === shown.length - 1 && more > 0;
          return (
            <View key={p.id} style={[styles.thumb, { width: size, height: size * 0.75 }]}>
              <Image source={p.image} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
              {overflow && (
                <View testID="dealer-gallery-more" style={styles.thumbMore} accessible accessibilityLabel={t.galleryMoreA11y(more)}>
                  <AppText variant="sectionTitle" color="loyalty.galleryMoreText" maxFontSizeMultiplier={1.2}>
                    {`+${formatNumber(more)}`}
                  </AppText>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Big average + stars + count (the SAME rating as the hero), 5→1 bars, the latest review; "View all" = every review. */
export function ReviewsSection({ rating, distribution, reviews, now }: { rating: DealerRating | null; distribution: DealerDetailData['distribution']; reviews: DealerDetailData['reviews']; now: Date }) {
  const styles = useThemedStyles(makeStyles);
  const [all, setAll] = useState(false);
  if (!rating && !distribution && reviews.length === 0) {
    return null;
  }
  const shown = all ? reviews : reviews.slice(0, 1);
  return (
    <View testID="dealer-reviews">
      <SectionHeader title={t.reviewsRatings} onViewAll={reviews.length > 1 && !all ? () => setAll(true) : undefined} testID="dealer-reviews-header" />
      <Card style={styles.reviewsCard}>
        {(rating || distribution) && (
          <View style={styles.summary}>
            {rating && (
              <View style={styles.average} testID="dealer-reviews-average">
                <AppText variant="heroWelcome" color="loyalty.title" maxFontSizeMultiplier={1.2}>
                  {formatRating(rating.average)}
                  <AppText variant="bodyLarge" color="loyalty.title">
                    {t.outOf}
                  </AppText>
                </AppText>
                <Stars value={rating.average} />
                <AppText testID="dealer-reviews-count" variant="meta" color="loyalty.grey" style={styles.reviewCount}>
                  {t.reviews(formatNumber(rating.count))}
                </AppText>
              </View>
            )}
            {rating && distribution && <View style={styles.vDivider} />}
            {distribution && <RatingBars distribution={distribution} />}
          </View>
        )}
        {shown.map(r => (
          <View key={r.id} testID={`dealer-review-${r.id}`} style={styles.review}>
            <InitialAvatar name={r.name} max={2} size={40} />
            <View style={styles.reviewBody}>
              <View style={styles.reviewHead}>
                <AppText variant="cardTitle" color="loyalty.heading" numberOfLines={1} style={styles.shrink}>
                  {r.name}
                </AppText>
                <AppText variant="meta" color="loyalty.muted" numberOfLines={1}>
                  {`• ${relativeTime(r.at, now)}`}
                </AppText>
              </View>
              <Stars value={r.rating} size={16} />
              <AppText variant="body" color="loyalty.accent" style={styles.reviewText}>
                {r.text}
              </AppText>
            </View>
          </View>
        ))}
      </Card>
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    shrink: { flexShrink: 1 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
    tile: {
      flexBasis: '31%',
      flexGrow: 1,
      minHeight: 84,
      padding: 10,
      borderRadius: radius.md,
      backgroundColor: colors.loyalty.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.loyalty.cardBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tileLabel: { marginTop: 6, textAlign: 'center' },
    offer: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingVertical: 18, minHeight: 84 },
    offerText: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
    offerChip: { backgroundColor: colors.loyalty.chipOffer, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, maxWidth: '100%' },
    offerSub: { marginTop: 4 },
    offerList: { gap: 10, marginTop: 4 },
    thumbs: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
    thumb: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.loyalty.skeleton },
    thumbMore: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: colors.loyalty.galleryMore, alignItems: 'center', justifyContent: 'center' },
    reviewsCard: { padding: 16, marginTop: 4 },
    summary: { flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' },
    average: { alignItems: 'center', minWidth: 110 },
    reviewCount: { marginTop: 6 },
    vDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.loyalty.track },
    review: {
      flexDirection: 'row',
      gap: 12,
      marginTop: 16,
      padding: 14,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.loyalty.hairline,
    },
    reviewBody: { flex: 1, minWidth: 0, gap: 4 },
    reviewHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    reviewText: { marginTop: 2 },
  });
