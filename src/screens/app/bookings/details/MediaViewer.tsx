import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Image, Modal, Pressable, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ImageIcon from '@/assets/icons/booking-detail/image.svg';
import PlayIcon from '@/assets/icons/booking-detail/play.svg';
import CloseIcon from '@/assets/icons/close.svg';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { formatDuration } from '@/utils/booking/bookingDetailFormat';

export type MediaItem = { id: string; kind: 'image' | 'video'; uri: string | null; caption: string; durationSeconds?: number | null };

const v = t.viewer;

/** One page: the photo (contain), or a placeholder; a video shows a placeholder frame with play controls. */
function Page({ item, width }: { item: MediaItem; width: number }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [playing, setPlaying] = useState(false);
  const duration = formatDuration(item.durationSeconds ?? null);
  return (
    <View testID={`media-page-${item.id}`} style={[styles.page, { width }]}>
      {item.kind === 'image' && item.uri ? (
        <Image source={{ uri: item.uri }} resizeMode="contain" style={styles.image} accessible accessibilityLabel={item.caption} />
      ) : (
        <View style={styles.placeholder} accessible accessibilityLabel={`${item.kind === 'video' ? v.videoPlaceholder : v.imagePlaceholder}: ${item.caption}`}>
          <ImageIcon width={56} height={56} color={colors.viewer.muted} />
          <AppText variant="body" color="viewer.muted">
            {item.kind === 'video' ? v.videoPlaceholder : v.imagePlaceholder}
          </AppText>
        </View>
      )}
      {item.kind === 'video' && (
        <View style={styles.controls}>
          <Pressable
            testID={`media-play-${item.id}`}
            onPress={() => setPlaying(p => !p)}
            accessibilityRole="button"
            accessibilityLabel={v.playA11y}
            accessibilityState={{ selected: playing }}
            style={styles.play}
          >
            <PlayIcon width={22} height={22} color={colors.viewer.text} />
          </Pressable>
          <View style={styles.track}>
            <View style={styles.trackFill} />
          </View>
          <AppText variant="meta" color="viewer.text">{`0:00 / ${duration}`}</AppText>
        </View>
      )}
      <AppText variant="body" color="viewer.text" style={styles.caption}>
        {item.caption}
      </AppText>
    </View>
  );
}

/**
 * Full-screen viewer for inspection photos and the service gallery (UI only): swipe between items,
 * "2 / 5", close. Photos without a file yet (fixtures) and videos show placeholders; the video's play
 * control only toggles (no playback yet). No fade under Reduce Motion.
 */
export default function MediaViewer({ items, index, onClose }: { items: MediaItem[]; index: number | null; onClose: () => void }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const [current, setCurrent] = useState(index ?? 0);
  const list = useRef<FlatList<MediaItem>>(null);
  useEffect(() => {
    if (index !== null) {
      setCurrent(index);
    }
  }, [index]);
  const visible = index !== null && items.length > 0;
  return (
    <Modal visible={visible} animationType={reduced ? 'none' : 'fade'} onRequestClose={onClose} supportedOrientations={['portrait']} statusBarTranslucent>
      <StatusBar barStyle="light-content" />
      <View testID="media-viewer" style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.bar}>
          <AppText testID="media-viewer-counter" variant="cardTitle" color="viewer.text">
            {v.counter(current + 1, items.length)}
          </AppText>
          <Pressable testID="media-viewer-close" onPress={onClose} accessibilityRole="button" accessibilityLabel={v.closeA11y} style={styles.close}>
            <CloseIcon width={18} height={18} color={colors.viewer.text} />
          </Pressable>
        </View>
        {visible && (
          <FlatList
            ref={list}
            testID="media-viewer-list"
            data={items}
            keyExtractor={i => i.id}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={Math.min(index ?? 0, items.length - 1)}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            onMomentumScrollEnd={e => setCurrent(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => <Page item={item} width={width} />}
          />
        )}
      </View>
    </Modal>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.viewer.background },
    bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, minHeight: 56 },
    close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.viewer.closeButton },
    page: { flex: 1, justifyContent: 'center', paddingHorizontal: 16, gap: 16 },
    image: { flex: 1 },
    placeholder: {
      aspectRatio: 4 / 3,
      borderRadius: radius.md,
      backgroundColor: colors.viewer.closeButton,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    controls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    play: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.viewer.closeButton },
    track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.viewer.closeButton },
    trackFill: { width: '0%', height: 4 },
    caption: { textAlign: 'center' },
  });
