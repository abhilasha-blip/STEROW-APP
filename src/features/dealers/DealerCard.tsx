import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import PinSmall from '@/assets/icons/book-service/pin-small.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { makeCardStyle } from '@/features/common/Card';
import PressScale from '@/features/common/PressScale';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { centreName } from '@/utils/booking/centres';
import DealerChips, { chipTexts } from './DealerChips';
import DealerLogo from './DealerLogo';
import type { DealerView } from './useDealers';

type Props = { dealer: DealerView; selected: boolean; onPress: (d: DealerView) => void };

/** A dealer on Service Dealers: the centre's name only (centreName: no branch suffix, no car brands). */
function DealerCard({ dealer: d, selected, onPress }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const name = centreName(d.centre);
  return (
    <PressScale
      testID={`dealer-${d.branchId}`}
      onPress={() => onPress(d)}
      accessibilityRole="button"
      accessibilityLabel={strings.dealers.cardA11y([name, d.address, ...chipTexts(d)])}
      accessibilityState={{ selected }}
      style={[styles.card, selected && styles.selected]}
    >
      <View style={styles.row}>
        <DealerLogo dealer={d} />
        <View style={styles.body}>
          <AppText testID={`dealer-${d.branchId}-name`} variant="cardTitle" color="loyalty.text" numberOfLines={2}>
            {name}
          </AppText>
          {!!d.address && (
            <View style={styles.address}>
              <PinSmall width={14} height={14} color={colors.loyalty.muted} />
              <AppText variant="meta" color="loyalty.grey" numberOfLines={2} style={styles.addressText}>
                {d.address}
              </AppText>
            </View>
          )}
          <View style={styles.chips}>
            <DealerChips dealer={d} testID={`dealer-${d.branchId}`} />
          </View>
        </View>
      </View>
    </PressScale>
  );
}

export default memo(DealerCard);

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    card: { ...makeCardStyle(theme), padding: 14, borderWidth: 1.5, borderColor: theme.colors.loyalty.cardBorder },
    selected: { borderColor: theme.colors.loyalty.selectedBorder },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    body: { flex: 1, minWidth: 0 },
    address: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 4, gap: 4 },
    addressText: { flex: 1, minWidth: 0 },
    chips: { marginTop: 8 },
  });
