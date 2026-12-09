import React, { memo, useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import {
  AccessibilityInfo,
  FlatList,
  Pressable,
  StyleSheet,
  View,
  type ListRenderItem,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { cancelAnimation, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { LINEAR, useMotion } from '@/screens/dashboard/motion';
import { useThemedStyles, type Theme } from '@/theme';

export const AUTO_ADVANCE_MS = 4500;
const ACTIVE_W = 40;
const DOT_W = 16;
const DOT_H = 6;

const Dot = memo(function DotImpl({
  index,
  active,
  progress,
  label,
  onSelect,
  testID,
}: {
  index: number;
  active: boolean;
  progress: SharedValue<number>;
  label: string;
  onSelect: (i: number) => void;
  testID: string;
}) {
  const styles = useThemedStyles(makeStyles);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: active ? progress.value : 0 }] }));
  return (
    <Pressable
      testID={`${testID}-dot-${index}`}
      onPress={() => onSelect(index)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      hitSlop={{ top: 12, bottom: 12, left: 4, right: 4 }}
      style={styles.dotTouch}
    >
      <View style={[styles.track, { width: active ? ACTIVE_W : DOT_W }]}>
        <Animated.View style={[styles.fill, fill]} />
      </View>
    </Pressable>
  );
});

type Props<T> = {
  items: readonly T[];
  keyOf: (item: T) => string;
  /** Full-width pages: `width` is the page width. */
  renderItem: (item: T, width: number) => ReactElement;
  width: number;
  dotLabel: (n: number, total: number) => string;
  testID: string;
};

/**
 * Paged carousel with segment dots. The active dot fills over 4.5s on the UI thread, then the next page
 * shows (looping). Touch / drag pauses it; blur, background, reduce motion and a screen reader stop it
 * (useMotion: the screen's MotionProvider), and it always starts again from a fresh dot. Manual swipe and
 * the dots always work. One item: no dots, no auto-advance.
 */
function AutoCarousel<T>({ items, keyOf, renderItem, width, dotLabel, testID }: Props<T>) {
  const styles = useThemedStyles(makeStyles);
  const { running, reduced } = useMotion();
  const listRef = useRef<FlatList<T>>(null);
  const [index, setIndex] = useState(0);
  const [holding, setHolding] = useState(false);
  const [screenReader, setScreenReader] = useState(false);
  const progress = useSharedValue(0);
  const armed = useSharedValue(0);
  const count = items.length;
  const current = Math.min(index, Math.max(count - 1, 0));
  const multi = count > 1;
  const auto = multi && running && !reduced && !screenReader && !holding;

  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled?.().then(setScreenReader, () => undefined);
    const sub = AccessibilityInfo.addEventListener?.('screenReaderChanged', setScreenReader);
    return () => sub?.remove();
  }, []);

  const goTo = useCallback(
    (i: number) => {
      listRef.current?.scrollToOffset({ offset: i * width, animated: !reduced });
      setIndex(i);
    },
    [width, reduced],
  );
  const advanceRef = useRef(() => {});
  advanceRef.current = () => goTo((current + 1) % Math.max(count, 1));
  const onCycleEnd = useCallback(() => advanceRef.current(), []);

  useEffect(() => {
    cancelAnimation(progress);
    armed.value = 0;
    if (!auto) {
      progress.value = reduced && multi ? 1 : 0;
      return;
    }
    progress.value = 0;
    armed.value = 1;
    progress.value = withTiming(1, { duration: AUTO_ADVANCE_MS, easing: LINEAR });
    return () => {
      cancelAnimation(progress);
      armed.value = 0;
    };
  }, [auto, current, reduced, multi, progress, armed]);

  useAnimatedReaction(
    () => armed.value === 1 && progress.value >= 1,
    (isDone, wasDone) => {
      if (isDone && !wasDone) {
        armed.value = 0;
        scheduleOnRN(onCycleEnd);
      }
    },
  );

  const settle = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const i = Math.round(e.nativeEvent.contentOffset.x / Math.max(width, 1));
      setIndex(Math.max(0, Math.min(count - 1, i)));
      setHolding(false);
    },
    [width, count],
  );
  const render = useCallback<ListRenderItem<T>>(({ item }) => <View style={{ width }}>{renderItem(item, width)}</View>, [renderItem, width]);
  const getItemLayout = useCallback((_: ArrayLike<T> | null | undefined, i: number) => ({ length: width, offset: width * i, index: i }), [width]);

  if (count === 0) {
    return null;
  }
  return (
    <View testID={testID}>
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={keyOf}
        renderItem={render}
        horizontal
        pagingEnabled
        scrollEnabled={multi}
        showsHorizontalScrollIndicator={false}
        nestedScrollEnabled
        getItemLayout={getItemLayout}
        style={{ width }}
        onTouchStart={() => setHolding(true)}
        onTouchEnd={() => setHolding(false)}
        onTouchCancel={() => setHolding(false)}
        onScrollBeginDrag={() => setHolding(true)}
        onMomentumScrollEnd={settle}
      />
      {multi && (
        <View style={styles.dots}>
          {items.map((it, i) => (
            <Dot key={keyOf(it)} index={i} active={i === current} progress={progress} label={dotLabel(i + 1, count)} onSelect={goTo} testID={testID} />
          ))}
        </View>
      )}
    </View>
  );
}

export default memo(AutoCarousel) as typeof AutoCarousel;

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 4 },
    dotTouch: { height: 32, justifyContent: 'center' },
    track: { height: DOT_H, borderRadius: DOT_H / 2, overflow: 'hidden', backgroundColor: colors.loyalty.dotTrack },
    fill: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, transformOrigin: 'left', backgroundColor: colors.loyalty.dotActive },
  });
