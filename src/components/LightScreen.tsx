import React, { useCallback, useEffect, useState, type PropsWithChildren, type ReactNode, type Ref } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
  type ScrollViewProps,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ArrowLeft from '@/assets/icons/arrow-left.svg';
import { strings } from '@/constants/strings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import AppText from './AppText';

export type LightScreenProps = PropsWithChildren<{
  title: string;
  onBack?: () => void;
  /** Pinned under the scrolling content (e.g. "Upload documents", "Share Access"). */
  footer?: ReactNode;
  /** Right side of the header row. */
  headerRight?: ReactNode;
  /** Pinned under the header, above the scrolling content (e.g. the Book a Service stepper). */
  subHeader?: ReactNode;
  /**
   * Pinned above the scrolling content, under `subHeader`, with the content's side padding (e.g. a step
   * title + search box): stays on screen while the list scrolls and the keyboard is open.
   */
  fixedTop?: ReactNode;
  /** The scroll area's keyboard dismissal (e.g. 'on-drag': scrolling the list hides the keyboard). */
  keyboardDismissMode?: ScrollViewProps['keyboardDismissMode'];
  scrollRef?: Ref<React.ComponentRef<typeof ScrollView>>;
  /** The screen sits above the bottom tabs: no extra bottom safe-area padding. */
  aboveTabs?: boolean;
  scroll?: boolean;
  /** Side padding of the header, content and footer (default 24). */
  paddingH?: number;
  /** Centre the title between the back arrow and an equal spacer (Booking Details). */
  centerTitle?: boolean;
  /** A tighter header: less space above and below the title row (Booking Details). */
  compactHeader?: boolean;
  testID?: string;
}>;

/**
 * Light screens opened from the drawer / dashboard (my-documents.png, share-access.svg, my-profile.png):
 * mist background, back arrow + title (20 SemiBold, indigo), 24pt side margins.
 */
export default function LightScreen({
  title,
  onBack,
  footer,
  headerRight,
  subHeader,
  fixedTop,
  keyboardDismissMode,
  scrollRef,
  aboveTabs = false,
  scroll = true,
  paddingH,
  centerTitle = false,
  compactHeader = false,
  testID,
  children,
}: LightScreenProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  // Dark status bar text on the light background while this screen is focused (tab screens stay mounted).
  useFocusEffect(useCallback(() => StatusBar.setBarStyle('dark-content', true), []));
  const side = paddingH === undefined ? undefined : { paddingHorizontal: paddingH };
  const keyboardOpen = useKeyboardOpen();
  return (
    <View testID={testID} style={[styles.root, { paddingTop: insets.top + (compactHeader ? 4 : 16) }]}>
      <View style={[styles.header, side, compactHeader && styles.headerCompact]}>
        {onBack && (
          <Pressable
            testID="light-screen-back"
            onPress={onBack}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={strings.common.back}
            style={styles.back}
          >
            <ArrowLeft width={24} height={24} color={colors.background.gradientEnd} />
          </Pressable>
        )}
        <AppText
          variant="headerTitle"
          color="background.gradientEnd"
          accessibilityRole="header"
          style={[styles.title, centerTitle && styles.titleCentered]}
        >
          {title}
        </AppText>
        {headerRight ?? (centerTitle && onBack ? <View style={styles.backSpacer} /> : null)}
      </View>
      {subHeader}
      {fixedTop && <View style={[styles.fixedTop, side]}>{fixedTop}</View>}
      {/* The footer is pinned at the bottom and rides above the keyboard (iOS: padding). */}
      <KeyboardAvoidingView
        testID={testID ? `${testID}-keyboard-avoiding` : undefined}
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={[styles.content, side]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={keyboardDismissMode}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, styles.content, side]}>{children}</View>
        )}
        {footer && (
          <View
            testID={testID ? `${testID}-footer` : undefined}
            style={[styles.footer, side, !aboveTabs && !keyboardOpen && { paddingBottom: Math.max(insets.bottom, 16) }]}
          >
            {footer}
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

/** Whether the software keyboard is up (the footer drops its home-indicator padding while it is). */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/* my-documents.svg: arrow at x 34.8, title at x 68 (≈ 24 + 24 + 20), header row ≈ 72–84. */
const makeStyles = ({ colors, spacing }: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.dashboard.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.screenPaddingH,
      marginBottom: spacing.xl,
      minHeight: 32,
    },
    back: { marginLeft: 8, marginRight: 20 },
    headerCompact: { marginBottom: spacing.md },
    title: { flex: 1 },
    titleCentered: { textAlign: 'center' },
    /** Same width as the back arrow + its margins, so a centred title sits in the middle of the screen. */
    backSpacer: { width: 52 },
    flex: { flex: 1 },
    content: { paddingHorizontal: spacing.screenPaddingH, paddingBottom: spacing.xl },
    fixedTop: { paddingHorizontal: spacing.screenPaddingH, paddingBottom: spacing.sm },
    footer: { paddingHorizontal: spacing.screenPaddingH, paddingTop: spacing.md, paddingBottom: spacing.lg },
  });
