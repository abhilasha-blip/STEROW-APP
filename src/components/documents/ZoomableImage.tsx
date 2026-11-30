import React from 'react';
import { Image, StyleSheet, type ImageErrorEvent } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

/** Zoom limits; a double tap toggles between 1× and DOUBLE_TAP_SCALE. */
export const MIN_SCALE = 1;
export const MAX_SCALE = 5;
export const DOUBLE_TAP_SCALE = 2.5;

type Props = {
  uri: string;
  onLoad: () => void;
  onError: (e: ImageErrorEvent) => void;
  accessibilityLabel: string;
  testID?: string;
};

const clamp = (v: number, min: number, max: number) => {
  'worklet';
  return Math.min(max, Math.max(min, v));
};

/**
 * A full-screen image (contain) with pinch-to-zoom (1–5×), pan while zoomed (kept inside the image's
 * edges) and double-tap to zoom in / reset. Gesture Handler 3 hooks + Reanimated, so it runs on the UI
 * thread on iOS and Android alike.
 */
export default function ZoomableImage({ uri, onLoad, onError, accessibilityLabel, testID }: Props) {
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  /** Keeps the zoomed image covering the screen: at scale s it may move (s - 1) / 2 of its size. */
  const bound = (s: number) => {
    'worklet';
    x.value = clamp(x.value, (-width.value * (s - 1)) / 2, (width.value * (s - 1)) / 2);
    y.value = clamp(y.value, (-height.value * (s - 1)) / 2, (height.value * (s - 1)) / 2);
  };
  const reset = () => {
    'worklet';
    scale.value = withTiming(1);
    x.value = withTiming(0);
    y.value = withTiming(0);
    savedScale.value = 1;
    savedX.value = 0;
    savedY.value = 0;
  };

  const pinch = usePinchGesture({
    onUpdate: e => {
      'worklet';
      // A little past the limits while pinching feels natural; settled on release.
      scale.value = clamp(savedScale.value * e.scale, MIN_SCALE * 0.8, MAX_SCALE * 1.2);
      bound(Math.max(scale.value, 1));
    },
    onDeactivate: () => {
      'worklet';
      if (scale.value <= MIN_SCALE) {
        reset();
        return;
      }
      const settled = Math.min(scale.value, MAX_SCALE);
      scale.value = withTiming(settled);
      savedScale.value = settled;
      bound(settled);
      savedX.value = x.value;
      savedY.value = y.value;
    },
  });

  const pan = usePanGesture({
    averageTouches: true,
    onUpdate: e => {
      'worklet';
      if (savedScale.value <= MIN_SCALE && scale.value <= MIN_SCALE) {
        return;
      }
      x.value = savedX.value + e.translationX;
      y.value = savedY.value + e.translationY;
      bound(Math.max(scale.value, 1));
    },
    onDeactivate: () => {
      'worklet';
      savedX.value = x.value;
      savedY.value = y.value;
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onDeactivate: e => {
      'worklet';
      if (e.canceled) {
        return;
      }
      if (savedScale.value > MIN_SCALE) {
        reset();
      } else {
        scale.value = withTiming(DOUBLE_TAP_SCALE);
        savedScale.value = DOUBLE_TAP_SCALE;
      }
    },
  });

  const gesture = useExclusiveGestures(doubleTap, useSimultaneousGestures(pinch, pan));

  const animated = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        testID={testID}
        style={[StyleSheet.absoluteFill, animated]}
        onLayout={e => {
          width.value = e.nativeEvent.layout.width;
          height.value = e.nativeEvent.layout.height;
        }}
      >
        <Image
          testID={testID ? `${testID}-image` : undefined}
          source={{ uri }}
          resizeMode="contain"
          style={StyleSheet.absoluteFill}
          onLoad={onLoad}
          onError={onError}
          accessible
          accessibilityRole="image"
          accessibilityLabel={accessibilityLabel}
        />
      </Animated.View>
    </GestureDetector>
  );
}
