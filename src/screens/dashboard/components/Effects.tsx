import React, { memo, type ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { EASE_IN_OUT, EASE_OUT, useEntrance, useLoop } from '../motion';

/**
 * A soft shine band sweeping left → right across its (overflow-hidden) parent, then resting until the
 * next cycle. Transform only; the gradient is a static SVG (no transparent-black banding). `color` must be
 * solid: SVG stops take their alpha from `opacity` (an rgba stopColor's alpha isn't reliably applied).
 */
export const Shine = memo(function ShineImpl({
  id,
  travel,
  color,
  opacity,
  duration,
  delay = 0,
  band = 36,
}: {
  id: string;
  /** Parent width (the band ends past it). */
  travel: number;
  /** Solid colour. */
  color: string;
  /** Peak opacity at the band's centre. */
  opacity: number;
  duration: number;
  delay?: number;
  band?: number;
}) {
  const p = useLoop(duration, { delay });
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(p.value, [0, 0.45, 1], [-band * 1.5, travel + band * 0.5, travel + band * 0.5]) },
      { skewX: '-20deg' },
    ],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.shine, { width: band }, style]}>
      <Svg width={band} height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={color} stopOpacity={0} />
            <Stop offset="0.5" stopColor={color} stopOpacity={opacity} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width={band} height="100%" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
});

/** An arrow (or any child) nudging 4pt to the right and back (1.4s). */
export const Nudge = memo(function NudgeImpl({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const p = useLoop(700, { reverse: true, easing: EASE_IN_OUT, delay });
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * 4 }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
});

/** A ring / disc that expands and fades from behind its sibling (pulse rings, ripples, radar). */
export const PulseRing = memo(function PulseRingImpl({
  size,
  duration,
  delay = 0,
  scaleTo,
  opacityFrom = 0.5,
  style,
}: {
  size: number;
  duration: number;
  delay?: number;
  scaleTo: number;
  opacityFrom?: number;
  /** Colour (backgroundColor / borderColor) and position. */
  style: StyleProp<ViewStyle>;
}) {
  const p = useLoop(duration, { delay, easing: EASE_OUT });
  const anim = useAnimatedStyle(() => ({
    opacity: opacityFrom * (1 - p.value),
    transform: [{ scale: 1 + p.value * (scaleTo - 1) }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }, style, anim]}
    />
  );
});

/** Fade + rise children in once (the dashboard entrance) after `delay` ms. */
export const Enter = memo(function EnterImpl({
  delay,
  style,
  children,
}: {
  delay: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const enter = useEntrance(delay);
  return <Animated.View style={[style, enter]}>{children}</Animated.View>;
});

const styles = StyleSheet.create({
  shine: { position: 'absolute', top: -8, bottom: -8, left: 0 },
  ring: { position: 'absolute' },
});
