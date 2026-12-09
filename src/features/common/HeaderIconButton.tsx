import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';
import AppText from '@/components/AppText';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { CHIP_FONT_SCALE } from './layout';

type Props = {
  icon: React.FC<SvgProps>;
  onPress: () => void;
  accessibilityLabel: string;
  testID?: string;
  /** Small count badge (e.g. active filters); 0 / undefined hides it. */
  badge?: number;
  selected?: boolean;
  busy?: boolean;
};

/** 44pt round light button (header bell / share / heart / locate, the filter button). */
export default function HeaderIconButton({ icon: Icon, onPress, accessibilityLabel, testID, badge, selected, busy }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, busy }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Icon width={22} height={22} color={colors.loyalty.headerIcon} />
      {!!badge && (
        <View style={styles.badge} testID={testID ? `${testID}-badge` : undefined}>
          <AppText variant="tinyStrong" color="loyalty.filterBadgeText" maxFontSizeMultiplier={CHIP_FONT_SCALE}>
            {badge}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    button: {
      width: 44,
      height: 44,
      borderRadius: radius.pill,
      backgroundColor: colors.loyalty.headerButton,
      borderWidth: 1,
      borderColor: colors.loyalty.headerButtonBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 8,
    },
    pressed: { opacity: 0.7 },
    badge: {
      position: 'absolute',
      top: -4,
      right: -4,
      minWidth: 18,
      height: 18,
      paddingHorizontal: 4,
      borderRadius: 9,
      backgroundColor: colors.loyalty.filterBadge,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
