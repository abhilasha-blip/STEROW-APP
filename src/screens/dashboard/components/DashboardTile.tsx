import React, { memo, useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import type { SvgProps } from 'react-native-svg';
import AppText from '@/components/AppText';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { MAX_FONT_SCALE, TILE_HEIGHT } from '../layout';
import { STAGGER, useEntrance, useMotion } from '../motion';
import { PulseRing, Shine } from './Effects';

export type TileTint = 'vehicles' | 'share' | 'book' | 'history' | 'docs' | 'challans';

const TINTS = {
  vehicles: ['tileVehiclesBg', 'tileVehiclesIcon'],
  share: ['tileShareBg', 'tileShareIcon'],
  book: ['tileBookBg', 'tileBookIcon'],
  history: ['tileHistoryBg', 'tileHistoryIcon'],
  docs: ['tileDocsBg', 'tileDocsIcon'],
  challans: ['tileChallansBg', 'tileChallansIcon'],
} as const;

export type DashboardTileProps = {
  icon: React.FC<SvgProps>;
  title: string;
  /** "2 Available"; "–" when unknown. */
  count: string;
  tint: TileTint;
  /** Width from the grid: (screen − 2 × side − 12) / 2. */
  width: number;
  /** Position in the grid (entrance and shine stagger). */
  index: number;
  /** Something needs attention (Challans > 0): red count + pulsing dot. */
  alert?: boolean;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
};

const BUBBLE = 36;
const RADIUS = 22;
const PAD = 16;

/**
 * Spotlight v2 tile: white card (r22, 1pt border, soft shadow), tinted 36pt icon bubble top-left, name and
 * count bottom-left (one line each, ellipsised). At least 96pt tall: grows with the font scale instead of
 * clipping. Press: card scales to .97 and the bubble springs to 1.15; a faint shine sweeps every 3.6s.
 */
function DashboardTile({
  icon: Icon,
  title,
  count,
  tint,
  width,
  index,
  alert,
  disabled,
  onPress,
  testID,
}: DashboardTileProps) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const styles = useThemedStyles(makeStyles);
  const enter = useEntrance(STAGGER.tiles + index * STAGGER.tileStep);
  const pressed = useSharedValue(0);
  const pop = useSharedValue(0);
  const c = colors.spotlight;
  const [bgKey, iconKey] = TINTS[tint];

  const pressIn = useCallback(() => {
    pressed.value = withTiming(1, { duration: reduced ? 0 : 110 });
    pop.value = reduced ? 1 : withSpring(1, { damping: 9, stiffness: 260 });
  }, [pressed, pop, reduced]);
  const pressOut = useCallback(() => {
    pressed.value = withTiming(0, { duration: reduced ? 0 : 160 });
    pop.value = reduced ? 0 : withSpring(0, { damping: 12, stiffness: 220 });
  }, [pressed, pop, reduced]);

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * 0.03 }] }));
  const bubbleStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pop.value * 0.15 }] }));

  const countColor = disabled ? 'spotlight.tileDisabled' : alert ? 'spotlight.danger' : 'dashboard.count';
  return (
    <Animated.View style={[styles.shadow, { width }, enter]}>
      <Animated.View style={[styles.flex, cardStyle]}>
        <Pressable
          testID={testID}
          onPress={onPress}
          onPressIn={pressIn}
          onPressOut={pressOut}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityState={{ disabled: !!disabled }}
          accessibilityLabel={`${title}, ${count}`}
          android_ripple={{ color: c.ripple }}
          style={styles.card}
        >
          <Shine id={`tileShine${index}`} travel={width} color={c.shineOnCard} opacity={0.8} duration={3600} delay={index * 450} band={56} />
          <Animated.View style={[styles.bubble, { backgroundColor: disabled ? c.accentSoft : c[bgKey] }, bubbleStyle]}>
            <Icon width={20} height={20} color={disabled ? c.tileDisabled : c[iconKey]} />
          </Animated.View>
          <View style={styles.text}>
            <AppText
              variant="spotName"
              color={disabled ? 'spotlight.tileDisabled' : 'spotlight.text'}
              numberOfLines={1}
              ellipsizeMode="tail"
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              {title}
            </AppText>
            <View style={styles.countRow}>
              {alert && !disabled && (
                <View style={styles.dotWrap}>
                  <PulseRing size={6} duration={1200} scaleTo={2.6} opacityFrom={0.7} style={styles.dotRing} />
                  <View style={styles.dot} />
                </View>
              )}
              <AppText
                variant="spotCount"
                color={countColor}
                numberOfLines={1}
                ellipsizeMode="tail"
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={styles.count}
              >
                {count}
              </AppText>
            </View>
          </View>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

export default memo(DashboardTile);

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    // iOS shadow / Android elevation on the outer view (never animated); the card itself clips.
    shadow: {
      borderRadius: RADIUS,
      backgroundColor: colors.spotlight.card,
      shadowColor: colors.spotlight.shadow,
      shadowOpacity: 0.07,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 2,
    },
    flex: { flex: 1 },
    card: {
      flex: 1,
      minHeight: TILE_HEIGHT,
      padding: PAD,
      gap: 10,
      justifyContent: 'space-between',
      borderRadius: RADIUS,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.spotlight.border,
      backgroundColor: colors.spotlight.card,
    },
    bubble: { width: BUBBLE, height: BUBBLE, borderRadius: BUBBLE / 2, alignItems: 'center', justifyContent: 'center' },
    text: { gap: 2 },
    countRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    count: { flexShrink: 1 },
    dotWrap: { width: 6, height: 6, alignItems: 'center', justifyContent: 'center' },
    dotRing: { backgroundColor: colors.spotlight.dangerDot },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.spotlight.dangerDot },
  });
