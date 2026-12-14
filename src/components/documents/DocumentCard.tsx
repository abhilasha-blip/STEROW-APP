import React, { memo, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { SvgProps } from 'react-native-svg';
import CheckCircle from '@/assets/icons/check-circle.svg';
import Close from '@/assets/icons/close.svg';
import CloudUpload from '@/assets/icons/dashboard/cloud-upload.svg';
import DocPdf from '@/assets/icons/dashboard/doc-pdf.svg';
import Info from '@/assets/icons/dashboard/info.svg';
import Leaf from '@/assets/icons/dashboard/leaf.svg';
import RcDocument from '@/assets/icons/dashboard/rc-document.svg';
import ShieldCheck from '@/assets/icons/dashboard/shield-check.svg';
import Tag from '@/assets/icons/dashboard/tag.svg';
import Pencil from '@/assets/icons/pencil.svg';
import AppText from '@/components/AppText';
import type { MyDocument } from '@/api/services/myDocuments.service';
import PhotoSourceSheet, { PICKER_ERROR_MESSAGES } from '@/components/PhotoSourceSheet';
import type { DocumentKey } from '@/constants/onboarding';
import { strings } from '@/constants/strings';
import {
  documentStatus,
  isDocumentLocked,
  type DocumentEntry,
  type DocumentFieldValues,
} from '@/screens/onboarding/schemas/documents.schema';
import { autofillSheetProps, useDocumentAutofill } from '@/hooks/useDocumentAutofill';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { autofillValuesFromFields, fieldsFromAutofillValues } from '@/utils/documentAutofill';
import { getDocumentStatus } from '@/utils/documentStatus';
import { isPdf, validateUpload } from '@/utils/uploadFile';
import AutofillReviewSheet from './AutofillReviewSheet';
import DocumentDetailsSheet from './DocumentDetailsSheet';
import DocumentInfoSheet from './DocumentInfoSheet';
import { SavedDocumentDetails } from './SavedDocumentCard';
import StatusPill from './StatusPill';

const d = strings.onboarding.documents;
const u = strings.onboarding.upload;

export const DOCUMENT_ICONS: Record<DocumentKey, React.FC<SvgProps>> = {
  rc: RcDocument,
  insurance: ShieldCheck,
  pollution: Leaf,
  fastag: Tag,
};

export type DocumentCardProps = {
  documentKey: DocumentKey;
  entry: DocumentEntry;
  onChange: (entry: DocumentEntry) => void;
  /** Prefills the RC registration number. */
  vehicleNumber?: string;
  /** "Add Manually" / "Edit details" opens this instead of the details sheet (3/3 RC → Your Vehicle details). */
  onManual?: () => void;
  /**
   * The document already saved for this vehicle (newest row, from the API). Until it expires the card is
   * read-only (details, status, View); Pollution stays uploadable and only shows its status.
   */
  saved?: MyDocument;
  /** The uploaded file is being read (OCR): the screen disables Save meanwhile. */
  onReadingChange?: (reading: boolean) => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

const UPLOAD_ERRORS = { unsupported_type: u.unsupportedType, too_large: u.tooLarge } as const;

/**
 * One document on 3/3 (design/dashboard/vehicle-documents-step.jpeg): icon tile, title, (i); then
 * "Upload File" and "Add Manually" side by side. An uploaded file replaces the upload tile with its
 * preview (+ remove: a local file, not saved yet); saved details turn "Add Manually" into "Edit details".
 * "✓ Added" once it can be saved. A document saved earlier shows its status; until it expires the tiles
 * are replaced by its read-only details.
 */
function DocumentCard({
  documentKey,
  entry,
  onChange,
  vehicleNumber,
  onManual,
  saved,
  onReadingChange,
  testID = `document-${documentKey}`,
  style,
}: DocumentCardProps) {
  const { colors, sizes } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const card = d.cards[documentKey];
  const Icon = DOCUMENT_ICONS[documentKey];
  const status = documentStatus(documentKey, entry);
  const savedStatus = saved ? getDocumentStatus(saved.expiry) : null;
  const locked = isDocumentLocked(documentKey, saved);
  const [infoOpen, setInfoOpen] = useState(false);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const autofill = useDocumentAutofill(documentKey);
  const reading = autofill.reading;
  useEffect(() => {
    if (reading) {
      onReadingChange?.(true);
      return () => onReadingChange?.(false);
    }
  }, [reading, onReadingChange]);
  // The latest entry for the review sheet's Confirm (the file was attached after the read started).
  const latest = useRef(entry);
  latest.current = entry;

  const prefill: DocumentFieldValues =
    entry.fields ?? (documentKey === 'rc' && vehicleNumber ? { registrationNumber: vehicleNumber } : {});

  return (
    <View testID={testID} style={[styles.card, style]}>
      <View style={styles.header}>
        <View style={styles.iconTile}>
          <Icon width={24} height={24} color={colors.documents.icon} />
        </View>
        <View style={styles.titleBlock}>
          <AppText variant="documentTitle" color="documents.tileTitle" numberOfLines={2}>
            {card.title}
          </AppText>
          {savedStatus && !(status === 'added' && !locked) && (
            <StatusPill testID={`${testID}-status`} status={savedStatus} style={styles.statusPill} />
          )}
          {status === 'added' && !locked && (
            <View testID={`${testID}-added`} style={styles.addedBadge}>
              <CheckCircle width={14} height={14} color={colors.documents.added} />
              <AppText variant="tinyStrong" color="documents.added">
                {d.added}
              </AppText>
            </View>
          )}
        </View>
        <Pressable
          testID={`${testID}-info`}
          onPress={() => setInfoOpen(true)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={d.infoA11y(card.title)}
        >
          <Info width={24} height={24} color={colors.documents.tileTitle} />
        </Pressable>
      </View>

      {locked && saved ? (
        <SavedDocumentDetails doc={saved} title={card.title} showStatus={false} testID={`${testID}-saved`} />
      ) : (
        <>
          <View style={styles.tiles}>
            {entry.file ? (
              <View testID={`${testID}-file`} style={[styles.tile, styles.uploadTile, styles.fileTile]}>
                {isPdf(entry.file) ? (
                  <DocPdf width={28} height={28} color={colors.documents.tileIcon} />
                ) : (
                  <Image
                    testID={`${testID}-preview`}
                    source={{ uri: entry.file.uri }}
                    style={styles.preview}
                    resizeMode="cover"
                    accessibilityIgnoresInvertColors
                  />
                )}
                <AppText variant="tiny" color="documents.tileTitle" numberOfLines={1} style={styles.fileName}>
                  {entry.file.name}
                </AppText>
                {autofill.reading && (
                  <View testID={`${testID}-reading`} style={styles.reading} accessibilityLiveRegion="polite">
                    <ActivityIndicator color={colors.input.lightSpinner} />
                    <AppText variant="tiny" color="documents.tileTitle" style={styles.readingLabel}>
                      {strings.autofill.reading}
                    </AppText>
                  </View>
                )}
                <Pressable
                  testID={`${testID}-remove`}
                  disabled={autofill.reading}
                  style={styles.remove}
                  onPress={() => onChange({ ...entry, file: null })}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={d.removeA11y(card.title)}
                >
                  <Close width={sizes.iconSmall - 4} height={sizes.iconSmall - 4} color={colors.input.lightIcon} />
                </Pressable>
              </View>
            ) : (
              <Pressable
                testID={`${testID}-upload`}
                style={({ pressed }) => [styles.tile, styles.uploadTile, pressed && styles.pressed]}
                onPress={() => setSourceOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={d.uploadA11y(card.title)}
                accessibilityHint={d.uploadHint}
              >
                <CloudUpload width={28} height={28} color={colors.documents.tileIcon} />
                <AppText variant="tileAction" color="documents.tileTitle" style={styles.tileLabel}>
                  {d.uploadFile}
                </AppText>
                <AppText variant="tiny" color="text.onLightMuted">
                  {d.uploadHint}
                </AppText>
              </Pressable>
            )}
            <Pressable
              testID={`${testID}-manual`}
              style={({ pressed }) => [styles.tile, styles.manualTile, pressed && styles.pressed]}
              onPress={() => (onManual ? onManual() : setDetailsOpen(true))}
              accessibilityRole="button"
              accessibilityLabel={d.manualA11y(card.title)}
            >
              <Pencil width={24} height={24} color={colors.documents.tileIcon} />
              <AppText variant="tileAction" color="text.link" style={styles.tileLabel}>
                {entry.fields ? d.editDetails : status === 'needsDetails' ? d.addDetails : d.addManually}
              </AppText>
            </Pressable>
          </View>
          {savedStatus === 'expired' && status === 'empty' && (
            <AppText testID={`${testID}-expired-hint`} variant="hint" color="text.onLightMuted" style={styles.hint}>
              {strings.savedDocument.expired}
            </AppText>
          )}
        </>
      )}

      {status === 'needsDetails' && !locked && (
        <AppText testID={`${testID}-needs-details`} variant="error" color="status.errorOnLight" style={styles.hint}>
          {d.needsDetails}
        </AppText>
      )}
      {!!error && (
        <AppText variant="error" color="status.errorOnLight" style={styles.hint}>
          {error}
        </AppText>
      )}

      <DocumentInfoSheet visible={infoOpen} documentKey={documentKey} onClose={() => setInfoOpen(false)} />
      <PhotoSourceSheet
        testID={`${testID}-source`}
        title={u.sheetTitle}
        includeDocument
        visible={sourceOpen}
        onClose={() => setSourceOpen(false)}
        onError={reason => setError(PICKER_ERROR_MESSAGES[reason])}
        onPicked={picked => {
          const result = validateUpload(picked);
          if (result.ok) {
            setError(undefined);
            onChange({ ...entry, file: result.file });
            // OCR on (flag): read the file → the review form; off: nothing more, as before.
            autofill.start(result.file, autofillValuesFromFields(documentKey, entry.fields, vehicleNumber));
          } else {
            setError(UPLOAD_ERRORS[result.error]);
          }
        }}
      />
      <AutofillReviewSheet
        testID={`${testID}-autofill`}
        {...autofillSheetProps(autofill.state)}
        docType={documentKey}
        onClose={autofill.close}
        onConfirm={values => {
          const current = latest.current;
          onChange({ ...current, fields: fieldsFromAutofillValues(documentKey, values, current.fields) });
          autofill.close();
        }}
      />
      <DocumentDetailsSheet
        testID={`${testID}-details`}
        visible={detailsOpen}
        documentKey={documentKey}
        initialValues={prefill}
        onClose={() => setDetailsOpen(false)}
        onSave={fields => {
          onChange({ ...entry, fields });
          setDetailsOpen(false);
        }}
      />
    </View>
  );
}

export default memo(DocumentCard);

/* Measured on vehicle-documents-step.jpeg (772 px wide = 1.92 px/pt). */
const makeStyles = ({ colors, radius, spacing }: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.documents.card,
      borderRadius: radius.sheet,
      padding: spacing.lg,
    },
    header: { flexDirection: 'row', alignItems: 'center' },
    iconTile: {
      width: 40,
      height: 40,
      borderRadius: 10,
      backgroundColor: colors.documents.iconTile,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleBlock: { flex: 1, marginHorizontal: spacing.md },
    statusPill: { marginTop: 4 },
    addedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 4,
      marginTop: 4,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: radius.pill,
      backgroundColor: colors.documents.addedBackground,
    },
    tiles: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
    tile: {
      height: 92,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xs,
    },
    // The design's upload tile is wider than the manual one (187 : 153 pt).
    uploadTile: { flex: 187, backgroundColor: colors.documents.uploadTile },
    manualTile: {
      flex: 153,
      backgroundColor: colors.documents.manualTile,
      borderWidth: 1,
      borderColor: colors.documents.manualTileBorder,
    },
    tileLabel: { marginTop: 6 },
    fileTile: { paddingHorizontal: spacing.sm },
    preview: { width: 64, height: 44, borderRadius: radius.sm },
    fileName: { marginTop: 6, maxWidth: '90%' },
    remove: {
      position: 'absolute',
      top: 6,
      right: 6,
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: colors.surface.iconButtonLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    hint: { marginTop: spacing.sm },
    reading: {
      ...StyleSheet.absoluteFill,
      borderRadius: radius.md,
      backgroundColor: colors.documents.readingOverlay,
      alignItems: 'center',
      justifyContent: 'center',
    },
    readingLabel: { marginTop: 6 },
    pressed: { opacity: 0.85 },
  });
