import React, { memo } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedProps } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import ArrowRight from '@/assets/icons/arrow-right.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { MAX_FONT_SCALE, sidePadding } from '../layout';
import { STAGGER, useEntrance, useLoop } from '../motion';
import { Nudge, PulseRing, Shine } from './Effects';

const t = strings.dashboard.health;
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** ECG trace in a 100×40 box. */
const ECG_POINTS: [number, number][] = [
  [0, 22], [20, 22], [26, 15], [32, 22], [40, 22], [46, 4], [53, 37], [59, 22], [68, 22], [74, 16], [80, 22], [100, 22],
];
export const ECG_PATH = ECG_POINTS.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
export const ECG_LENGTH = Math.ceil(
  ECG_POINTS.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - ECG_POINTS[i][0], y - ECG_POINTS[i][1]), 0),
);
const ECG_W = 100;
const ECG_H = 40;
/** The graphic column: up to 112pt, 30% of the card on narrow phones (the text + button keep the rest). */
const GRAPHIC_MAX = 100;
const CTA_H = 40;

/** The line draws in, then out from its start (one dash of the full length sliding by: dash offset only). */
const EcgLine = memo(function EcgLineImpl({ width, color, track }: { width: number; color: string; track: string }) {
  // Rest (reduce motion / not focused): 0.5 = fully drawn.
  const p = useLoop(2200, { delay: 400, rest: 0.5 });
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: ECG_LENGTH * (1 - 2 * p.value) }));
  return (
    <Svg testID="health-ecg" width={width} height={(width * ECG_H) / ECG_W} viewBox={`0 0 ${ECG_W} ${ECG_H}`}>
      <Path d={ECG_PATH} stroke={track} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <AnimatedPath
        d={ECG_PATH}
        stroke={color}
        strokeWidth={2.5}
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray={[ECG_LENGTH, ECG_LENGTH]}
        animatedProps={animatedProps}
      />
    </Svg>
  );
});

/**
 * Spotlight v2 "Check your vehicle health" banner (same text and route as before): navy card (r26, ≥176pt),
 * text + lime "Check Now" (40pt; the whole card is the touch target) on the left; on the right, in its own column, two
 * radar rings and the ECG line. TODO(backend): no health score API yet, so `percent` is null and no score
 * or "Healthy" label is shown (never a made-up score).
 */
function HealthBanner({ percent = null, onPress }: { percent?: number | null; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const enter = useEntrance(STAGGER.banner);
  const { width } = useWindowDimensions();
  const graphic = Math.min(GRAPHIC_MAX, Math.round((width - 2 * sidePadding(width)) * 0.3));
  const radar = Math.round(graphic * 0.78);
  const c = colors.spotlight;
  return (
    <Animated.View style={[styles.shadow, enter]}>
      <Pressable
        testID="health-banner"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={percent === null ? t.a11yNoScore : t.a11y(percent)}
        android_ripple={{ color: c.heroButtonBorder }}
        style={({ pressed }) => [styles.banner, pressed && styles.pressed]}
      >
        <View style={styles.text}>
          <AppText variant="spotBannerTitle" color="spotlight.onHero" maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {t.title}
          </AppText>
          <AppText variant="spotBody" color="spotlight.bannerMuted" style={styles.body} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {t.body}
          </AppText>
          <View style={styles.cta}>
            <Shine id="healthShine" travel={130} color={c.shineOnButton} opacity={0.45} duration={2800} delay={1400} band={30} />
            <AppText variant="spotButton" color="spotlight.onLime" maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.ctaLabel}>
              {t.cta}
            </AppText>
            <Nudge delay={700}>
              <ArrowRight width={14} height={12} color={c.onLime} />
            </Nudge>
          </View>
        </View>
        <View testID="health-graphic" style={[styles.graphic, { width: graphic }]} pointerEvents="none">
          <PulseRing size={radar} duration={2400} scaleTo={1.35} opacityFrom={0.45} style={styles.radar} />
          <PulseRing size={radar} duration={2400} delay={1200} scaleTo={1.35} opacityFrom={0.45} style={styles.radar} />
          <EcgLine width={graphic - 8} color={c.ecg} track={c.ecgTrack} />
          {percent !== null && (
            <View style={styles.score}>
              <AppText variant="spotBannerTitle" color="spotlight.onHero" maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {`${percent}%`}
              </AppText>
              <AppText variant="spotCount" color="spotlight.lime" maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {t.healthy}
              </AppText>
            </View>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default memo(HealthBanner);

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    shadow: {
      borderRadius: 26,
      backgroundColor: colors.spotlight.navy,
      shadowColor: colors.spotlight.shadow,
      shadowOpacity: 0.18,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 10 },
      elevation: 5,
    },
    banner: {
      minHeight: 136,
      borderRadius: 26,
      overflow: 'hidden',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 18,
      paddingVertical: 16,
      backgroundColor: colors.spotlight.navy,
    },
    text: { flex: 1, minWidth: 0 },
    body: { marginTop: 4 },
    cta: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: CTA_H,
      marginTop: 10,
      paddingHorizontal: 18,
      borderRadius: CTA_H / 2,
      overflow: 'hidden',
      backgroundColor: colors.spotlight.lime,
    },
    ctaLabel: { flexShrink: 1 },
    graphic: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
    radar: { borderWidth: 1.5, borderColor: colors.spotlight.radar },
    score: { alignItems: 'center', marginTop: 4 },
    pressed: { opacity: 0.94 },
  });
