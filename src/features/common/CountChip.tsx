import React from 'react';
import { StyleSheet, View } from 'react-native';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { useThemedStyles, type Theme } from '@/theme';
import { formatNumber } from './format';
import { CHIP_FONT_SCALE } from './layout';

/** The green-tint count next to a section title ("Your referrals  2"). */
export default function CountChip({ count, testID }: { count: number; testID?: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID={testID} style={styles.chip} accessible accessibilityLabel={strings.loyalty.countA11y(count)}>
      <AppText variant="count" color="loyalty.countChipText" maxFontSizeMultiplier={CHIP_FONT_SCALE} numberOfLines={1}>
        {formatNumber(count)}
      </AppText>
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    chip: {
      minWidth: 24,
      height: 24,
      paddingHorizontal: 7,
      borderRadius: radius.pill,
      backgroundColor: colors.loyalty.countChip,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
