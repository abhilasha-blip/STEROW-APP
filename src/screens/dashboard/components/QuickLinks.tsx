import React, { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import type { SvgProps } from 'react-native-svg';
import ArrowRight from '@/assets/icons/arrow-right.svg';
import Bag from '@/assets/icons/dashboard/bag.svg';
import Carpool from '@/assets/icons/dashboard/carpool.svg';
import Driver from '@/assets/icons/dashboard/driver.svg';
import Store from '@/assets/icons/dashboard/store.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { GAP, HEADER_ROW, MAX_FONT_SCALE } from '../layout';
import { STAGGER, useEntrance } from '../motion';
import { Nudge } from './Effects';

const t = strings.dashboard.quickLinks;

export type QuickLinkKey = 'carpool' | 'buySell' | 'accessories' | 'driverCommunity';
const LINKS: { key: QuickLinkKey; icon: React.FC<SvgProps>; disabled?: boolean }[] = [
  // Disabled style in the design (feature not available yet).
  { key: 'carpool', icon: Carpool, disabled: true },
  { key: 'buySell', icon: Store },
  { key: 'accessories', icon: Bag },
  { key: 'driverCommunity', icon: Driver },
];

const CARD_H = 96;
/** The 4th card peeks in this much, so it's clear the row scrolls. */
const PEEK = 28;
/** Three cards always fit on screen (plus the peek): never fixed widths. */
export const cardWidth = (screen: number, side: number) => Math.floor((screen - side - 2 * GAP - PEEK) / 3);

/**
 * Spotlight v2 "Quick Links" (same links and routes as before): a 44pt header row with "View all >" and a
 * horizontal row of cards sized so three fit on screen with the 4th peeking, snapping card by card. Bleeds to the screen edges (`side` = the
 * page's side padding, so the first card lines up with the content).
 */
function QuickLinks({
  side,
  onOpen,
  onViewAll,
}: {
  side: number;
  onOpen: (key: QuickLinkKey) => void;
  onViewAll: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const enter = useEntrance(STAGGER.quickLinks);
  const { width } = useWindowDimensions();
  const cardW = cardWidth(width, side);
  const c = colors.spotlight;
  return (
    <Animated.View style={enter}>
      <View style={styles.header}>
        <AppText variant="spotSection" color="spotlight.text" accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {t.title}
        </AppText>
        <Pressable
          testID="quick-links-all"
          onPress={onViewAll}
          accessibilityRole="button"
          accessibilityLabel={t.viewAll}
          style={styles.viewAll}
        >
          <AppText variant="spotButton" color="dashboard.count" maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {t.viewAll}
          </AppText>
          <Nudge delay={1100}>
            <ArrowRight width={14} height={12} color={c.accent} />
          </Nudge>
        </Pressable>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardW + GAP}
        decelerationRate="fast"
        style={{ marginHorizontal: -side }}
        contentContainerStyle={[styles.row, { paddingHorizontal: side }]}
      >
        {LINKS.map(({ key, icon: Icon, disabled }) => (
          <View key={key} style={[styles.shadow, { width: cardW }]}>
            <Pressable
              testID={`quick-link-${key}`}
              disabled={disabled}
              onPress={() => onOpen(key)}
              accessibilityRole="button"
              accessibilityState={{ disabled: !!disabled }}
              accessibilityLabel={t[key].replace('\n', ' ')}
              android_ripple={{ color: c.ripple }}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <View style={[styles.bubble, disabled && styles.bubbleDisabled]}>
                <Icon width={20} height={20} color={disabled ? c.tileDisabled : c.accent} />
              </View>
              <AppText
                variant="spotLink"
                color={disabled ? 'spotlight.tileDisabled' : 'spotlight.text'}
                numberOfLines={2}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                maxFontSizeMultiplier={MAX_FONT_SCALE}
              >
                {t[key]}
              </AppText>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </Animated.View>
  );
}

export default memo(QuickLinks);

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: HEADER_ROW },
    viewAll: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingLeft: 12 },
    row: { gap: GAP, paddingTop: 4, paddingBottom: 12 },
    shadow: {
      borderRadius: 22,
      backgroundColor: colors.spotlight.card,
      shadowColor: colors.spotlight.shadow,
      shadowOpacity: 0.07,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 2,
    },
    card: {
      minHeight: CARD_H,
      padding: 12,
      justifyContent: 'space-between',
      borderRadius: 22,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.spotlight.border,
    },
    bubble: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.spotlight.accentSoft,
    },
    bubbleDisabled: { opacity: 0.6 },
    pressed: { opacity: 0.9 },
  });
