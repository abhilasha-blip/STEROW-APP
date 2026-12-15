import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import CameraIcon from '@/assets/icons/booking-detail/camera.svg';
import ImageIcon from '@/assets/icons/booking-detail/image.svg';
import CheckCircleIcon from '@/assets/icons/check-circle.svg';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { BookingInspections, InspectionPhoto } from '@/types/bookingDetail';
import MediaViewer, { type MediaItem } from './MediaViewer';
import { DashedAddButton, EmptyState, makeInnerCard, useComingSoon } from './parts';

const s = t.inspections;

function UploadedTile({ photo, onOpen }: { photo: InspectionPhoto; onOpen: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const label = s.slots[photo.slot];
  return (
    <Pressable
      testID={`inspection-${photo.slot}`}
      onPress={onOpen}
      accessibilityRole="imagebutton"
      accessibilityLabel={s.openA11y(label)}
      style={({ pressed }) => [styles.tile, styles.photo, pressed && styles.pressed]}
    >
      {photo.uri ? (
        <Image source={{ uri: photo.uri }} resizeMode="cover" style={StyleSheet.absoluteFill} />
      ) : (
        <View style={styles.photoPlaceholder}>
          <ImageIcon width={32} height={32} color={colors.bookingDetail.photoIcon} />
        </View>
      )}
      <View style={styles.scrim}>
        <CheckCircleIcon width={16} height={16} color={colors.bookingDetail.successIcon} />
        <AppText variant="tinyStrong" color="bookingDetail.onPhoto" numberOfLines={1} style={styles.flex}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

function EmptyTile({ photo, canCapture, onCapture }: { photo: InspectionPhoto; canCapture: boolean; onCapture: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const label = s.slots[photo.slot];
  return (
    <View testID={`inspection-${photo.slot}`} style={[styles.tile, styles.emptyTile]}>
      <View style={styles.cameraCircle}>
        <CameraIcon width={15} height={15} color={colors.bookingDetail.text} />
      </View>
      <AppText variant="tinyStrong" color="bookingDetail.text" numberOfLines={1}>
        {label}
      </AppText>
      {canCapture ? (
        <Pressable
          testID={`inspection-${photo.slot}-capture`}
          onPress={onCapture}
          accessibilityRole="button"
          accessibilityLabel={`${s.takePhoto}: ${label}`}
          hitSlop={12}
          style={({ pressed }) => [styles.takePhoto, pressed && styles.pressed]}
        >
          <AppText variant="tinyStrong" color="bookingDetail.accent">
            {s.takePhoto}
          </AppText>
        </Pressable>
      ) : (
        <AppText testID={`inspection-${photo.slot}-awaiting`} variant="tiny" color="bookingDetail.subtle">
          {s.awaiting}
        </AppText>
      )}
    </View>
  );
}

/**
 * E. Inspections (05): "Vehicle Inspection" with "3/8 uploaded", a 2-column grid of the eight angles.
 * Uploaded: the photo, a green check and its label (tap → full-screen viewer). Not yet: a dashed tile.
 * Empty slots show Take Photo and the section ends with "+ Add More Photo / Video" (design 05; both
 * "Coming soon" for now). `canCapture={false}` shows "Awaiting photo" instead and hides the add button.
 */
export default function InspectionsSection({ inspections, canCapture = true }: { inspections: BookingInspections | null; canCapture?: boolean }) {
  const styles = useThemedStyles(makeStyles);
  const soon = useComingSoon();
  const [viewing, setViewing] = useState<number | null>(null);
  const uploaded = useMemo(() => inspections?.photos.filter(p => p.uploaded) ?? [], [inspections]);
  const media = useMemo<MediaItem[]>(() => uploaded.map(p => ({ id: p.slot, kind: 'image', uri: p.uri, caption: s.slots[p.slot] })), [uploaded]);
  if (!inspections || inspections.photos.length === 0) {
    return <EmptyState title={s.empty} testID="inspections-empty" />;
  }
  const total = inspections.photos.length;
  const count = s.uploaded(uploaded.length, total);
  return (
    <View testID="inspections" style={styles.panel}>
      <View style={styles.head}>
        <AppText variant="centreName" color="bookingDetail.title">
          {s.title}
        </AppText>
        <AppText testID="inspections-count" variant="meta" color="bookingDetail.muted" accessibilityLabel={s.uploadedA11y(uploaded.length, total)}>
          <AppText variant="spotButton" color="bookingDetail.accent">
            {count.count}
          </AppText>
          {count.rest}
        </AppText>
      </View>
      <View style={styles.grid}>
        {inspections.photos.map(photo =>
          photo.uploaded ? (
            <UploadedTile key={photo.slot} photo={photo} onOpen={() => setViewing(uploaded.indexOf(photo))} />
          ) : (
            <EmptyTile key={photo.slot} photo={photo} canCapture={canCapture} onCapture={soon} />
          ),
        )}
      </View>
      {canCapture && <DashedAddButton testID="inspections-add" label={s.addMore} onPress={soon} compact />}
      <MediaViewer items={media} index={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

const makeStyles = (theme: Theme) => {
  const { colors, radius } = theme;
  return StyleSheet.create({
    panel: { ...makeInnerCard(theme), gap: 10 },
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
    tile: { width: '48.5%', height: 84, borderRadius: radius.sm, overflow: 'hidden' },
    photo: { backgroundColor: colors.bookingDetail.photo, justifyContent: 'flex-end' },
    photoPlaceholder: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 20 },
    scrim: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: colors.bookingDetail.photoScrim },
    flex: { flex: 1 },
    pressed: { opacity: 0.8 },
    emptyTile: {
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.bookingDetail.dashedMuted,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      paddingHorizontal: 6,
      backgroundColor: colors.bookingDetail.background,
    },
    cameraCircle: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bookingDetail.iconTile },
    takePhoto: { paddingHorizontal: 22, paddingVertical: 2, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.bookingDetail.outline, backgroundColor: colors.bookingDetail.card },
  });
};
