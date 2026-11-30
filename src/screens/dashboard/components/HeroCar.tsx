import React, { memo, useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  LayoutAnimationConfig,
  interpolate,
  useAnimatedStyle,
  withTiming,
  type EntryExitAnimationFunction,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { MyVehicle } from '@/api/services/vehicle.service';
import { strings } from '@/constants/strings';
import { useTheme } from '@/theme';
import { EASE_IN_OUT, EASE_OUT, useLoop, useMotion } from '../motion';
import { HERO_ROW } from '../layout';
import { vehicleName } from './VehicleCarousel';
import VehiclePill from './VehiclePill';

const t = strings.dashboard;

/** The illustration's own frame (aspect 240:96). The car faces right; wheels at x 60 / 182, y 76, r 18. */
const ART_W = 240;
const ART_H = 96;
const WHEELS = [60, 182] as const;
const WHEEL_Y = 76;
const WHEEL_R = 18;
/** Headlight (where the beam starts). */
const LIGHT = { x: 228, y: 55 };

/** The car takes 82% of the block; the beam uses the rest in front of it. */
const CAR_SHARE = 0.82;
/** Space for the vehicle pill under the road (its hit slop makes the touch target 44). */
const PILL_ZONE = 32;
/** Without a pill (one vehicle) the car still keeps a little air under the road. */
const NO_PILL_ZONE = 8;
const ROAD_H = 2;
const DASH = 10;
const DASH_GAP = 8;
const DASH_PERIOD = DASH + DASH_GAP;
const FLOAT = 5;
const SWAP_MS = 600;
const SWAP_SHIFT = 24;

/** Vehicle change: the new car slides in from +24 and fades in… */
const carIn: EntryExitAnimationFunction = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateX: SWAP_SHIFT }] },
    animations: {
      opacity: withTiming(1, { duration: SWAP_MS, easing: EASE_OUT }),
      transform: [{ translateX: withTiming(0, { duration: SWAP_MS, easing: EASE_OUT }) }],
    },
  };
};
/** …while the old one slides out 24 to the left and fades. */
const carOut: EntryExitAnimationFunction = () => {
  'worklet';
  return {
    initialValues: { opacity: 1, transform: [{ translateX: 0 }] },
    animations: {
      opacity: withTiming(0, { duration: SWAP_MS, easing: EASE_OUT }),
      transform: [{ translateX: withTiming(-SWAP_SHIFT, { duration: SWAP_MS, easing: EASE_OUT }) }],
    },
  };
};

