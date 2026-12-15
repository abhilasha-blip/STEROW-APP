import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import ImageIcon from '@/assets/icons/booking-detail/image.svg';
import PlayIcon from '@/assets/icons/booking-detail/play.svg';
import VideoIcon from '@/assets/icons/booking-detail/video.svg';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { BookingFile, BookingGallery } from '@/types/bookingDetail';
import { formatDuration } from '@/utils/booking/bookingDetailFormat';
import MediaViewer, { type MediaItem } from './MediaViewer';
import { EmptyState, IconTile, serviceIcon } from './parts';

const g = t.gallery;

function Thumb({ file, onOpen }: { file: BookingFile; onOpen: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const video = file.kind === 'video';
  const duration = formatDuration(file.durationSeconds);
  return (
    <Pressable
      testID={`gallery-${file.id}`}
      onPress={onOpen}
      accessibilityRole="imagebutton"
      accessibilityLabel={video ? g.videoA11y(file.caption, duration) : g.photoA11y(file.caption)}
      style={({ pressed }) => [styles.thumb, pressed && styles.pressed]}
    >
      {file.uri && !video ? (
        <Image source={{ uri: file.uri }} resizeMode="cover" style={StyleSheet.absoluteFill} />
      ) : (
        <View style={styles.placeholder}>
          <ImageIcon width={26} height={26} color={colors.bookingDetail.photoIcon} />
        </View>
      )}
      {video && (
        <View testID={`gallery-${file.id}-duration`} style={[styles.overlay, styles.duration]}>
          <PlayIcon width={12} height={12} color={colors.bookingDetail.onPhoto} />
          <AppText variant="spotCount" color="bookingDetail.onPhoto" maxFontSizeMultiplier={1}>
            {duration}
          </AppText>
        </View>
      )}
      <View style={[styles.overlay, styles.badge]}>
        {video ? (
          <VideoIcon width={14} height={14} color={colors.bookingDetail.onPhoto} />
        ) : (
          <ImageIcon width={14} height={14} color={colors.bookingDetail.onPhoto} />
        )}
      </View>
    </Pressable>
  );
}

/**
 * G. Service Gallery (07): "Service Gallery", its subtitle and "5 items"; one card per service item (icon
 * tile, name, one-line description) with its photos / videos three per line (videos: play + duration;
 * every thumbnail an image / video badge). Tap → MediaViewer over every file. Footnote: files stay 7 days.
 */
export default function ServiceGallerySection({ gallery }: { gallery: BookingGallery | null }) {
  const styles = useThemedStyles(makeStyles);
  const [viewing, setViewing] = useState<number | null>(null);
  const files = useMemo(() => gallery?.groups.flatMap(gr => gr.files) ?? [], [gallery]);
  const media = useMemo<MediaItem[]>(
    () => files.map(f => ({ id: f.id, kind: f.kind, uri: f.uri, caption: f.caption, durationSeconds: f.durationSeconds })),
    [files],
  );
  if (!gallery || files.length === 0) {
    return <EmptyState title={g.empty} testID="gallery-empty" />;
  }
  return (
    <View testID="gallery" style={styles.panel}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <AppText variant="cardTitle" color="bookingDetail.title">
            {g.title}
          </AppText>
          <AppText variant="meta" color="bookingDetail.muted">
            {g.subtitle}
          </AppText>
        </View>
        <AppText testID="gallery-count" variant="centreName" color="bookingDetail.accent">
          {g.count(files.length)}
        </AppText>
      </View>
      {gallery.groups
        .filter(gr => gr.files.length > 0)
        .map(gr => (
          <View key={gr.id} testID={`gallery-group-${gr.id}`} style={styles.group}>
            <View style={styles.groupHead}>
              <IconTile icon={serviceIcon(gr.icon)} size={34} iconSize={20} style={styles.round} />
              <View style={styles.flex}>
                <AppText variant="centreName" color="bookingDetail.title">
                  {gr.serviceName}
                </AppText>
                <AppText variant="meta" color="bookingDetail.muted" numberOfLines={1}>
                  {gr.description}
                </AppText>
              </View>
            </View>
            <View style={styles.thumbs}>
              {gr.files.map(f => (
                <Thumb key={f.id} file={f} onOpen={() => setViewing(files.indexOf(f))} />
              ))}
            </View>
          </View>
        ))}
      <AppText testID="gallery-footnote" variant="tiny" color="bookingDetail.muted" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85}>
        <AppText variant="tiny" color="bookingDetail.danger">
          *
        </AppText>
        {g.footnote}
      </AppText>
      <MediaViewer items={media} index={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    panel: { gap: 8 },
    head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    flex: { flex: 1 },
    group: { gap: 8, padding: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.bookingDetail.divider },
    groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    round: { borderRadius: 17 },
    thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    // A fixed height: '%' width + aspectRatio in a wrapping row lays out at zero width on device.
    thumb: { width: '31.5%', height: 76, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.bookingDetail.photo },
    placeholder: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
    pressed: { opacity: 0.8 },
    overlay: { position: 'absolute', bottom: 6, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.sm, backgroundColor: colors.bookingDetail.photoScrim },
    duration: { left: 6, paddingHorizontal: 6, paddingVertical: 2 },
    badge: { right: 6, padding: 4 },
  });
