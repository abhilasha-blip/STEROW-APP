import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import CheckIcon from '@/assets/icons/loyalty/check.svg';
import CopyIcon from '@/assets/icons/loyalty/copy.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { CHIP_FONT_SCALE } from '@/features/common/layout';
import { haptics } from '@/services/haptics';
import { useTheme, useThemedStyles, type Theme } from '@/theme';

const t = strings.referFriend;
export const COPIED_MS = 2000;

/** The dashed code box + "Copy Code" (clipboard, haptic, "Copied" for 2s, a quick pop). */
export default function ReferralCodeBox({ code }: { code: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reduced = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  useEffect(() => () => {
    if (timer.current) {
      clearTimeout(timer.current);
    }
  }, []);

  const copy = () => {
    Clipboard.setString(code);
    haptics.success();
    if (!reduced) {
      pop.value = withSequence(withTiming(1.06, { duration: 90 }), withTiming(1, { duration: 140 }));
    }
    setCopied(true);
    AccessibilityInfo.announceForAccessibility?.(t.copiedA11y);
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  };

  const Icon = copied ? CheckIcon : CopyIcon;
  return (
    <View style={styles.row}>
      <View style={styles.codeBox} accessible accessibilityLabel={t.codeA11y(code)} testID="referral-code">
        <AppText variant="bannerTitle" color="loyalty.accent" style={styles.code} numberOfLines={2} maxFontSizeMultiplier={CHIP_FONT_SCALE} selectable>
          {code}
        </AppText>
      </View>
      <Animated.View style={popStyle}>
        <Pressable
          testID="referral-copy"
          onPress={copy}
          accessibilityRole="button"
          accessibilityLabel={copied ? t.copiedA11y : t.copyA11y}
          style={({ pressed }) => [styles.copy, pressed && styles.pressed]}
        >
          <Icon width={20} height={20} color={copied ? colors.loyalty.joined : colors.loyalty.text} />
          <AppText variant="smallStrong" color="loyalty.text" maxFontSizeMultiplier={CHIP_FONT_SCALE} numberOfLines={1}>
            {copied ? t.copied : t.copy}
          </AppText>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    // Wraps: a long code takes the full row and the button moves under it.
    row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
    codeBox: {
      flexGrow: 1,
      flexBasis: 160,
      minWidth: 0,
      minHeight: 48,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.loyalty.codeBorder,
      backgroundColor: colors.loyalty.codeBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    code: { fontWeight: '700', letterSpacing: 1.5, textAlign: 'center' },
    copy: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 48,
      paddingHorizontal: 14,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.loyalty.outlineBorder,
      backgroundColor: colors.loyalty.card,
    },
    pressed: { opacity: 0.75 },
  });
