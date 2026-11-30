import React, { memo } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { EASE_IN_OUT, useLoop } from '../motion';

const DRIFT_X = 26;
const DRIFT_Y = 20;
const DRIFT_MS = 16000;

/**
 * A soft glow: an SVG radial gradient (no blur filters), drifting ~26×20pt over 16s on the UI thread
 * (transform only). The SVG itself never re-renders while it moves.
 */
function Glow({
  id,
  color,
  size,
  opacity = 1,
  delay = 0,
  style,
}: {
  /** Unique gradient id. */
  id: string;
  color: string;
  size: number;
  opacity?: number;
  delay?: number;
  /** Position (top / left / right / bottom). */
  style?: StyleProp<ViewStyle>;
}) {
  // Half a drift each way (ping-pong); at rest it sits centred.
  const p = useLoop(DRIFT_MS / 2, { reverse: true, easing: EASE_IN_OUT, delay, rest: 0.5 });
  const drift = useAnimatedStyle(() => ({
    transform: [{ translateX: (p.value - 0.5) * DRIFT_X }, { translateY: (0.5 - p.value) * DRIFT_Y }],
  }));
  const r = size / 2;
  return (
    <Animated.View pointerEvents="none" style={[styles.glow, { width: size, height: size }, style, drift]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx={r} cy={r} rx={r} ry={r} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="0.45" stopColor={color} stopOpacity={opacity * 0.42} />
            <Stop offset="0.75" stopColor={color} stopOpacity={opacity * 0.12} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

export default memo(Glow);

const styles = StyleSheet.create({
  glow: { position: 'absolute' },
});
