import React, { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';
import ChevronRight from '@/assets/icons/dashboard/chevron-right.svg';
import AppText from '@/components/AppText';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { MAX_FONT_SCALE } from '../layout';

/** No-vehicle task row (Spotlight v2 card style): 36pt accent bubble, title + violet "Update …", chevron. */
function TaskRow({
  icon: Icon,
  title,
  subtitle,
  onPress,
  testID,
}: {
  icon: React.FC<SvgProps>;
  title: string;
  subtitle: string;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      android_ripple={{ color: colors.spotlight.ripple }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.iconTile}>
        <Icon width={20} height={20} color={colors.spotlight.accent} />
      </View>
      <View style={styles.text}>
        <AppText variant="spotName" color="spotlight.text" numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {title}
        </AppText>
        <AppText variant="spotCount" color="dashboard.count" numberOfLines={2} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {subtitle}
        </AppText>
      </View>
      <ChevronRight width={20} height={20} color={colors.spotlight.muted} />
    </Pressable>
  );
}

export default memo(TaskRow);

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 64,
      paddingVertical: 12,
      paddingLeft: 16,
      paddingRight: 14,
      gap: 12,
      borderRadius: 22,
      overflow: 'hidden',
      backgroundColor: colors.spotlight.card,
      borderWidth: 1,
      borderColor: colors.spotlight.border,
    },
    iconTile: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.spotlight.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { flex: 1, minWidth: 0, gap: 2 },
    pressed: { opacity: 0.85 },
  });
