import React, { memo } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MyVehicle } from '@/api/services/vehicle.service';
import Bell from '@/assets/icons/dashboard/bell.svg';
import Menu from '@/assets/icons/dashboard/menu.svg';
import Sos from '@/assets/icons/dashboard/sos.svg';
import LogoFull from '@/assets/icons/logo-full.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { GAP, HEADER_ROW, HERO_ROW, MAX_FONT_SCALE, PROFILE_OVERLAP, carBlockWidth, sidePadding } from '../layout';
import { EASE_OUT, STAGGER, useEntrance, useLoop } from '../motion';
import Glow from './Glow';
import HeroCar from './HeroCar';

const t = strings.dashboard;
const BUTTON = 44;
/** Space under the hero row (the profile bar overlaps the last PROFILE_OVERLAP of it). */
const HERO_BOTTOM = PROFILE_OVERLAP + 16;
export const HERO_RADIUS = 32;

/** Bell: a short swing at the start of every 6s cycle (pivot at the top). */
const BellButton = memo(function BellButtonImpl({ unread, onPress }: { unread?: number; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const swing = useLoop(6000, { delay: 1200 });
  const ripple = useLoop(2000, { delay: 500, easing: EASE_OUT });
  const swingStyle = useAnimatedStyle(() => {
    const k = swing.value / 0.12;
    const deg = k < 1 ? 14 * Math.sin(k * Math.PI * 4) * (1 - k) : 0;
    return { transform: [{ rotate: `${deg}deg` }] };
  });
  const rippleStyle = useAnimatedStyle(() => ({
    opacity: 0.7 * (1 - ripple.value),
    transform: [{ scale: 1 + ripple.value * 1.6 }],
  }));
  const hasUnread = !!unread && unread > 0;
  return (
    <Pressable
      testID="dashboard-notifications"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={hasUnread ? t.notificationsUnreadA11y(unread) : t.notificationsA11y}
      android_ripple={{ color: colors.spotlight.heroButtonBorder, borderless: true, radius: BUTTON / 2 }}
      style={[styles.round, styles.bell]}
    >
      <Animated.View style={[styles.bellIcon, swingStyle]}>
        <Bell width={20} height={20} color={colors.spotlight.onHero} />
      </Animated.View>
      {hasUnread && (
        <View style={styles.unread} pointerEvents="none">
          <Animated.View style={[styles.unreadDot, rippleStyle]} />
          <View style={styles.unreadDot} />
        </View>
      )}
    </Pressable>
  );
});

/** SOS: orange button with a soft expanding pulse ring (1.8s). */
const SosButton = memo(function SosButtonImpl({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const pulse = useLoop(1800, { delay: 400, easing: EASE_OUT });
  const ring = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 0.6 }],
  }));
  return (
    <View style={styles.sosWrap}>
      <Animated.View pointerEvents="none" style={[styles.sosRing, ring]} />
      <Pressable
        testID="dashboard-sos"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t.sosA11y}
        android_ripple={{ color: colors.spotlight.heroButtonBorder, borderless: true, radius: BUTTON / 2 }}
        style={[styles.round, styles.sos]}
      >
        <Sos width={20} height={20} color={colors.spotlight.onSos} />
      </Pressable>
    </View>
  );
});

/**
 * Dashboard "P · Spotlight v2" hero: dark gradient under the status bar (bottom corners r32), two drifting
 * glows clipped to it, menu + STEROW, bell + SOS, then "Welcome {name}!" / email on the left and the car
 * block (min(140, 36% width) × 112) on the right. The text column is `flex: 1, minWidth: 0` beside a
 * fixed-width car column, so long names / emails ellipsise and can never overlap the car.
 */
