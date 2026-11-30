import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  FlatList,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type ListRenderItem,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { strings } from '@/constants/strings';
import { useThemedStyles, type Theme } from '@/theme';
import type { DashboardPromo } from '../dashboardPromos';
import { GAP, sidePadding } from '../layout';
import { LINEAR, useMotion } from '../motion';
import PromoCard, { promoIconSize } from './PromoCard';

const t = strings.dashboard.promos;

export const AUTO_ADVANCE_MS = 4500;
/** The next card peeks in this much at the right edge. */
const PEEK = 24;
const BAR_H = 4;
const BAR_TOUCH = 44;

/** Card width: screen − 2 × side − 24 (the peek); a single slide takes the full content width. */
export const promoCardWidth = (screen: number, count: number) =>
  screen - 2 * sidePadding(screen) - (count > 1 ? PEEK : 0);

/** One segment: past slides full, the active one filling with `progress`, later ones empty. */
const Bar = memo(function BarImpl({
  index,
  count,
  state,
  progress,
  onSelect,
}: {
  index: number;
  count: number;
  state: 'past' | 'active' | 'next';
  progress: SharedValue<number>;
  onSelect: (i: number) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const fill = useAnimatedStyle(() => ({
    transform: [{ scaleX: state === 'active' ? progress.value : state === 'past' ? 1 : 0 }],
  }));
  return (
    <Pressable
      testID={`promo-bar-${index}`}
      onPress={() => onSelect(index)}
      accessibilityRole="button"
      accessibilityLabel={t.barA11y(index + 1, count)}
      accessibilityState={{ selected: state === 'active' }}
      style={styles.barTouch}
    >
      <View style={styles.track}>
        <Animated.View style={[styles.fill, fill]} />
      </View>
    </Pressable>
  );
});

/**
 * Promo carousel (last dashboard section): horizontal paging FlatList (snap = card + gap, the next card
 * peeking 24pt) and one progress segment per slide under it.
 *
 * Auto-advance: the active segment fills over 4.5s on the UI thread (a Reanimated timing, no JS timers,
 * no per-frame setState); when it completes, a UI-thread reaction moves to the next slide (looping to the
 * first). Touching / dragging pauses it; the slide you land on starts a fresh bar. Blur, background,
 * reduce motion and an active screen reader stop it (bar reset, never left half filled); focus /
 * foreground starts the cycle again from 0. A single slide shows no bars and never advances.
 * The slide index is this component's own state, so advancing never re-renders the dashboard.
 */
function PromoCarousel({
  promos,
  onOpen,
}: {
  promos: readonly DashboardPromo[];
  onOpen: (promo: DashboardPromo) => void;
}) {
  const { width } = useWindowDimensions();
  const styles = useThemedStyles(makeStyles);
  const { running, reduced } = useMotion();
  const listRef = useRef<FlatList<DashboardPromo>>(null);
  const [index, setIndex] = useState(0);
  const [holding, setHolding] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [screenReader, setScreenReader] = useState(false);
  const progress = useSharedValue(0);
  /** 1 while a cycle is filling: only then may reaching 1 advance (never a static / reduced bar). */
  const armed = useSharedValue(0);

  const count = promos.length;
  const side = sidePadding(width);
  const cardW = promoCardWidth(width, count);
  const interval = cardW + GAP;
  const current = Math.min(index, Math.max(count - 1, 0));
  const multi = count > 1;
  const auto = multi && running && !reduced && !screenReader && !holding && !dragging;

  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled?.().then(setScreenReader, () => undefined);
    const sub = AccessibilityInfo.addEventListener?.('screenReaderChanged', setScreenReader);
    return () => sub?.remove();
  }, []);

  const goTo = useCallback(
    (i: number) => {
      listRef.current?.scrollToOffset({ offset: i * interval, animated: !reduced });
      setIndex(i);
    },
    [interval, reduced],
  );

  // The latest "next slide" for the UI-thread reaction (stable function, fresh state).
  const advanceRef = useRef(() => {});
  advanceRef.current = () => goTo((current + 1) % Math.max(count, 1));
  const onCycleEnd = useCallback(() => advanceRef.current(), []);

  // (Re)start or stop the bar whenever the slide or anything that pauses it changes.
  useEffect(() => {
    cancelAnimation(progress);
    armed.value = 0;
    if (!auto) {
      // Reduce motion: the final static state (active bar full); paused: a fresh bar on resume.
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
    (done, wasDone) => {
      if (done && !wasDone) {
        armed.value = 0;
        scheduleOnRN(onCycleEnd);
      }
    },
  );

  // Screen readers hear the slide change (not on first render).
  const announced = useRef(current);
  useEffect(() => {
    if (announced.current !== current && promos[current]) {
      AccessibilityInfo.announceForAccessibility?.(t.changedA11y(current + 1, count, promos[current].label));
    }
    announced.current = current;
  }, [current, count, promos]);

  const settle = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const i = Math.round(e.nativeEvent.contentOffset.x / interval);
      setIndex(Math.max(0, Math.min(count - 1, i)));
      setDragging(false);
    },
    [interval, count],
  );
  const onScrollEndDrag = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      // No momentum (released without a fling): settle here, the snap still lands on this slide.
      if (Math.abs(e.nativeEvent.velocity?.x ?? 0) < 0.05) {
        settle(e);
      }
    },
    [settle],
  );

  const renderItem = useCallback<ListRenderItem<DashboardPromo>>(
    ({ item, index: i }) => (
      <View style={[styles.cell, i < count - 1 && styles.cellGap]}>
        <PromoCard promo={item} width={cardW} iconSize={promoIconSize(width)} active={i === current} onPress={onOpen} />
      </View>
    ),
    [styles, count, cardW, width, current, onOpen],
  );
  const getItemLayout = useCallback(
    (_: ArrayLike<DashboardPromo> | null | undefined, i: number) => ({ length: interval, offset: interval * i, index: i }),
    [interval],
  );

  if (count === 0) {
    return null;
  }
  return (
    <View testID="promo-carousel">
      <FlatList
        ref={listRef}
        data={promos}
        keyExtractor={p => p.id}
        renderItem={renderItem}
        extraData={current}
        horizontal
        scrollEnabled={multi}
        showsHorizontalScrollIndicator={false}
        snapToInterval={interval}
        decelerationRate="fast"
        disableIntervalMomentum
        nestedScrollEnabled
        getItemLayout={getItemLayout}
        style={{ marginHorizontal: -side }}
        // Right padding = side + peek: the last card snaps to the same left edge as the others.
        contentContainerStyle={{ paddingLeft: side, paddingRight: side + (multi ? PEEK : 0) }}
        onTouchStart={() => setHolding(true)}
        onTouchEnd={() => setHolding(false)}
        onTouchCancel={() => setHolding(false)}
        onScrollBeginDrag={() => setDragging(true)}
        onScrollEndDrag={onScrollEndDrag}
        onMomentumScrollEnd={settle}
      />
      {multi && (
        <View style={styles.bars}>
          {promos.map((p, i) => (
            <Bar
              key={p.id}
              index={i}
              count={count}
              state={i < current ? 'past' : i === current ? 'active' : 'next'}
              progress={progress}
              onSelect={goTo}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export default memo(PromoCarousel);

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    // Cells stretch to the tallest card, and each card fills its cell: all slides share one height.
    cell: { flex: 1, flexDirection: 'row' },
    cellGap: { marginRight: GAP },
    bars: { flexDirection: 'row', gap: 8 },
    barTouch: { flex: 1, height: BAR_TOUCH, justifyContent: 'center' },
    track: { height: BAR_H, borderRadius: BAR_H / 2, overflow: 'hidden', backgroundColor: colors.spotlight.promoTrack },
    fill: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      borderRadius: BAR_H / 2,
      transformOrigin: 'left',
      backgroundColor: colors.spotlight.promoFill,
    },
  });
