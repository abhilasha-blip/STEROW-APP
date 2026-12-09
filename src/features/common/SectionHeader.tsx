import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import ArrowRight from '@/assets/icons/arrow-right.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import CountChip from './CountChip';

type Props = { title: string; count?: number; onViewAll?: () => void; testID?: string };

/** "Offers  3 ........ View all →" (count chip and View all only when given). */
export default function SectionHeader({ title, count, onViewAll, testID }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.left}>
        <AppText variant="sectionTitle" color="loyalty.heading" accessibilityRole="header" style={styles.title} numberOfLines={2}>
          {title}
        </AppText>
        {count !== undefined && <CountChip count={count} testID={testID ? `${testID}-count` : undefined} />}
      </View>
      {onViewAll && (
        <Pressable
          testID={testID ? `${testID}-view-all` : undefined}
          onPress={onViewAll}
          accessibilityRole="button"
          accessibilityLabel={strings.loyalty.viewAllA11y(title)}
          hitSlop={8}
          style={({ pressed }) => [styles.viewAll, pressed && styles.pressed]}
        >
          <AppText variant="linkSmall" color="loyalty.accent">
            {strings.loyalty.viewAll}
          </AppText>
          <ArrowRight width={14} height={12} color={colors.loyalty.accent} />
        </Pressable>
      )}
    </View>
  );
}

const makeStyles = (_: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
    left: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
    title: { flexShrink: 1 },
    viewAll: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingLeft: 8 },
    pressed: { opacity: 0.7 },
  });
