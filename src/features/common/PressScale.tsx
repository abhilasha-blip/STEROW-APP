import React, { type PropsWithChildren } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

type Props = PropsWithChildren<Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; scaleTo?: number }>;

/** A pressable card that scales to 0.98 while pressed (transform only; reduce motion: no scale). */
export default function PressScale({ style, scaleTo = 0.98, children, onPressIn, onPressOut, ...rest }: Props) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: 1 - p.value * (1 - scaleTo) }] }));
  return (
    <Animated.View style={[style, anim]}>
      <Pressable
        {...rest}
        onPressIn={e => {
          if (!reduced) {
            p.value = withTiming(1, { duration: 90 });
          }
          onPressIn?.(e);
        }}
        onPressOut={e => {
          p.value = withTiming(0, { duration: 120 });
          onPressOut?.(e);
        }}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
