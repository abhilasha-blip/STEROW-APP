import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import ChevronDown from '@/assets/icons/chevron-down.svg';
import ChevronRight from '@/assets/icons/dashboard/chevron-right.svg';
import DocImage from '@/assets/icons/dashboard/doc-image.svg';
import DocPdf from '@/assets/icons/dashboard/doc-pdf.svg';
import Upload from '@/assets/icons/dashboard/upload.svg';
import type { MyDocument } from '@/api/services/myDocuments.service';
import AppText from '@/components/AppText';
import { useDocumentViewer } from '@/components/documents/SavedDocumentCard';
import StatusPill, { STATUS_LABEL } from '@/components/documents/StatusPill';
import VehiclePickerSheet from '@/components/documents/VehiclePickerSheet';
import LightScreen from '@/components/LightScreen';
import PrimaryButton from '@/components/PrimaryButton';
import { strings } from '@/constants/strings';
import { useMyVehicles } from '@/hooks/api/useDocumentsStep';
import { savedLicenceDocument, useDrivingLicenceStepData } from '@/hooks/api/useDrivingLicenceStep';
import { useMyDocuments } from '@/hooks/api/useMyDocuments';
import type { HomeStackScreenProps } from '@/navigation/types';
import { isLicenceLocked } from '@/screens/onboarding/DrivingLicenceScreen';
import { useAuthStore } from '@/store/auth.store';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { formatExpiry, getDocumentStatus } from '@/utils/documentStatus';
import VehicleCard from '../../dashboard/components/VehicleCard';
import { vehicleName } from '../../dashboard/components/VehicleCarousel';

const t = strings.myDocuments;

/**
 * My Documents (design/dashboard/my-documents.png): the selected vehicle (Change → vehicle sheet), the
 * user's Driving License (per user: a static card that doesn't change with the vehicle; a new upload only
 * once it has expired), the vehicle's "Document List" (Insurance, Pollution, RC, FASTag) with an Active /
 * Expiring soon / Expired pill from the expiry date, and "Upload documents" → the cards for that vehicle.
 */
export default function MyDocumentsScreen({ navigation, route }: HomeStackScreenProps<'MyDocuments'>) {
  const uid = useAuthStore(s => s.user?.id);
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const vehicles = useMyVehicles(uid);
  const [vehicleId, setVehicleId] = useState<string | null>(route.params?.vehicleId ?? null);
  const [picker, setPicker] = useState(false);
  useEffect(() => {
    if (!vehicleId && vehicles.data?.[0]) {
      setVehicleId(vehicles.data[0].id);
    }
  }, [vehicleId, vehicles.data]);
  const vehicle = vehicles.data?.find(v => v.id === vehicleId);
  const docs = useMyDocuments(uid, vehicleId);
  const licence = useDrivingLicenceStepData(uid);

  // Tapping a document opens it in the app (DocumentViewer), never in the browser.
  const { open, viewer } = useDocumentViewer();

  return (
    <LightScreen
      testID="my-documents"
      title={t.title}
      onBack={() => navigation.goBack()}
      aboveTabs
      footer={
        vehicle && (
          <PrimaryButton
            testID="my-documents-upload"
            label={t.upload}
            labelVariant="buttonStrong"
            showArrow={false}
            icon={<Upload width={20} height={20} color={colors.primary.contrastText} />}
            onPress={() => navigation.navigate('UploadDocuments', { vehicleId: vehicle.id })}
          />
        )
      }
    >
      <View style={styles.sectionRow}>
        <AppText variant="sectionTitleSmall" color="dashboard.sectionTitle" accessibilityRole="header">
          {t.selectVehicle}
        </AppText>
        {(vehicles.data?.length ?? 0) > 1 && (
          <Pressable
            testID="my-documents-change"
            onPress={() => setPicker(true)}
            accessibilityRole="button"
            accessibilityLabel={t.changeA11y}
            style={({ pressed }) => [styles.change, pressed && styles.pressed]}
          >
            <AppText variant="cardTitle" color="dashboard.count">
              {t.change}
            </AppText>
            <ChevronDown testID="my-documents-change-chevron" width={14} height={14} color={colors.dashboard.count} />
          </Pressable>
        )}
      </View>
      {vehicles.isLoading ? (
        <ActivityIndicator style={styles.loading} color={colors.input.lightSpinner} />
      ) : vehicle ? (
        <VehicleCard testID="my-documents-vehicle" title={vehicleName(vehicle)} subtitle={vehicle.vehicleNumber} showChevron={false} />
      ) : (
        <VehicleCard
          testID="my-documents-no-vehicle"
          placeholder
          title={strings.dashboard.noVehicleTitle}
          subtitle={strings.dashboard.noVehicleSubtitle}
          onPress={() => navigation.navigate('AddVehicle')}
        />
      )}

      <LicenceCard
        loading={licence.isLoading}
        doc={savedLicenceDocument(licence.data)}
        onView={open}
        onUpload={() => navigation.navigate('DrivingLicence')}
      />

      <AppText variant="sectionTitleSmall" color="dashboard.sectionTitle" style={styles.listTitle} accessibilityRole="header">
        {t.documentList}
      </AppText>
      {docs.isLoading ? (
        <ActivityIndicator style={styles.loading} color={colors.input.lightSpinner} />
      ) : !vehicle ? (
        <AppText variant="body" color="text.onLightMuted">
          {t.noVehicle}
        </AppText>
      ) : docs.data?.length ? (
        <View style={styles.list}>
          {docs.data.map(doc => (
            <DocumentRow key={`${doc.key}-${doc.id}`} doc={doc} onPress={() => open(doc)} />
          ))}
        </View>
      ) : (
        <AppText testID="my-documents-empty" variant="body" color="text.onLightMuted">
          {t.empty}
        </AppText>
      )}

      <VehiclePickerSheet
        testID="my-documents-picker"
        optionTestIDPrefix="my-documents-picker"
        visible={picker}
        vehicles={(vehicles.data ?? []).map(v => ({ id: v.id, vehicleNumber: v.vehicleNumber, name: vehicleName(v) }))}
        selectedId={vehicleId}
        onSelect={id => {
          setVehicleId(id);
          setPicker(false);
        }}
        onClose={() => setPicker(false)}
      />
      {viewer}
    </LightScreen>
  );
}

