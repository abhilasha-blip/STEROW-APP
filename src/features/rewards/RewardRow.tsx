import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Gift from '@/assets/icons/dashboard/gift.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { formatDay, formatSigned } from '@/features/common/format';
import { CHIP_FONT_SCALE } from '@/features/common/layout';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { RewardEntry } from './useRewards';

function RewardRow({ item, last }: { item: RewardEntry; last: boolean }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const date = formatDay(item.date);
  const amount = formatSigned(item.amount);
  return (
    <View testID={`reward-${item.id}`} style={[styles.row, !last && styles.hairline]} accessible accessibilityLabel={strings.myRewards.entryA11y(date, item.title, amount)}>
      <View style={styles.icon}>
        <Gift width={22} height={22} color={colors.loyalty.headerIcon} />
      </View>
      <View style={styles.text}>
        <AppText variant="captionStrong" color="loyalty.accent" numberOfLines={1}>
          {date}
        </AppText>
        <AppText variant="bodyLarge" color="loyalty.heading" numberOfLines={2} style={styles.title}>
          {item.title}
        </AppText>
      </View>
      <AppText
        testID={`reward-${item.id}-amount`}
        variant="cardTitle"
        color={item.amount < 0 ? 'loyalty.spent' : 'loyalty.earned'}
        maxFontSizeMultiplier={CHIP_FONT_SCALE}
        numberOfLines={1}
        style={styles.amount}
      >
        {amount}
      </AppText>
    </View>
  );
}

export default memo(RewardRow);

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
    hairline: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.loyalty.hairline },
    icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.loyalty.giftCircle, alignItems: 'center', justifyContent: 'center' },
    text: { flex: 1, minWidth: 0 },
    title: { marginTop: 2 },
    amount: { flexShrink: 0, maxWidth: '40%', textAlign: 'right' },
  });
