import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Modal, Pressable, StatusBar, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Close from '@/assets/icons/close.svg';
import DocPdf from '@/assets/icons/dashboard/doc-pdf.svg';
import { toUserError } from '@/api/errorMessages';
import { createViewUrl } from '@/api/services/storage.service';
import AppText from '@/components/AppText';
import PrimaryButton from '@/components/PrimaryButton';
import { strings } from '@/constants/strings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import ZoomableImage from './ZoomableImage';

const t = strings.documentViewer;

/** What to open: a private storage object and the title shown above it. */
export type ViewableDocument = { bucket: string; path: string; title: string };

export type DocumentKind = 'image' | 'pdf';

/** From the stored path (the upload keeps the extension; only JPEG, PNG and PDF are accepted). */
export const documentKind = (path: string): DocumentKind => (/\.pdf$/i.test(path.split('?')[0]) ? 'pdf' : 'image');

/**
 * TODO(deps): no PDF renderer is installed (no react-native-pdf / react-native-webview), so a PDF shows
 * this notice instead of opening in the browser. Adding one is a drop-in for PdfPage below.
 */
export const PDF_VIEWER_AVAILABLE = false;

type Phase =
  | { kind: 'signing' }
  | { kind: 'loading'; url: string; expiresAt: number }
  | { kind: 'ready'; url: string; expiresAt: number }
  | { kind: 'error'; message: string }
  | { kind: 'pdfUnavailable' };

type Props = {
  /** null: closed. */
  doc: ViewableDocument | null;
  onClose: () => void;
};

/**
 * In-app document viewer (full screen, dark). A signed URL is created right before the file loads, only
 * in memory, never cached or logged, and dropped when the viewer closes. Images: pinch-to-zoom, pan,
 * double tap. Loading spinner, error + "Try again", Close (X) and Android back. Expiry: a load failure
 * re-signs once on its own (the URL may have expired, e.g. after the app sat in the background), a URL
 * past its expiry is replaced before use, and "Try again" always signs a new one.
 */
export default function DocumentViewer({ doc, onClose }: Props) {
  return (
    <Modal visible={!!doc} animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent supportedOrientations={['portrait']}>
      {/* Gestures inside a Modal need their own root view. */}
      <GestureHandlerRootView style={rootStyle.flex}>{doc && <ViewerBody doc={doc} onClose={onClose} />}</GestureHandlerRootView>
    </Modal>
  );
}

const rootStyle = StyleSheet.create({ flex: { flex: 1 } });

function ViewerBody({ doc, onClose }: { doc: ViewableDocument; onClose: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const kind = documentKind(doc.path);
  const [phase, setPhase] = useState<Phase>(() => (kind === 'pdf' && !PDF_VIEWER_AVAILABLE ? { kind: 'pdfUnavailable' } : { kind: 'signing' }));
  /** One silent re-sign per load: an expired / rejected URL gets a fresh one before we show an error. */
  const autoRetried = useRef(false);
  const alive = useRef(true);
  /** Bumped per sign request: a late answer for an older request is ignored. */
  const attempt = useRef(0);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );

  const sign = useCallback(async () => {
    const mine = ++attempt.current;
    setPhase({ kind: 'signing' });
    try {
      const { url, expiresAt } = await createViewUrl(doc.bucket, doc.path);
      if (alive.current && mine === attempt.current) {
        setPhase({ kind: 'loading', url, expiresAt });
      }
    } catch (e) {
      if (alive.current && mine === attempt.current) {
        setPhase({ kind: 'error', message: toUserError(e).userMessage });
      }
    }
  }, [doc.bucket, doc.path]);

  useEffect(() => {
    if (kind === 'image' || PDF_VIEWER_AVAILABLE) {
      sign();
    }
  }, [kind, sign]);

  // Back from the background with the file still loading and the URL expired: sign again.
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      const p = phaseRef.current;
      if (s === 'active' && p.kind === 'loading' && Date.now() >= p.expiresAt) {
        sign();
      }
    });
    return () => sub.remove();
  }, [sign]);

  const retry = useCallback(() => {
    autoRetried.current = false;
    sign();
  }, [sign]);

  const onLoad = useCallback(() => setPhase(p => (p.kind === 'loading' ? { kind: 'ready', url: p.url, expiresAt: p.expiresAt } : p)), []);
  const onError = useCallback(() => {
    // The event can carry the URL: never logged.
    if (!autoRetried.current) {
      autoRetried.current = true;
      sign();
      return;
    }
    setPhase({ kind: 'error', message: t.loadFailed });
  }, [sign]);

  const showImage = phase.kind === 'loading' || phase.kind === 'ready';

  return (
    <View testID="document-viewer" style={styles.root}>
      <StatusBar barStyle="light-content" />
      {showImage && (
        <ZoomableImage
          testID="document-viewer-zoom"
          uri={phase.url}
          onLoad={onLoad}
          onError={onError}
          accessibilityLabel={t.imageA11y(doc.title)}
        />
      )}

      <View style={[styles.header, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <AppText variant="headerTitle" color="viewer.text" numberOfLines={1} accessibilityRole="header" style={styles.title}>
          {doc.title}
        </AppText>
        <Pressable
          testID="document-viewer-close"
          onPress={onClose}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t.close}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}
        >
          <Close width={24} height={24} color={colors.viewer.text} />
        </Pressable>
      </View>

      {(phase.kind === 'signing' || phase.kind === 'loading') && (
        <View style={styles.center} pointerEvents="none">
          <ActivityIndicator testID="document-viewer-loading" size="large" color={colors.viewer.spinner} accessibilityLabel={t.loading} />
          <AppText variant="body" color="viewer.muted" style={styles.note}>
            {t.loading}
          </AppText>
        </View>
      )}

      {phase.kind === 'error' && (
        <View testID="document-viewer-error" style={styles.center}>
          <AppText variant="body" color="viewer.text" style={styles.message} accessibilityLiveRegion="polite">
            {phase.message}
          </AppText>
          <PrimaryButton testID="document-viewer-retry" label={t.retry} onPress={retry} showArrow={false} style={styles.retry} />
        </View>
      )}

      {phase.kind === 'pdfUnavailable' && (
        <View testID="document-viewer-pdf-unavailable" style={styles.center}>
          <DocPdf width={48} height={48} color={colors.viewer.text} />
          <AppText variant="sectionTitleSmall" color="viewer.text" style={styles.note}>
            {t.pdfTitle}
          </AppText>
          <AppText variant="body" color="viewer.muted" style={styles.message}>
            {t.pdfUnavailable}
          </AppText>
        </View>
      )}
    </View>
  );
}

const makeStyles = ({ colors, spacing }: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.viewer.background },
    header: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.screenPaddingH,
      paddingBottom: 8,
    },
    title: { flex: 1, marginRight: 12 },
    close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.viewer.closeButton },
    pressed: { opacity: 0.8 },
    center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.screenPaddingH * 1.5 },
    note: { marginTop: 12, textAlign: 'center' },
    message: { marginTop: 8, textAlign: 'center' },
    retry: { marginTop: 20, alignSelf: 'stretch' },
  });
