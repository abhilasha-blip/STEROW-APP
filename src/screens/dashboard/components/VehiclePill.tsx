import React, { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { useThemedStyles, type Theme } from '@/theme';
import { MAX_FONT_SCALE } from '../layout';

const t = strings.dashboard;
/** Visual height; the zone is 32 and the hit slop takes the touch target to 44. */
const PILL_H = 26;
const ZONE = 32;
const SLOP = { top: 6, bottom: 6, left: 4, right: 4 };
const NAME_W = 70;

/** Hero vehicle pill: current vehicle name (ellipsised) + page dots (active one lime and wider). Tap → next. */
function VehiclePill({
  name,
  index,
  count,
  maxWidth,
  onNext,
}: {
  name: string;
  index: number;
  count: number;
  maxWidth: number;
  onNext: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      testID="vehicle-pill"
      onPress={onNext}
      accessibilityRole="button"
      accessibilityLabel={t.vehiclePillA11y(name, index + 1, count)}
      hitSlop={SLOP}
      style={styles.touch}
    >
      <View style={[styles.pill, { maxWidth }]}>
        <AppText
          testID="vehicle-pill-name"
          variant="spotCount"
          color="spotlight.onHero"
          numberOfLines={1}
          ellipsizeMode="tail"
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={styles.name}
        >
          {name}
        </AppText>
        <View style={styles.dots}>
          {Array.from({ length: count }, (_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
      </View>
    </Pressable>
  );
}

export default memo(VehiclePill);

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    touch: { height: ZONE, alignItems: 'center', justifyContent: 'center' },
    pill: {
      height: PILL_H,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 9,
      borderRadius: PILL_H / 2,
      backgroundColor: colors.spotlight.pill,
      borderWidth: 1,
      borderColor: colors.spotlight.pillBorder,
    },
    name: { flexShrink: 1, maxWidth: NAME_W },
    dots: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 0 },
    dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: colors.spotlight.dot },
    dotActive: { width: 12, backgroundColor: colors.spotlight.lime },
  });