/**
 * The user's driving licence, above the vehicle's list: the same row as a document (status pill, tap to
 * view) plus "Upload new licence" only when it is Expired (or none is saved), as on Driving Licence.
 */
function LicenceCard({
  loading,
  doc,
  onView,
  onUpload,
}: {
  loading: boolean;
  doc: MyDocument | null;
  onView: (doc: MyDocument) => void;
  onUpload: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  if (loading) {
    return <ActivityIndicator testID="my-documents-licence-loading" style={styles.licence} color={colors.input.lightSpinner} />;
  }
  const canUpload = !isLicenceLocked(doc);
  return (
    <View testID="my-documents-licence" style={styles.licence}>
      {doc ? (
        <DocumentRow testID="my-documents-licence-row" doc={doc} onPress={() => onView(doc)} />
      ) : (
        <View testID="my-documents-licence-none" style={styles.row}>
          <View style={styles.iconTile}>
            <DocImage width={24} height={24} color={colors.dashboard.muted} />
          </View>
          <View style={styles.rowText}>
            <AppText variant="cardTitle" color="dashboard.sectionTitle">
              {t.names.drivingLicence}
            </AppText>
            <AppText variant="cardSubtitle" color="dashboard.muted" style={styles.subtitle}>
              {strings.savedDocument.notGiven}
            </AppText>
          </View>
        </View>
      )}
      {canUpload && (
        <Pressable
          testID="my-documents-licence-upload"
          onPress={onUpload}
          accessibilityRole="button"
          accessibilityLabel={t.uploadLicence}
          style={({ pressed }) => [styles.licenceUpload, pressed && styles.pressed]}
        >
          <Upload width={18} height={18} color={colors.dashboard.count} />
          <AppText variant="cardTitle" color="dashboard.count">
            {t.uploadLicence}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

function DocumentRow({ doc, onPress, testID = `my-document-${doc.key}` }: { doc: MyDocument; onPress: () => void; testID?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const status = getDocumentStatus(doc.expiry);
  const Icon = doc.documentPath?.toLowerCase().endsWith('.pdf') ? DocPdf : DocImage;
  const name = t.names[doc.key];
  const subtitle = [doc.issuer, doc.expiry ? t.expires(formatExpiry(doc.expiry)) : null].filter(Boolean).join(' • ');
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={!doc.documentPath}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${STATUS_LABEL[status]}${subtitle ? `, ${subtitle}` : ''}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.iconTile}>
        <Icon width={24} height={24} color={colors.dashboard.muted} />
      </View>
      <View style={styles.rowText}>
        <View style={styles.nameRow}>
          <AppText variant="cardTitle" color="dashboard.sectionTitle">
            {name}
          </AppText>
          <StatusPill testID={`${testID}-status`} status={status} />
        </View>
        {!!subtitle && (
          <AppText variant="cardSubtitle" color="dashboard.muted" numberOfLines={1} style={styles.subtitle}>
            {subtitle}
          </AppText>
        )}
      </View>
      <ChevronRight width={24} height={24} color={colors.dashboard.muted} />
    </Pressable>
  );
}

/* my-documents.svg: rows 354×80 (r12), 48pt icon tile (r8, mist), pill 64×19 (r9.5, grey border, violet dot). */
const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
    // "Change" + chevron: one 44pt-high tap target (padding widens it; the negative margin keeps the
    // text aligned with the screen edge and the row height unchanged).
    change: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      minHeight: 44,
      minWidth: 44,
      paddingLeft: 12,
      marginVertical: -12,
    },
    listTitle: { marginTop: 32, marginBottom: 16 },
    licence: { marginTop: 24, gap: 8 },
    licenceUpload: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 44 },
    loading: { marginVertical: 24 },
    list: { gap: 12 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 80,
      paddingLeft: 16,
      paddingRight: 12,
      borderRadius: radius.md,
      backgroundColor: colors.dashboard.card,
    },
    iconTile: {
      width: 48,
      height: 48,
      borderRadius: radius.sm,
      backgroundColor: colors.dashboard.rowIconTile,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowText: { flex: 1, marginLeft: 12 },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
    subtitle: { marginTop: 4 },
    pressed: { opacity: 0.85 },
  });
