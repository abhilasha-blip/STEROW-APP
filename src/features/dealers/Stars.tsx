import React from 'react';
import { StyleSheet, View } from 'react-native';
import Star from '@/assets/icons/loyalty/star.svg';
import { strings } from '@/constants/strings';
import { formatRating } from '@/features/common/format';
import { useTheme } from '@/theme';

/** Five stars filled to `value` (partial last star). One accessible label. */
export default function Stars({ value, size = 18, testID }: { value: number; size?: number; testID?: string }) {
  const { colors } = useTheme();
  const v = Math.max(0, Math.min(5, value));
  return (
    <View testID={testID} style={styles.row} accessible accessibilityRole="image" accessibilityLabel={strings.dealers.starsA11y(formatRating(v))}>
      {[0, 1, 2, 3, 4].map(i => {
        const fill = Math.max(0, Math.min(1, v - i));
        return (
          <View key={i} style={{ width: size, height: size }}>
            <Star width={size} height={size} color={colors.loyalty.starEmpty} />
            {fill > 0 && (
              <View style={[StyleSheet.absoluteFill, styles.clip, { width: size * fill }]}>
                <Star width={size} height={size} color={colors.loyalty.star} />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 2 }, clip: { overflow: 'hidden' } });
