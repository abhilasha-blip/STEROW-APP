import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Distance from '@/assets/icons/book-service/distance.svg';
import MultiBrand from '@/assets/icons/book-service/multi-brand.svg';
import PinSmall from '@/assets/icons/book-service/pin-small.svg';
import ShieldCheck from '@/assets/icons/book-service/shield-check.svg';
import Star from '@/assets/icons/book-service/star.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { centreName, type CentreView } from '@/utils/booking/centres';
import { formatDistance } from '@/utils/booking/haversine';
import SelectableCard from './SelectableCard';
import SelectionIndicator from './SelectionIndicator';

const t = strings.bookService.centre;

type Props = { view: CentreView; selected: boolean; onSelect: (branchId: string) => void };

/**
 * A service centre (step3.svg card): the centre's name only (centreName: no branch suffix, no car brand
 * names or chips), "Head office" when it is the main branch, "No ratings yet" (no ratings exist), the
 * address and the distance ("—" without coordinates or location). No logos (the backend has none).
 */
function CentreCard({ view, selected, onSelect }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const c = view.centre;
  const title = centreName(c);
  const address = [c.address, c.city, c.pinCode].filter(Boolean).join(', ');
  const distance = formatDistance(view.distanceKm);
  return (
    <SelectableCard
      testID={`centre-${c.branchId}`}
      role="radio"
      radius={8}
      selected={selected}
      onPress={() => onSelect(c.branchId)}
      accessibilityLabel={`${title}, ${address}, ${t.noRatings}, ${distance}`}
      style={styles.card}
    >
      <View style={styles.titleRow}>
        <AppText variant="centreName" color="booking.text" style={styles.name} numberOfLines={2}>
          {title}
        </AppText>
        <SelectionIndicator kind="radio" selected={selected} />
      </View>
      {!!address && (
        <View style={styles.addressRow}>
          <PinSmall width={14} height={14} color={colors.booking.muted} />
          <AppText variant="meta" color="booking.meta" style={styles.address} numberOfLines={2}>
            {address}
          </AppText>
        </View>
      )}
      <View style={styles.pills}>
        {c.mainBranch && (
          <View testID={`centre-${c.branchId}-head-office`} style={[styles.pill, { backgroundColor: colors.booking.badgeAuthorised }]}>
            <ShieldCheck width={12} height={12} color={colors.booking.badgeAuthorisedText} />
            <AppText variant="badge" color="booking.badgeAuthorisedText" style={styles.pillLabel}>
              {t.headOffice}
            </AppText>
          </View>
        )}
        {c.multibrand && (
          <View style={[styles.pill, { backgroundColor: colors.booking.badgeMultiBrand }]}>
            <MultiBrand width={12} height={12} color={colors.booking.badgeMultiBrandText} />
            <AppText variant="badge" color="booking.badgeMultiBrandText" style={styles.pillLabel}>
              {t.multiBrand}
            </AppText>
          </View>
        )}
        <View style={[styles.pill, { backgroundColor: colors.booking.badgeRating }]}>
          <Star width={12} height={12} color={colors.booking.star} />
          <AppText variant="badge" color="booking.badgeRatingText" style={styles.pillLabel}>
            {t.noRatings}
          </AppText>
        </View>
        <View testID={`centre-${c.branchId}-distance`} style={[styles.pill, { backgroundColor: colors.booking.badgeDistance }]}>
          <Distance width={12} height={12} color={colors.booking.badgeDistanceText} />
          <AppText variant="badge" color="booking.badgeDistanceText" style={styles.pillLabel}>
            {distance}
          </AppText>
        </View>
      </View>
    </SelectableCard>
  );
}

export default memo(CentreCard);

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    card: { padding: 12, minHeight: 100 },
    titleRow: { flexDirection: 'row', alignItems: 'flex-start' },
    name: { flex: 1, marginRight: 8 },
    addressRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
    address: { flex: 1, marginLeft: 2 },
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 8 },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 20,
      paddingHorizontal: 8,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.booking.pillBorder,
    },
    pillLabel: { marginLeft: 4 },
  });
