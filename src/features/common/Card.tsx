import React, { type PropsWithChildren } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useThemedStyles, type Theme } from '@/theme';

/** White card, radius 16, soft shadow (iOS) / elevation (Android). */
export default function Card({ style, children, testID }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; testID?: string }>) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID={testID} style={[styles.card, style]}>
      {children}
    </View>
  );
}

export const makeCardStyle = ({ colors, radius }: Theme): ViewStyle => ({
  backgroundColor: colors.loyalty.card,
  borderRadius: radius.lg,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: colors.loyalty.cardBorder,
  ...Platform.select<ViewStyle>({
    ios: { shadowColor: colors.loyalty.shadow, shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
    android: { elevation: 1 },
  }),
});

const makeStyles = (theme: Theme) => StyleSheet.create({ card: makeCardStyle(theme) });
