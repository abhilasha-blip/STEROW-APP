import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';
import Certified from '@/assets/icons/book-service/certified.svg';
import Distance from '@/assets/icons/book-service/distance.svg';
import MultiBrand from '@/assets/icons/book-service/multi-brand.svg';
import ShieldCheck from '@/assets/icons/book-service/shield-check.svg';
import Star from '@/assets/icons/book-service/star.svg';
import Gift from '@/assets/icons/dashboard/gift.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { formatNumber, formatRating } from '@/features/common/format';
import { CHIP_FONT_SCALE } from '@/features/common/layout';
import { resolveColor, useTheme, useThemedStyles, type ColorToken, type Theme } from '@/theme';
import { formatDistance } from '@/utils/booking/haversine';
import type { DealerView } from './useDealers';

const t = strings.dealers;

type ChipProps = { icon: React.FC<SvgProps>; label: string; bg: ColorToken; fg: ColorToken; iconColor?: ColorToken; testID?: string };

export function Chip({ icon: Icon, label, bg, fg, iconColor, testID }: ChipProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID={testID} style={[styles.chip, { backgroundColor: resolveColor(theme.colors, bg) }]}>
      <Icon width={12} height={12} color={resolveColor(theme.colors, iconColor ?? fg)} />
      <AppText variant="badge" color={fg} maxFontSizeMultiplier={CHIP_FONT_SCALE} numberOfLines={1} style={styles.label}>
        {label}
      </AppText>
    </View>
  );
}

/** Readable text of the chips a dealer shows (the card's accessibility label). */
export function chipTexts(d: DealerView, { offer = true }: { offer?: boolean } = {}): string[] {
  return [
    d.authorised ? t.authorised : '',
    d.certified ? t.certified : '',
    d.multiBrand ? t.multiBrand : '',
    d.rating ? t.ratingA11y(formatRating(d.rating.average), formatNumber(d.rating.count)) : '',
    d.distanceKm !== null ? formatDistance(d.distanceKm) : '',
    offer && d.offer ? d.offer : '',
  ].filter(Boolean);
}

/**
 * The wrap row of chips; each only when its data exists. Wraps (never clips): long offers take their own
 * line and end with an ellipsis.
 */
export default function DealerChips({ dealer: d, showDistance = true, showOffer = true, testID }: { dealer: DealerView; showDistance?: boolean; showOffer?: boolean; testID: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      {d.authorised && <Chip testID={`${testID}-authorised`} icon={ShieldCheck} label={t.authorised} bg="loyalty.chipAuthorised" fg="loyalty.chipAuthorisedText" />}
      {d.certified && <Chip testID={`${testID}-certified`} icon={Certified} label={t.certified} bg="loyalty.chipCertified" fg="loyalty.chipCertifiedText" />}
      {d.multiBrand && <Chip testID={`${testID}-multibrand`} icon={MultiBrand} label={t.multiBrand} bg="loyalty.chipNeutral" fg="loyalty.chipNeutralText" />}
      {d.rating && (
        <Chip
          testID={`${testID}-rating`}
          icon={Star}
          label={t.rating(formatRating(d.rating.average), formatNumber(d.rating.count))}
          bg="loyalty.chipRating"
          fg="loyalty.chipRatingText"
          iconColor="loyalty.star"
        />
      )}
      {showDistance && d.distanceKm !== null && (
        <Chip testID={`${testID}-distance`} icon={Distance} label={formatDistance(d.distanceKm)} bg="loyalty.chipNeutral" fg="loyalty.chipNeutralText" />
      )}
      {showOffer && !!d.offer && <Chip testID={`${testID}-offer`} icon={Gift} label={d.offer} bg="loyalty.chipOffer" fg="loyalty.chipOfferText" />}
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      maxWidth: '100%',
      minHeight: 24,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.loyalty.chipBorder,
    },
    label: { marginLeft: 4, flexShrink: 1 },
  });
