import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Star from '@/assets/icons/loyalty/star.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { CHIP_FONT_SCALE } from '@/features/common/layout';
import { EASE_OUT, useMotion } from '@/screens/dashboard/motion';
import { useTheme, useThemedStyles, type Theme } from '@/theme';

function Bar({ stars, pct, index }: { stars: number; pct: number; index: number }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { reduced } = useMotion();
  const target = Math.max(0, Math.min(100, pct)) / 100;
  const p = useSharedValue(reduced ? target : 0);
  // Fills once, on first view (mount); reduce motion: the final width at once.
  useEffect(() => {
    if (reduced) {
      cancelAnimation(p);
      p.value = target;
      return;
    }
    p.value = withDelay(index * 60, withTiming(target, { duration: 700, easing: EASE_OUT }));
  }, [reduced, target, index, p]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: p.value }] }));
  return (
    <View testID={`rating-bar-${stars}`} style={styles.row} accessible accessibilityLabel={strings.dealers.barA11y(stars, Math.round(pct))}>
      <AppText variant="smallStrong" color="loyalty.heading" maxFontSizeMultiplier={CHIP_FONT_SCALE} style={styles.stars}>
        {stars}
      </AppText>
      <Star width={14} height={14} color={colors.loyalty.star} />
      <View style={styles.track}>
        <Animated.View style={[styles.fill, fill]} />
      </View>
      <AppText variant="meta" color="loyalty.grey" maxFontSizeMultiplier={CHIP_FONT_SCALE} style={styles.pct}>
        {`${Math.round(pct)}%`}
      </AppText>
    </View>
  );
}

/** 5 → 1 star distribution (percentages). */
export default function RatingBars({ distribution }: { distribution: readonly number[] }) {
  return (
    <View style={wrap.col}>
      {distribution.map((pct, i) => (
        <Bar key={i} stars={5 - i} pct={pct} index={i} />
      ))}
    </View>
  );
}

const wrap = StyleSheet.create({ col: { gap: 6, flex: 1, minWidth: 0 } });

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    stars: { width: 12, textAlign: 'right' },
    track: { flex: 1, minWidth: 24, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.loyalty.barTrack, marginLeft: 4 },
    fill: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, transformOrigin: 'left', borderRadius: 3, backgroundColor: colors.loyalty.barFill },
    pct: { width: 38, textAlign: 'right' },
  });
