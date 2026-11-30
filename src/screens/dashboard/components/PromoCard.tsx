import React, { memo, useCallback, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import type { SvgProps } from 'react-native-svg';
import CalendarCheck from '@/assets/icons/dashboard/calendar-check.svg';
import Gift from '@/assets/icons/dashboard/gift.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { DashboardPromo, PromoIcon } from '../dashboardPromos';
import { MAX_FONT_SCALE } from '../layout';
import { EASE_OUT, useMotion } from '../motion';
import { PulseRing, Shine } from './Effects';

const t = strings.dashboard.promos;

const ICONS: Record<PromoIcon, React.FC<SvgProps>> = { calendarCheck: CalendarCheck, gift: Gift };

export const PROMO_RADIUS = 28;
export const PROMO_MIN_HEIGHT = 120;
const PAD = 20;
/** Icon circle: 64, 52 on narrow phones (< 360pt). */
export const promoIconSize = (screenWidth: number) => (screenWidth < 360 ? 52 : 64);

/**
 * Promo card: gradient (r28, ≥120pt, grows with the font scale), small-caps label + bold headline (3 lines
 * max, ellipsised) in a `flex: 1, minWidth: 0` column, and a round icon on the right that the text can never
 * run under. The active card gets a slow icon pulse ring and a gloss sweep every 6s; becoming active pops
 * the icon in and fades the headline in. Press: scale .98.
 */
function PromoCard({
  promo,
  width,
  iconSize,
  active,
  onPress,
}: {
  promo: DashboardPromo;
  width: number;
  iconSize: number;
  active: boolean;
  onPress: (promo: DashboardPromo) => void;
}) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const styles = useThemedStyles(makeStyles);
  const c = colors.spotlight;
  const Icon = ICONS[promo.icon];
  const start = c[`${promo.gradient}Start`];
  const end = c[`${promo.gradient}End`];

  const pressed = useSharedValue(0);
  const pop = useSharedValue(1);
  const fade = useSharedValue(1);
  useEffect(() => {
    if (!active || reduced) {
      pop.value = 1;
      fade.value = 1;
      return;
    }
    pop.value = 0.6;
    pop.value = withSpring(1, { damping: 10, stiffness: 180 });
    fade.value = 0;
    fade.value = withTiming(1, { duration: 400, easing: EASE_OUT });
  }, [active, reduced, pop, fade]);

  const pressIn = useCallback(() => {
    pressed.value = withTiming(1, { duration: reduced ? 0 : 120 });
  }, [pressed, reduced]);
  const pressOut = useCallback(() => {
    pressed.value = withTiming(0, { duration: reduced ? 0 : 120 });
  }, [pressed, reduced]);
  const handlePress = useCallback(() => onPress(promo), [onPress, promo]);

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * 0.02 }] }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const headlineStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  return (
    <Animated.View style={[styles.shadow, { width, backgroundColor: end }, cardStyle]}>
      <Pressable
        testID={`promo-${promo.id}`}
        onPress={handlePress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        accessibilityRole="button"
        accessibilityLabel={t.slideA11y(promo.label, promo.headline)}
        android_ripple={{ color: c.heroButtonBorder }}
        style={styles.card}
      >
        <LinearGradient
          colors={[start, end]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {active && (
          <Shine id={`promoShine-${promo.id}`} travel={width} color={c.shineOnButton} opacity={0.22} duration={6000} delay={1500} band={64} />
        )}
        <View style={styles.text}>
          <AppText
            variant="promoLabel"
            color="spotlight.promoLabel"
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {promo.label.toUpperCase()}
          </AppText>
          <Animated.View style={headlineStyle}>
            <AppText
              testID={`promo-${promo.id}-headline`}
              variant="promoHeadline"
              color="spotlight.onHero"
              numberOfLines={3}
              ellipsizeMode="tail"
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={styles.headline}
            >
              {promo.headline}
            </AppText>
          </Animated.View>
        </View>
        <View style={[styles.iconWrap, { width: iconSize, height: iconSize }]}>
          {active && (
            <PulseRing size={iconSize} duration={2400} delay={600} scaleTo={1.35} opacityFrom={0.35} style={styles.ring} />
          )}
          <Animated.View
            style={[styles.iconCircle, { width: iconSize, height: iconSize, borderRadius: iconSize / 2 }, iconStyle]}
          >
            <Icon width={28} height={28} color={c.onHero} />
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default memo(PromoCard);

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    // Shadow (never animated) outside; the gradient and the sweep are clipped inside.
    shadow: {
      borderRadius: PROMO_RADIUS,
      shadowColor: colors.spotlight.shadow,
      shadowOpacity: 0.16,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 8 },
      elevation: 4,
    },
    card: {
      flexGrow: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      minHeight: PROMO_MIN_HEIGHT,
      padding: PAD,
      borderRadius: PROMO_RADIUS,
      overflow: 'hidden',
    },
    text: { flex: 1, minWidth: 0 },
    headline: { marginTop: 6 },
    iconWrap: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
    iconCircle: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.spotlight.promoIconCircle },
    ring: { borderWidth: 1.5, borderColor: colors.spotlight.promoRing },
  });
