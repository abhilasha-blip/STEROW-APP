import React from 'react';
import { StyleSheet, View } from 'react-native';
import AppText from '@/components/AppText';
import { useThemedStyles, type Theme } from '@/theme';
import { initials } from './format';

/** Lavender circle with the accent initials (decorative: the row's label carries the name). */
export default function InitialAvatar({ name, size = 40, max = 1 }: { name: string; size?: number; max?: number }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <AppText variant="cardTitle" color="loyalty.avatarText" maxFontSizeMultiplier={1}>
        {initials(name, max)}
      </AppText>
    </View>
  );
}

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    circle: { backgroundColor: colors.loyalty.avatar, alignItems: 'center', justifyContent: 'center' },
  });
