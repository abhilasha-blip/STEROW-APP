import React, { useEffect, type PropsWithChildren } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import ChevronRight from '@/assets/icons/dashboard/chevron-right.svg';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useTheme, useThemedStyles, type ColorToken, type Theme } from '@/theme';
import { IconTile, makeDetailCard, type Icon } from './parts';

/** Expand / collapse and chevron timing. */
export const ACCORDION_MS = 200;

/** The header is drawn 40pt tall (the designs' compact rows); 3pt above and below make the touch target 46pt. */
const HEADER_HIT_SLOP = { top: 3, bottom: 3 } as const;

/** The next layout change (open / close) animates over ACCORDION_MS; nothing under Reduce Motion. */
export function animateNextLayout(reduced: boolean) {
  if (!reduced) {
    LayoutAnimation.configureNext({
      duration: ACCORDION_MS,
      create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
      update: { type: LayoutAnimation.Types.easeInEaseOut },
      delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
    });
  }
}

type Props = PropsWithChildren<{
  title: string;
  icon: Icon;
  open: boolean;
  onToggle: () => void;
  /** Reduce Motion: the chevron jumps instead of rotating. */
  reduced: boolean;
  /** One line under the title while collapsed (Booking Overview's slot). */
  summary?: string;
  /** Booking Overview: plain icon (no tile), down chevron; open: brown title, no icon (design 01). */
  variant?: 'default' | 'overview';
  titleColor?: ColorToken;
  onLayout?: (e: LayoutChangeEvent) => void;
  testID?: string;
}>;

/**
 * One rounded accordion card: icon tile, title, chevron (right while closed, or down for the overview;
 * up while open). The whole header is the toggle (min 44pt), announced as expanded / collapsed.
 * The parent keeps one section open at a time.
 */
export default function AccordionSection({ title, icon, open, onToggle, reduced, summary, variant = 'default', titleColor, onLayout, testID, children }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const overview = variant === 'overview';
  const closedDeg = overview ? 90 : 0;
  const rotation = useSharedValue(open ? -90 : closedDeg);
  useEffect(() => {
    const to = open ? -90 : closedDeg;
    rotation.value = reduced ? to : withTiming(to, { duration: ACCORDION_MS });
  }, [open, reduced, closedDeg, rotation]);
  const chevronStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));
  const showIcon = !(overview && open);

  return (
    <View testID={testID} onLayout={onLayout} style={styles.card}>
      <Pressable
        testID={testID ? `${testID}-header` : undefined}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={open ? t.collapseA11y(title) : t.expandA11y(title)}
        accessibilityState={{ expanded: open }}
        hitSlop={HEADER_HIT_SLOP}
        style={({ pressed }) => [styles.header, open && overview && styles.headerOverviewOpen, pressed && styles.pressed]}
      >
        {showIcon &&
          (overview ? (
            <View style={styles.plainIcon}>
              {React.createElement(icon, { width: 24, height: 24, color: colors.bookingDetail.icon })}
            </View>
          ) : (
            <IconTile icon={icon} size={32} iconSize={18} />
          ))}
        <View style={styles.titles}>
          <AppText
            variant={overview && open ? 'sectionTitle' : 'rowTitle'}
            color={titleColor ?? (overview && open ? 'bookingDetail.overviewTitle' : 'bookingDetail.title')}
            accessibilityRole="header"
          >
            {title}
          </AppText>
          {!open && !!summary && (
            <AppText testID={testID ? `${testID}-summary` : undefined} variant="meta" color="bookingDetail.muted" numberOfLines={1}>
              {summary}
            </AppText>
          )}
        </View>
        <View style={[styles.chevron, open && overview && styles.chevronBox]}>
          <Animated.View style={chevronStyle}>
            <ChevronRight width={18} height={18} color={colors.bookingDetail.text} />
          </Animated.View>
        </View>
      </Pressable>
      {open && (
        <View testID={testID ? `${testID}-content` : undefined} style={styles.content}>
          {children}
        </View>
      )}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    card: { ...makeDetailCard(theme), marginBottom: 6 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40, paddingHorizontal: 10, paddingVertical: 4 },
    headerOverviewOpen: { paddingHorizontal: 16, paddingTop: 12 },
    pressed: { opacity: 0.7 },
    plainIcon: { width: 32, alignItems: 'center' },
    titles: { flex: 1, gap: 2 },
    chevron: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
    chevronBox: { width: 36, height: 36, borderRadius: theme.radius.md, backgroundColor: theme.colors.bookingDetail.tableHeader },
    content: { paddingHorizontal: 12, paddingBottom: 12 },
  });