function DashboardHeader({
  firstName,
  email,
  vehicles = [],
  unread,
  onMenu,
  onBell,
  onSos,
  onOpenVehicle,
}: {
  firstName: string;
  email: string;
  vehicles?: MyVehicle[];
  /** Unread notifications (no API yet: no dot). */
  unread?: number;
  onMenu: () => void;
  onBell: () => void;
  onSos: () => void;
  onOpenVehicle?: (v: MyVehicle) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const side = sidePadding(width);
  const carW = carBlockWidth(width);
  const headerIn = useEntrance(STAGGER.header);
  const welcomeIn = useEntrance(STAGGER.welcome);
  const carIn = useEntrance(STAGGER.car);
  const c = colors.spotlight;
  return (
    <View testID="dashboard-hero" style={[styles.root, { paddingTop: insets.top, paddingHorizontal: side }]}>
      <LinearGradient
        testID="dashboard-hero-gradient"
        colors={[c.heroStart, c.heroMid, c.heroEnd]}
        locations={[0, 0.5, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Glow id="heroGlowViolet" color={c.heroGlowViolet} size={260} opacity={0.55} style={styles.glowViolet} />
      <Glow id="heroGlowBlue" color={c.heroGlowBlue} size={220} opacity={0.4} delay={2000} style={styles.glowBlue} />

      <Animated.View style={[styles.topRow, headerIn]}>
        <Pressable
          testID="dashboard-menu"
          onPress={onMenu}
          accessibilityRole="button"
          accessibilityLabel={t.menuA11y}
          style={styles.menu}
        >
          <Menu width={24} height={24} color={c.onHero} />
        </Pressable>
        <View accessible accessibilityRole="image" accessibilityLabel="STEROW" style={styles.logo}>
          <LogoFull width={96} height={29} color={c.onHero} />
        </View>
        <View style={styles.flex} />
        <BellButton unread={unread} onPress={onBell} />
        <SosButton onPress={onSos} />
      </Animated.View>

      <View style={styles.row}>
        <Animated.View testID="dashboard-hero-text" style={[styles.textCol, welcomeIn]}>
          <AppText
            testID="dashboard-welcome"
            variant="heroWelcome"
            color="spotlight.onHero"
            accessibilityRole="header"
            numberOfLines={2}
            ellipsizeMode="tail"
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {t.welcome(firstName)}
          </AppText>
          {!!email && (
            <AppText
              testID="dashboard-email"
              variant="heroEmail"
              color="spotlight.heroMuted"
              numberOfLines={1}
              ellipsizeMode="tail"
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={styles.email}
            >
              {email}
            </AppText>
          )}
        </Animated.View>
        <Animated.View style={[{ width: carW }, carIn]}>
          <HeroCar width={carW} vehicles={vehicles} onOpen={onOpenVehicle ?? noop} />
        </Animated.View>
      </View>
    </View>
  );
}

const noop = () => {};

export default memo(DashboardHeader);

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    root: {
      overflow: 'hidden',
      paddingBottom: HERO_BOTTOM,
      borderBottomLeftRadius: HERO_RADIUS,
      borderBottomRightRadius: HERO_RADIUS,
      backgroundColor: colors.spotlight.heroStart,
    },
    glowViolet: { left: -90, bottom: -110 },
    glowBlue: { right: -80, top: -70 },
    topRow: { flexDirection: 'row', alignItems: 'center', height: HEADER_ROW, gap: 8 },
    menu: { width: BUTTON, height: BUTTON, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
    logo: { marginLeft: -4 },
    flex: { flex: 1 },
    round: {
      width: BUTTON,
      height: BUTTON,
      borderRadius: BUTTON / 2,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
    },
    bell: { backgroundColor: colors.spotlight.heroButton, borderColor: colors.spotlight.heroButtonBorder },
    bellIcon: { transformOrigin: 'top' },
    unread: { position: 'absolute', top: 10, right: 11, width: 8, height: 8 },
    unreadDot: {
      position: 'absolute',
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.spotlight.lime,
    },
    sosWrap: { width: BUTTON, height: BUTTON },
    sosRing: {
      position: 'absolute',
      width: BUTTON,
      height: BUTTON,
      borderRadius: BUTTON / 2,
      backgroundColor: colors.spotlight.sos,
    },
    sos: { backgroundColor: colors.spotlight.sos, borderColor: colors.spotlight.sos },
    row: { flexDirection: 'row', alignItems: 'center', minHeight: HERO_ROW, marginTop: GAP, gap: GAP },
    textCol: { flex: 1, minWidth: 0, justifyContent: 'center' },
    email: { marginTop: 4 },
  });
