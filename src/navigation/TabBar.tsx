import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SvgProps } from 'react-native-svg';
import Gift from '@/assets/icons/dashboard/gift.svg';
import Handshake from '@/assets/icons/dashboard/handshake.svg';
import Headset from '@/assets/icons/dashboard/headset.svg';
import Home from '@/assets/icons/dashboard/home.svg';
import Wrench from '@/assets/icons/dashboard/wrench.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { TabParamList } from './types';
import { TAB_INDICATOR_SLIDES } from './transitions';

export const TABS: Record<keyof TabParamList, { label: string; icon: React.FC<SvgProps> }> = {
  HomeTab: { label: strings.tabs.home, icon: Home },
  ServicesTab: { label: strings.tabs.services, icon: Wrench },
  RewardsTab: { label: strings.tabs.rewards, icon: Gift },
  DealersTab: { label: strings.tabs.dealers, icon: Handshake },
  HelpTab: { label: strings.tabs.help, icon: Headset },
};

/** Floating pill: 70 high, 16pt side margins, sitting right on the safe-area bottom (no extra gap). */
export const TAB_BAR_HEIGHT = 70;
const SIDE = 16;
const PAD = 6;
/** The accent pill: 7pt inside the bar vertically, 3pt inside its tab horizontally. */
const INDICATOR_INSET = 7;
const INDICATOR_SIDE = 3;
const SLIDE = { duration: 350, easing: Easing.bezier(0.2, 0.8, 0.2, 1) };

const TabItem = memo(function TabItemImpl({
  routeName,
  label,
  icon: Icon,
  focused,
  onPress,
}: {
  routeName: string;
  label: string;
  icon: React.FC<SvgProps>;
  focused: boolean;
  onPress: (routeName: string) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reduced = useReducedMotion();
  const press = useSharedValue(0);
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - press.value * 0.2 }] }));
  const color = focused ? colors.spotlight.tabActive : colors.spotlight.tabInactive;
  return (
    <Pressable
      testID={`tab-${routeName}`}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      style={styles.item}
      android_ripple={{ color: colors.spotlight.ripple, borderless: true, radius: 30 }}
      onPressIn={() => {
        press.value = withTiming(1, { duration: reduced ? 0 : 110 });
      }}
      onPressOut={() => {
        press.value = withTiming(0, { duration: reduced ? 0 : 180 });
      }}
      onPress={() => onPress(routeName)}
    >
      <Animated.View style={iconStyle}>
        <Icon width={22} height={22} color={color} />
      </Animated.View>
      <AppText
        variant="spotTab"
        color={focused ? 'spotlight.tabActive' : 'spotlight.tabInactive'}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
        style={styles.label}
      >
        {label}
      </AppText>
    </Pressable>
  );
});

/**
 * Spotlight v2 tab bar: a floating white pill with an accent pill behind the active tab (it moves without
 * a transition; TAB_INDICATOR_SLIDES brings back the 350ms cubic-bezier .2,.8,.2,1 slide) and white
 * active icon / label. It keeps its own layout space
 * under the screens (it isn't laid over them), so no screen's content can hide behind it. Not rendered
 * at all when the focused tab's `tabBarStyle` says `display: 'none'` (Book a Service).
 */
export default function TabBar({ state, navigation, descriptors }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(makeStyles);
  const reduced = useReducedMotion();
  const [innerWidth, setInnerWidth] = useState(0);
  const x = useSharedValue(0);
  const placed = useRef(false);
  const count = state.routes.length;
  const tabW = innerWidth / count;

  useEffect(() => {
    if (!tabW) {
      return;
    }
    const to = state.index * tabW;
    // First layout: put the indicator in place; afterwards it jumps (TAB_INDICATOR_SLIDES: slide).
    x.value = TAB_INDICATOR_SLIDES && placed.current && !reduced ? withTiming(to, SLIDE) : to;
    placed.current = true;
  }, [state.index, tabW, reduced, x]);

  const indicatorStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const onLayout = useCallback((e: LayoutChangeEvent) => setInnerWidth(e.nativeEvent.layout.width - 2 * PAD), []);
  const onPress = useCallback(
    (routeName: string) => {
      const route = state.routes.find(r => r.name === routeName);
      if (!route) {
        return;
      }
      const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!event.defaultPrevented) {
        // Home pops back to the dashboard when already selected.
        navigation.navigate(route.name, route.name === 'HomeTab' ? { screen: 'Home' } : undefined);
      }
    },
    [navigation, state.routes],
  );

  const focusedOptions = descriptors[state.routes[state.index].key]?.options;
  if (StyleSheet.flatten(focusedOptions?.tabBarStyle)?.display === 'none') {
    return null;
  }
  return (
    <View testID="tab-bar" style={[styles.bar, { paddingBottom: insets.bottom }]}>
      <View style={styles.pill} onLayout={onLayout}>
        {tabW > 0 && (
          <Animated.View
            testID="tab-indicator"
            pointerEvents="none"
            style={[styles.indicator, { width: tabW - 2 * INDICATOR_SIDE }, indicatorStyle]}
          />
        )}
        {state.routes.map((route, index) => {
          const { label, icon } = TABS[route.name as keyof TabParamList];
          return (
            <TabItem
              key={route.key}
              routeName={route.name}
              label={label}
              icon={icon}
              focused={state.index === index}
              onPress={onPress}
            />
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    bar: { paddingHorizontal: SIDE, paddingTop: 8, backgroundColor: colors.spotlight.bg },
    pill: {
      flexDirection: 'row',
      minHeight: TAB_BAR_HEIGHT,
      paddingHorizontal: PAD,
      borderRadius: TAB_BAR_HEIGHT / 2,
      backgroundColor: colors.spotlight.tabBar,
      borderWidth: 1,
      borderColor: colors.spotlight.border,
      shadowColor: colors.spotlight.shadow,
      shadowOpacity: 0.12,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 8 },
      elevation: 8,
    },
    indicator: {
      position: 'absolute',
      top: INDICATOR_INSET,
      bottom: INDICATOR_INSET,
      left: PAD + INDICATOR_SIDE,
      borderRadius: TAB_BAR_HEIGHT / 2 - INDICATOR_INSET,
      backgroundColor: colors.spotlight.accent,
    },
    item: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingVertical: 6 },
    label: { marginTop: 4 },
  });
