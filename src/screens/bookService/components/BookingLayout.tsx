import React, { createContext, useCallback, useContext, useEffect, useRef, type PropsWithChildren, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Settings, StyleSheet, View, type HostInstance } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Close from '@/assets/icons/close.svg';
import LightScreen from '@/components/LightScreen';
import LinkButton from '@/components/LinkButton';
import PrimaryButton from '@/components/PrimaryButton';
import { strings } from '@/constants/strings';
import type { HomeStackParamList } from '@/navigation/types';
import { useTheme } from '@/theme';
import BookingStepper from './BookingStepper';

const t = strings.bookService;

type Props = PropsWithChildren<{
  step: number;
  /** Header back arrow (and Android back): the previous step, or out of the flow from step 1. */
  onBack: () => void;
  primaryLabel?: string;
  onPrimary: () => void;
  primaryDisabled: boolean;
  primaryLoading?: boolean;
  /** The "Back" link under the button (steps 2–4). */
  showBackLink?: boolean;
  /** Pinned above the scrolling content (step 3: the title + search box stay visible with the keyboard). */
  fixedTop?: ReactNode;
  testID: string;
}>;

type Reveal = (node: HostInstance | null) => void;
const RevealContext = createContext<Reveal>(() => undefined);

/**
 * Keyboard-safe inputs: call on focus to scroll the field (textarea, address, phone) into view above the
 * keyboard. LightScreen's KeyboardAvoidingView shrinks the scroll area; this moves the field into it.
 */
export const useRevealOnFocus = () => useContext(RevealContext);

const REVEAL_DELAY_MS = 250;
const REVEAL_TOP_GAP = 24;

/**
 * DEV ONLY: `-qaScroll end` (or a y offset) scrolls the step after launch, so simulator screenshots can
 * show content below the fold (there is no UI automation on the QA machine). Inert in release builds.
 */
function qaScrollTarget(): 'end' | number | null {
  if (!__DEV__ || Platform.OS !== 'ios') {
    return null;
  }
  try {
    const value = Settings.get('qaScroll');
    if (value === 'end') {
      return 'end';
    }
    const y = Number(value);
    return Number.isFinite(y) && y > 0 ? y : null;
  } catch {
    return null;
  }
}

/**
 * One Book a Service step (step1–4.svg): light "Book a Service" header with back arrow and a Close (X)
 * that leaves the flow (through the same "Leave booking?" confirm as Back on step 1), the stepper pinned
 * under it, an optional fixed top (title + search), scrolling content (taps go through with the keyboard
 * up; dragging hides it), then Next / Submit and the violet "Back" link pinned at the bottom, riding above
 * the keyboard (KeyboardAvoidingView, iOS padding). Focused inputs scroll into view (useRevealOnFocus).
 */
export default function BookingLayout({
  step,
  onBack,
  primaryLabel = t.next,
  onPrimary,
  primaryDisabled,
  primaryLoading = false,
  showBackLink = true,
  fixedTop,
  testID,
  children,
}: Props) {
  const { colors } = useTheme();
  const navigation = useNavigation();
  // The flow's route in the Home stack: removing it triggers the leave confirm (BookServiceNavigator).
  const close = useCallback(() => {
    const home = navigation.getParent<NativeStackNavigationProp<HomeStackParamList>>();
    if (home?.canGoBack()) {
      home.goBack();
    } else {
      home?.navigate('Home');
    }
  }, [navigation]);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    const target = qaScrollTarget();
    if (target === null) {
      return;
    }
    const timer = setTimeout(
      () => (target === 'end' ? scrollRef.current?.scrollToEnd({ animated: false }) : scrollRef.current?.scrollTo({ y: target, animated: false })),
      1200,
    );
    return () => clearTimeout(timer);
  }, []);

  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (revealTimer.current) {
      clearTimeout(revealTimer.current);
    }
  }, []);
  const reveal = useCallback<Reveal>(node => {
    if (revealTimer.current) {
      clearTimeout(revealTimer.current);
    }
    // After the keyboard has started to show (the scroll area has shrunk).
    revealTimer.current = setTimeout(() => {
      const scroll = scrollRef.current;
      const inner = scroll?.getInnerViewRef();
      if (!node || !scroll || !inner) {
        return;
      }
      node.measureLayout(inner, (_x, y) => scroll.scrollTo({ y: Math.max(0, y - REVEAL_TOP_GAP), animated: true }));
    }, REVEAL_DELAY_MS);
  }, []);

  return (
    <LightScreen
      testID={testID}
      title={t.title}
      onBack={onBack}
      headerRight={
        <Pressable
          testID="booking-close"
          onPress={close}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t.closeA11y}
          style={styles.close}
        >
          <Close width={24} height={24} color={colors.background.gradientEnd} />
        </Pressable>
      }
      scrollRef={scrollRef}
      subHeader={<BookingStepper current={step} />}
      fixedTop={fixedTop}
      keyboardDismissMode="on-drag"
      footer={
        <View>
          <PrimaryButton
            testID={`${testID}-next`}
            label={primaryLabel}
            labelVariant="buttonStrong"
            onPress={onPrimary}
            disabled={primaryDisabled}
            loading={primaryLoading}
          />
          {showBackLink && (
            <LinkButton testID={`${testID}-back`} label={t.back} onPress={onBack} style={styles.back} />
          )}
        </View>
      }
    >
      <RevealContext.Provider value={reveal}>{children}</RevealContext.Provider>
    </LightScreen>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'center', marginTop: 4 },
  close: { marginLeft: 12 },
});
