import React, { useEffect, useRef, useState } from 'react';
import { useAnimatedReaction, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import AppText, { type AppTextProps } from '@/components/AppText';
import { EASE_OUT, useMotion } from '@/screens/dashboard/motion';
import { formatNumber } from './format';

const DURATION = 900;
/** At most this many text updates per count-up (the number steps, it doesn't re-render every frame). */
const STEPS = 40;

/**
 * A number that counts up from 0 once, the first time it is shown with a value (UI-thread timing; the
 * text updates at most STEPS times). Reduce motion, or a later change of value: the final number at once.
 * Screen readers always get the final value.
 */
export default function CountUp({ value, accessibilityLabel, ...text }: { value: number } & Omit<AppTextProps, 'children'>) {
  const { reduced } = useMotion();
  const done = useRef(false);
  const [shown, setShown] = useState(reduced ? value : 0);
  const p = useSharedValue(0);
  const step = Math.max(1, Math.ceil(value / STEPS));

  useAnimatedReaction(
    () => Math.floor(p.value / step) * step,
    (n, prev) => {
      if (n !== prev) {
        scheduleOnRN(setShown, n);
      }
    },
  );

  useEffect(() => {
    if (done.current || reduced || value <= 0) {
      setShown(value);
      done.current = done.current || value > 0;
      return;
    }
    done.current = true;
    p.value = withTiming(value, { duration: DURATION, easing: EASE_OUT }, finished => {
      if (finished) {
        scheduleOnRN(setShown, value);
      }
    });
  }, [value, reduced, p]);

  return (
    <AppText {...text} accessibilityLabel={accessibilityLabel}>
      {formatNumber(shown)}
    </AppText>
  );
}
