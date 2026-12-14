import React, { type PropsWithChildren } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated from 'react-native-reanimated';
import { MotionProvider, useEntrance } from '@/screens/dashboard/motion';

/**
 * Motion for the loyalty / dealer screens: the dashboard's MotionProvider (running only while this screen
 * is focused, the app is active and reduce motion is off). Loops and carousels read it, so they pause on
 * blur / background and always start again on return. No entrances: these screens open by tab switch or
 * from the drawer, and the entrance plays only once, on the launch's first dashboard.
 */
export function ScreenMotion({ children }: PropsWithChildren) {
  const focused = useIsFocused();
  return <MotionProvider focused={focused}>{children}</MotionProvider>;
}

/** Fade + rise 14pt on mount after `delay`, only where entrances play (see useEntrance); else in place. */
export function Enter({ delay = 0, style, children, testID }: PropsWithChildren<{ delay?: number; style?: StyleProp<ViewStyle>; testID?: string }>) {
  const anim = useEntrance(delay);
  return (
    <Animated.View testID={testID} style={[style, anim]}>
      {children}
    </Animated.View>
  );
}

/** A list row: staggered entrance on the list's first load only; later rows (load more, refetch) are static. */
export function RowEnter({ animate, index, children }: PropsWithChildren<{ animate: boolean; index: number }>) {
  return animate ? <Enter delay={index * 60}>{children}</Enter> : <>{children}</>;
}
