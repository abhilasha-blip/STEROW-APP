import React, { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import ChevronDown from '@/assets/icons/book-service/chevron-down.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import type { CatalogItem } from '@/services/bookingTypes';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { formatRupees } from '@/utils/booking/price';
import SelectableCard from './SelectableCard';
import SelectionIndicator from './SelectionIndicator';

const t = strings.bookService.service;

type Props = {
  item: CatalogItem;
  selected: boolean;
  onToggle: (id: string) => void;
  /** Packages: the included services (expandable). */
  included?: readonly string[];
  testID: string;
};

/**
 * A package / custom service (multi select): name, then the web's price display — the discounted price
 * large with the list price struck through, or the price alone when there is no discount.
 */
function CatalogRow({ item, selected, onToggle, included, testID }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const discounted = item.discountedPrice !== null && item.discountedPrice < item.price;
  const shown = formatRupees(item.discountedPrice ?? item.price);
  return (
    <SelectableCard
      testID={testID}
      role="checkbox"
      radius={8}
      selected={selected}
      onPress={() => onToggle(item.id)}
      accessibilityLabel={`${item.name}, ${shown}${discounted ? `, ${t.strikePriceA11y(formatRupees(item.price))}` : ''}`}
      style={styles.card}
    >
      <View style={styles.row}>
        <View style={styles.text}>
          <AppText variant="rowTitle" color="booking.title">
            {item.name}
          </AppText>
          {!!item.description && (
            <AppText variant="rowSubtitle" color="booking.meta" style={styles.description}>
              {item.description}
            </AppText>
          )}
          <View style={styles.prices}>
            <AppText testID={`${testID}-price`} variant="sectionTitleSmall" color="booking.title">
              {shown}
            </AppText>
            {discounted && (
              <AppText testID={`${testID}-strike`} variant="rowSubtitle" color="booking.meta" style={styles.strike}>
                {formatRupees(item.price)}
              </AppText>
            )}
          </View>
        </View>
        <SelectionIndicator kind="checkbox" selected={selected} />
      </View>
      {!!included?.length && (
        <>
          <Pressable
            testID={`${testID}-included-toggle`}
            onPress={() => setOpen(o => !o)}
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            hitSlop={6}
            style={styles.toggle}
          >
            <AppText variant="linkSmall" color="booking.link">
              {open ? t.hideIncluded : t.showIncluded(included.length)}
            </AppText>
            <ChevronDown width={16} height={16} color={colors.booking.link} style={open ? styles.flip : undefined} />
          </Pressable>
          {open && (
            <View testID={`${testID}-included`} style={styles.included}>
              {included.map(name => (
                <AppText key={name} variant="rowSubtitle" color="booking.subtitle">
                  {`• ${name}`}
                </AppText>
              ))}
            </View>
          )}
        </>
      )}
    </SelectableCard>
  );
}

export default memo(CatalogRow);

const makeStyles = ({ spacing }: Theme) =>
  StyleSheet.create({
    card: { padding: 13 },
    row: { flexDirection: 'row', alignItems: 'flex-start' },
    text: { flex: 1, marginRight: 8 },
    description: { marginTop: 2 },
    prices: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 6 },
    strike: { textDecorationLine: 'line-through' },
    toggle: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.sm, alignSelf: 'flex-start' },
    flip: { transform: [{ rotate: '180deg' }] },
    included: { marginTop: 6, gap: 2 },
  });
