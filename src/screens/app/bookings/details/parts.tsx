import React, { useCallback } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { SvgProps } from 'react-native-svg';
import AirFilterIcon from '@/assets/icons/booking-detail/air-filter.svg';
import CheckupIcon from '@/assets/icons/booking-detail/clipboard-check-list.svg';
import OilIcon from '@/assets/icons/booking-detail/oil-can.svg';
import PlusIcon from '@/assets/icons/booking-detail/plus.svg';
import AcIcon from '@/assets/icons/book-service/service-ac.svg';
import BrakeIcon from '@/assets/icons/book-service/service-brake-pads.svg';
import TyreIcon from '@/assets/icons/book-service/service-tyre.svg';
import WrenchIcon from '@/assets/icons/dashboard/wrench.svg';
import AppText from '@/components/AppText';
import { useToast } from '@/components/Toast';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { resolveColor, useTheme, useThemedStyles, type ColorToken, type Theme } from '@/theme';
import type { ServiceIconKey } from '@/types/bookingDetail';

export type Icon = React.FC<SvgProps>;

/** Every action is a no-op in the UI phase: it shows the "Coming soon" toast and nothing else. */
export function useComingSoon(): () => void {
  const toast = useToast();
  return useCallback(() => toast.show({ message: t.comingSoon }), [toast]);
}

/** White card, radius 16, hairline border, soft shadow (iOS) / elevation (Android). */
export const makeDetailCard = ({ colors, radius }: Theme): ViewStyle => ({
  backgroundColor: colors.bookingDetail.card,
  borderRadius: radius.lg,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: colors.bookingDetail.cardBorder,
  ...Platform.select<ViewStyle>({
    ios: { shadowColor: colors.bookingDetail.shadow, shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 2 } },
    android: { elevation: 1 },
  }),
});

/** The bordered panel inside an open section (designs 05, 06, 08, 11, 12): hairline border, radius 12. */
export const makeInnerCard = ({ colors, radius }: Theme): ViewStyle => ({
  borderRadius: radius.md,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: colors.bookingDetail.cardBorder,
  backgroundColor: colors.bookingDetail.card,
  padding: 10,
});

const SERVICE_ICONS: Record<ServiceIconKey, Icon> = {
  oil: OilIcon,
  airFilter: AirFilterIcon,
  brake: BrakeIcon,
  tyre: TyreIcon,
  checkup: CheckupIcon,
  ac: AcIcon,
  generic: WrenchIcon,
};
export const serviceIcon = (key: ServiceIconKey): Icon => SERVICE_ICONS[key] ?? WrenchIcon;

/** Violet rounded-square tile with an icon (section headers, service rows). */
export function IconTile({ icon: I, size = 36, iconSize = 20, style }: { icon: Icon; size?: number; iconSize?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.tile, { width: size, height: size }, style]}>
      <I width={iconSize} height={iconSize} color={colors.bookingDetail.iconTileIcon} />
    </View>
  );
}

export type ChipVariant = 'success' | 'info' | 'muted' | 'warning' | 'danger';

/** Tint + AA text colour of each chip variant (contrast tested); `border` = an outlined chip. */
export const CHIP_COLORS: Record<ChipVariant, { bg: ColorToken; text: ColorToken; icon: ColorToken; border?: ColorToken }> = {
  success: { bg: 'bookingDetail.successChip', text: 'bookingDetail.successChipText', icon: 'bookingDetail.successIcon' },
  info: { bg: 'bookingDetail.infoChip', text: 'bookingDetail.infoChipText', icon: 'bookingDetail.infoChipText' },
  muted: { bg: 'bookingDetail.mutedChip', text: 'bookingDetail.mutedChipText', icon: 'bookingDetail.mutedChipText' },
  warning: { bg: 'bookingDetail.warningChip', text: 'bookingDetail.warningChipText', icon: 'bookingDetail.warningChipText' },
  danger: { bg: 'bookingDetail.dangerChip', text: 'bookingDetail.dangerChipText', icon: 'bookingDetail.dangerChipText', border: 'bookingDetail.dangerChipBorder' },
};

/** Pill chip: Completed / Paid (success), In Progress (info), Pending (muted), Revision requested (warning), Unpaid (danger, outlined). */
export function StatusChip({ label, variant, icon: I, testID }: { label: string; variant: ChipVariant; icon?: Icon; testID?: string }) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const c = CHIP_COLORS[variant];
  const pick = (token: ColorToken) => resolveColor(theme.colors, token);
  return (
    <View testID={testID} style={[styles.chip, { backgroundColor: pick(c.bg) }, c.border && [styles.chipOutlined, { borderColor: pick(c.border) }]]}>
      {I && <I width={14} height={14} color={pick(c.icon)} />}
      <AppText variant="tinyStrong" color={c.text} maxFontSizeMultiplier={1.2}>
        {label}
      </AppText>
    </View>
  );
}

