import React, { memo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTheme } from '@/theme';
import Glow from './Glow';

/** Two soft page glows behind the dashboard content (sky right, lime lower-left); never touchable. */
function PageGlows() {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const size = Math.round(width * 0.9);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Glow
        id="pageGlowSky"
        color={colors.spotlight.glowSky}
        size={size}
        opacity={0.55}
        delay={800}
        style={{ right: -size * 0.45, top: height * 0.32 }}
      />
      <Glow
        id="pageGlowLime"
        color={colors.spotlight.glowLime}
        size={size}
        opacity={0.45}
        delay={3000}
        style={{ left: -size * 0.45, top: height * 0.62 }}
      />
    </View>
  );
}

export default memo(PageGlows);