/** One wheel: its own small static SVG, spun by the Animated.View around it (transform only). */
const Wheel = memo(function WheelImpl({ size, left, top }: { size: number; left: number; top: number }) {
  const { colors } = useTheme();
  const spin = useLoop(2200);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const c = colors.spotlight;
  return (
    <Animated.View style={[styles.abs, { left, top, width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 36 36">
        <Circle cx={18} cy={18} r={18} fill={c.carTyre} />
        <Circle cx={18} cy={18} r={10.5} fill={c.carRim} />
        {/* Spokes so the rotation reads. */}
        <Rect x={16.6} y={8} width={2.8} height={20} rx={1.4} fill={c.carTyre} />
        <Rect x={8} y={16.6} width={20} height={2.8} rx={1.4} fill={c.carTyre} />
        <Circle cx={18} cy={18} r={3} fill={c.carRim} />
      </Svg>
    </Animated.View>
  );
});

/** The static car body (one SVG layer) plus the two spinning wheels. */
const CarArt = memo(function CarArtImpl({ width }: { width: number }) {
  const { colors } = useTheme();
  const c = colors.spotlight;
  const s = width / ART_W;
  const height = ART_H * s;
  const wheel = WHEEL_R * 2 * s;
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${ART_W} ${ART_H}`}>
        <Path
          d="M14 70 L14 58 Q14 50 24 48 L70 42 L98 22 Q104 17 115 17 L160 17 Q173 17 181 26 L198 42 L222 47 Q233 50 233 60 L233 70 Q233 76 227 76 L206 76 A24 24 0 0 0 158 76 L84 76 A24 24 0 0 0 36 76 L20 76 Q14 76 14 70 Z"
          fill={c.carBody}
        />
        <Path d="M108 24 Q103 24 100 28 L91 40 L136 40 L136 24 Z" fill={c.carWindow} />
        <Path d="M142 24 L142 40 L189 40 L176 27 Q172 24 166 24 Z" fill={c.carWindow} />
        <Path d="M20 62 L226 62" stroke={c.carBodyShade} strokeWidth={2} />
        <Path d="M139 44 L139 70" stroke={c.carBodyShade} strokeWidth={1.5} />
        <Ellipse cx={LIGHT.x - 3} cy={LIGHT.y} rx={5} ry={3} fill={c.carLight} />
        <Rect x={14} y={52} width={5} height={6} rx={2} fill={c.dangerDot} />
      </Svg>
      {WHEELS.map(x => (
        <Wheel key={x} size={wheel} left={(x - WHEEL_R) * s} top={(WHEEL_Y - WHEEL_R) * s} />
      ))}
    </View>
  );
});

/** One road dash: moves with the shared offset and fades near the block's edges. */
const Dash = memo(function DashImpl({ i, p, width, color }: { i: number; p: SharedValue<number>; width: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const x = i * DASH_PERIOD - p.value * DASH_PERIOD;
    const edge = Math.min(x, width - x - DASH);
    return { opacity: interpolate(edge, [-DASH, 18], [0, 1], 'clamp'), transform: [{ translateX: x }] };
  });
  return <Animated.View style={[styles.dash, { backgroundColor: color }, style]} />;
});

/** Scrolling road dashes (1.2s linear loop, edges faded). */
const Road = memo(function RoadImpl({ width, top }: { width: number; top: number }) {
  const { colors } = useTheme();
  const p = useLoop(1200, { delay: 150 });
  const count = Math.ceil(width / DASH_PERIOD) + 1;
  return (
    <View style={[styles.road, { width, top }]} pointerEvents="none">
      {Array.from({ length: count }, (_, i) => (
        <Dash key={i} i={i} p={p} width={width} color={colors.spotlight.road} />
      ))}
    </View>
  );
});

/**
 * dashboard "P" hero car block: the car floats (5s), wheels spin (2.2s), a ground glow pulses (3s),
 * the road scrolls (1.2s), the headlight beam pulses (2.4s); the vehicle pill sits under the road.
 * The selected vehicle is this block's own state (like the old carousel's page index), so a change
 * re-renders only the car block and the pill. Tapping the car opens My Vehicles (as the vehicle card did).
 */
function HeroCar({
  width,
  vehicles,
  onOpen,
}: {
  width: number;
  vehicles: MyVehicle[];
  onOpen: (v: MyVehicle) => void;
}) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const c = colors.spotlight;
  const [index, setIndex] = useState(0);
  const count = vehicles.length;
  const current = count > 0 ? vehicles[Math.min(index, count - 1)] : undefined;
  const next = useCallback(() => setIndex(i => (i + 1) % Math.max(count, 1)), [count]);

  const carW = Math.round(width * CAR_SHARE);
  const s = carW / ART_W;
  const carH = ART_H * s;
  const hasPill = !!current && count > 1;
  const stageH = HERO_ROW - (hasPill ? PILL_ZONE : NO_PILL_ZONE);
  const roadTop = stageH - ROAD_H - 2;
  const carTop = roadTop - carH + 1;
  const beamW = width - LIGHT.x * s;
  const beamH = 22;

  const float = useLoop(2500, { reverse: true, easing: EASE_IN_OUT, rest: 0.5 });
  const glow = useLoop(1500, { reverse: true, easing: EASE_IN_OUT, delay: 300, rest: 1 });
  const beam = useLoop(1200, { reverse: true, easing: EASE_IN_OUT, delay: 600, rest: 1 });
  const floatStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -float.value * FLOAT }] }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.55 + glow.value * 0.45,
    transform: [{ scaleX: 0.9 + glow.value * 0.12 }],
  }));
  const beamStyle = useAnimatedStyle(() => ({ opacity: 0.35 + beam.value * 0.65 }));

  const stage = (
    <View style={{ width, height: stageH }}>
      {/* Ground glow under the car. */}
      <Animated.View style={[styles.ground, { top: roadTop - 10, width: carW }, glowStyle]}>
        <Svg width={carW} height={16}>
          <Defs>
            <RadialGradient id="carGround" cx={carW / 2} cy={8} rx={carW / 2} ry={8} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={c.heroGlowViolet} stopOpacity={0.9} />
              <Stop offset="1" stopColor={c.heroGlowViolet} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={carW / 2} cy={8} rx={carW / 2} ry={8} fill="url(#carGround)" />
        </Svg>
      </Animated.View>
      <Road width={width} top={roadTop} />
      <Animated.View style={[styles.absLeft, { top: carTop, width, height: carH }, floatStyle]}>
        {beamW > 4 && (
          <Animated.View
            style={[styles.abs, { left: LIGHT.x * s, top: LIGHT.y * s - beamH / 2, width: beamW, height: beamH }, beamStyle]}
          >
            <Svg width={beamW} height={beamH}>
              <Defs>
                <LinearGradient id="carBeam" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor={c.carLight} stopOpacity={0.55} />
                  <Stop offset="1" stopColor={c.carLight} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Polygon
                points={`0,${beamH / 2 - 2} ${beamW},0 ${beamW},${beamH} 0,${beamH / 2 + 2}`}
                fill="url(#carBeam)"
              />
            </Svg>
          </Animated.View>
        )}
        {/* Keyed per vehicle: a change slides the old car out and the new one in (not on first mount). */}
        <LayoutAnimationConfig skipEntering>
          <Animated.View
            key={current?.id ?? 'none'}
            entering={reduced ? undefined : carIn}
            exiting={reduced ? undefined : carOut}
            style={styles.absTopLeft}
          >
            <CarArt width={carW} />
          </Animated.View>
        </LayoutAnimationConfig>
      </Animated.View>
    </View>
  );

  return (
    <View testID="hero-car" style={{ width, height: HERO_ROW }}>
      {current ? (
        <Pressable
          testID={`vehicle-card-${current.id}`}
          onPress={() => onOpen(current)}
          accessibilityRole="button"
          accessibilityLabel={t.vehicleA11y(vehicleName(current), current.vehicleNumber)}
        >
          {stage}
        </Pressable>
      ) : (
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {stage}
        </View>
      )}
      {current && hasPill && (
        <VehiclePill name={vehicleName(current)} index={Math.min(index, count - 1)} count={count} maxWidth={width} onNext={next} />
      )}
    </View>
  );
}

export default memo(HeroCar);

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  absLeft: { position: 'absolute', left: 0 },
  ground: { position: 'absolute', left: 0, height: 16 },
  absTopLeft: { position: 'absolute', left: 0, top: 0 },
  road: { position: 'absolute', left: 0, height: ROAD_H, overflow: 'hidden' },
  dash: { position: 'absolute', left: 0, top: 0, width: DASH, height: ROAD_H, borderRadius: 1 },
});
