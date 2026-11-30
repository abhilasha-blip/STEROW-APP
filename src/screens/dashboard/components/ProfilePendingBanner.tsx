import React, { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import AlertCircle from '@/assets/icons/dashboard/alert-circle.svg';
import ChevronRight from '@/assets/icons/dashboard/chevron-right.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { MAX_FONT_SCALE, PROFILE_BAR_HEIGHT } from '../layout';
import { STAGGER, useEntrance } from '../motion';
import { Nudge, PulseRing, Shine } from './Effects';

const t = strings.dashboard;
const BUBBLE = 32;
const CTA_H = 32;
/** Roughly the "Complete >" pill's width (the shine's travel). */
const CTA_TRAVEL = 110;

/**
 * Spotlight v2 profile bar: white card overlapping the hero, amber alert bubble with a pulsing ring,
 * "Your profile is pending" + "N% complete", and the accent "Complete >" pill (shine + nudging arrow).
 * The whole bar is the button (≥ 56pt tall) and goes to the first missing onboarding step, as before.
 */
function ProfilePendingBanner({ percent, onPress }: { percent: number; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const enter = useEntrance(STAGGER.profile);
  const c = colors.spotlight;
  return (
    <Animated.View style={[styles.shadow, enter]}>
      <Pressable
        testID="profile-pending"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t.profilePendingA11y(percent)}
        android_ripple={{ color: c.ripple }}
        style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
      >
        <View style={styles.bubbleWrap}>
          <PulseRing size={BUBBLE} duration={1800} delay={200} scaleTo={1.55} opacityFrom={0.6} style={styles.ring} />
          <View style={styles.bubble}>
            <AlertCircle width={18} height={18} color={c.amber} />
          </View>
        </View>
        <View style={styles.text}>
          <AppText variant="spotTitle" color="spotlight.text" numberOfLines={2} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {t.profilePending}
          </AppText>
          <AppText variant="spotCount" color="spotlight.muted" numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {t.profilePercent(percent)}
          </AppText>
        </View>
        <View style={styles.cta}>
          <Shine id="profileShine" travel={CTA_TRAVEL} color={c.shineOnButton} opacity={0.45} duration={2800} delay={900} band={28} />
          <AppText variant="spotButton" color="spotlight.onAccent" maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {t.complete}
          </AppText>
          <Nudge delay={300}>
            <ChevronRight width={16} height={16} color={c.onAccent} />
          </Nudge>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default memo(ProfilePendingBanner);

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    // Shadow on the outer view, clipping (ripple) on the inner one.
    shadow: {
      zIndex: 1,
      borderRadius: 20,
      backgroundColor: colors.spotlight.card,
      shadowColor: colors.spotlight.shadow,
      shadowOpacity: 0.1,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 8 },
      elevation: 4,
    },
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: PROFILE_BAR_HEIGHT,
      paddingVertical: 8,
      paddingLeft: 12,
      paddingRight: 10,
      gap: 10,
      borderRadius: 20,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.spotlight.border,
    },
    bubbleWrap: { width: BUBBLE, height: BUBBLE, alignItems: 'center', justifyContent: 'center' },
    ring: { backgroundColor: colors.spotlight.amberSoft },
    bubble: {
      width: BUBBLE,
      height: BUBBLE,
      borderRadius: BUBBLE / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.spotlight.amberSoft,
    },
    text: { flex: 1, minWidth: 0 },
    cta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      minHeight: CTA_H,
      paddingLeft: 14,
      paddingRight: 8,
      borderRadius: CTA_H / 2,
      overflow: 'hidden',
      backgroundColor: colors.spotlight.accent,
    },
    pressed: { opacity: 0.92 },
  });