/** Full-width dashed "+ Add Service / Item" (or a centred pill with `compact`). A no-op for now. */
export function DashedAddButton({ label, onPress, compact = false, testID }: { label: string; onPress: () => void; compact?: boolean; testID?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.dashed, compact && styles.dashedCompact, pressed && styles.pressed]}
    >
      <PlusIcon width={compact ? 16 : 18} height={compact ? 16 : 18} color={colors.bookingDetail.accent} />
      <AppText variant={compact ? 'spotButton' : 'centreName'} color="bookingDetail.accent">
        {label}
      </AppText>
    </Pressable>
  );
}

/** 44pt action button: filled (primary) or outlined, with a leading icon. */
export function DetailButton({
  label,
  icon: I,
  onPress,
  filled = false,
  lines = 1,
  shrink = false,
  testID,
  style,
}: {
  label: string;
  icon?: Icon;
  onPress: () => void;
  filled?: boolean;
  /** Label lines before it truncates (2 for narrow buttons, so the label wraps instead). */
  lines?: number;
  /** One line that shrinks (down to 80%) rather than wrapping (Download Invoice, design 08). */
  shrink?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const fg = filled ? colors.bookingDetail.onPrimary : colors.bookingDetail.accent;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.button, filled ? styles.buttonFilled : styles.buttonOutline, pressed && styles.pressed, style]}
    >
      {I && <I width={16} height={16} color={fg} />}
      <AppText variant="spotButton" color={filled ? 'bookingDetail.onPrimary' : 'bookingDetail.accent'} numberOfLines={shrink ? 1 : lines} adjustsFontSizeToFit={shrink} minimumFontScale={0.8} maxFontSizeMultiplier={1.2} style={styles.buttonLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Icon-only 44pt button (trash, call, refresh): `accessibilityLabel` is required. `compact`: drawn 28 × 32
 * with an 18pt icon (estimate rows, design 10); hitSlop keeps the touch target at 44pt. */
export function IconButton({
  icon: I,
  color,
  onPress,
  accessibilityLabel,
  bordered = false,
  compact = false,
  testID,
}: {
  icon: Icon;
  color: string;
  onPress: () => void;
  accessibilityLabel: string;
  bordered?: boolean;
  compact?: boolean;
  testID?: string;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={compact ? { top: 6, bottom: 6, left: 8, right: 8 } : undefined}
      style={({ pressed }) => [styles.iconButton, compact && styles.iconButtonCompact, bordered && styles.iconButtonBordered, pressed && styles.pressed]}
    >
      <I width={compact ? 18 : 22} height={compact ? 18 : 22} color={color} />
    </Pressable>
  );
}

/** Centred empty-state text (+ optional helper) inside an open section. */
export function EmptyState({ title, help, testID }: { title: string; help?: string; testID?: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID={testID} style={styles.empty}>
      <AppText variant="cardSubtitle" color="bookingDetail.text" style={styles.center}>
        {title}
      </AppText>
      {!!help && (
        <AppText variant="meta" color="bookingDetail.muted" style={styles.center}>
          {help}
        </AppText>
      )}
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    tile: { borderRadius: radius.md, backgroundColor: colors.bookingDetail.iconTile, alignItems: 'center', justifyContent: 'center' },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 26, paddingHorizontal: 8, borderRadius: radius.pill },
    chipOutlined: { borderWidth: 1 },
    dashed: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: 44,
      borderRadius: radius.md,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.bookingDetail.dashed,
    },
    dashedCompact: { alignSelf: 'center', minHeight: 44, paddingHorizontal: 20, borderRadius: radius.pill },
    pressed: { opacity: 0.7 },
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      minHeight: 44,
      paddingHorizontal: 8,
      borderRadius: radius.md,
    },
    buttonFilled: { backgroundColor: colors.bookingDetail.primary },
    buttonOutline: { borderWidth: 1, borderColor: colors.bookingDetail.outline, backgroundColor: colors.bookingDetail.card },
    buttonLabel: { flexShrink: 1, textAlign: 'center' },
    iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
    iconButtonCompact: { width: 28, height: 32 },
    iconButtonBordered: { borderWidth: 1, borderColor: colors.bookingDetail.outline, backgroundColor: colors.bookingDetail.card },
    empty: { paddingVertical: 20, alignItems: 'center', gap: 4 },
    center: { textAlign: 'center' },
  });
