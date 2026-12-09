import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import ArrowRight from '@/assets/icons/arrow-right.svg';
import AppText from '@/components/AppText';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { DealerBanner } from './dealerBanners';

/** Dark banner: photo on the right fading into the card, headline, body, lime link (only with an action). */
export default function DealerBannerCard({ banner, width, onAction }: { banner: DealerBanner; width: number; onAction: (b: DealerBanner) => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID={`banner-${banner.id}`} style={[styles.card, { width }]}>
      {banner.image && <Image source={banner.image} style={styles.photo} resizeMode="cover" importantForAccessibility="no" accessibilityIgnoresInvertColors />}
      <LinearGradient
        colors={[colors.loyalty.banner, colors.loyalty.bannerScrim, colors.loyalty.bannerFade]}
        locations={[0.35, 0.6, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.text}>
        <AppText variant="bannerTitle" color="loyalty.bannerText" numberOfLines={3} maxFontSizeMultiplier={1.2}>
          {banner.headline}
        </AppText>
        <AppText variant="hint" color="loyalty.bannerText" numberOfLines={3} maxFontSizeMultiplier={1.2} style={styles.body}>
          {banner.body}
        </AppText>
        {!!banner.linkLabel && !!banner.action && (
          <Pressable
            testID={`banner-${banner.id}-link`}
            onPress={() => onAction(banner)}
            accessibilityRole="link"
            accessibilityLabel={banner.linkLabel}
            hitSlop={8}
            style={styles.link}
          >
            <AppText variant="cardTitle" color="loyalty.bannerLink" maxFontSizeMultiplier={1.2} numberOfLines={1}>
              {banner.linkLabel}
            </AppText>
            <ArrowRight width={14} height={12} color={colors.loyalty.bannerLink} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    card: { minHeight: 160, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.loyalty.banner, justifyContent: 'center' },
    photo: { position: 'absolute', top: 0, bottom: 0, right: 0, width: '62%' },
    text: { width: '68%', paddingHorizontal: 20, paddingVertical: 18 },
    body: { marginTop: 6 },
    link: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, minHeight: 32, alignSelf: 'flex-start' },
  });
