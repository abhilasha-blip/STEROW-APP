import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import AppText from '@/components/AppText';
import { initials } from '@/features/common/format';
import { useThemedStyles, type Theme } from '@/theme';
import type { DealerView } from './useDealers';

/** Logo circle; no logo (or it fails to load): the dealer's initials. Decorative (the card names it). */
export default function DealerLogo({ dealer, size = 56 }: { dealer: Pick<DealerView, 'logo' | 'centre'>; size?: number }) {
  const styles = useThemedStyles(makeStyles);
  const [failed, setFailed] = useState(false);
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.circle, round]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {dealer.logo && !failed ? (
        <Image source={dealer.logo} style={round} resizeMode="cover" onError={() => setFailed(true)} />
      ) : (
        <AppText variant="cardTitle" color="loyalty.avatarText" maxFontSizeMultiplier={1}>
          {initials(dealer.centre.vendorName)}
        </AppText>
      )}
    </View>
  );
}

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    circle: {
      backgroundColor: colors.loyalty.avatar,
      borderWidth: 1,
      borderColor: colors.loyalty.cardBorder,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
  });
