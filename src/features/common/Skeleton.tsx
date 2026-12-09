import React from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { strings } from '@/constants/strings';
import { EASE_IN_OUT, useLoop } from '@/screens/dashboard/motion';
import { useThemedStyles, type Theme } from '@/theme';

/** One grey block that pulses (opacity) while motion runs; reduce motion / unfocused: static. */
export function SkeletonBlock({ width = '100%', height, radius = 8, style }: { width?: DimensionValue; height: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const styles = useThemedStyles(makeStyles);
  const p = useLoop(900, { reverse: true, easing: EASE_IN_OUT, rest: 1 });
  const anim = useAnimatedStyle(() => ({ opacity: 0.45 + 0.55 * p.value }));
  return <Animated.View style={[styles.block, { width, height, borderRadius: radius }, anim, style]} />;
}

/** A card of `rows` list rows (avatar + two lines + a trailing chip). */
export function SkeletonList({ rows = 3, testID }: { rows?: number; testID?: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID={testID} style={styles.card} accessible accessibilityLabel={strings.loyalty.loading} accessibilityState={{ busy: true }}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.row}>
          <SkeletonBlock width={40} height={40} radius={20} />
          <View style={styles.lines}>
            <SkeletonBlock width="55%" height={14} />
            <SkeletonBlock width="35%" height={12} style={styles.second} />
          </View>
          <SkeletonBlock width={64} height={24} radius={12} />
        </View>
      ))}
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    block: { backgroundColor: colors.loyalty.skeleton },
    card: { backgroundColor: colors.loyalty.card, borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 4 },
    row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
    lines: { flex: 1 },
    second: { marginTop: 8 },
  });
