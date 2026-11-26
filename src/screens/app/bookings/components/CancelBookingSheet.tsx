import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import AppText from '@/components/AppText';
import BottomSheet from '@/components/BottomSheet';
import OutlineButton from '@/components/OutlineButton';
import PrimaryButton from '@/components/PrimaryButton';
import { strings } from '@/constants/strings';
import SelectionIndicator from '@/screens/bookService/components/SelectionIndicator';
import { useTheme, useThemedStyles, type Theme } from '@/theme';

const t = strings.myBookings;

type Props = { visible: boolean; bookingNo: string; onClose: () => void };

/**
 * The web's cancel dialog, UI ONLY: the cancel call is unknown (Backend ask 1), so the confirm button is
 * disabled with "Coming soon" whatever is chosen. Nothing is sent.
 */
export default function CancelBookingSheet({ visible, bookingNo, onClose }: Props) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [reason, setReason] = useState<string | null>(null);
  const [text, setText] = useState('');
  useEffect(() => {
    if (visible) {
      setReason(null);
      setText('');
    }
  }, [visible]);
  return (
    <BottomSheet testID="cancel-sheet" visible={visible} onClose={onClose} title={t.cancelDialogTitle(bookingNo)}>
      <View style={styles.body}>
        <AppText variant="body" color="booking.subtitle">
          {t.cancelDialogBody}
        </AppText>
        {t.cancelReasons.map(r => (
          <Pressable key={r} testID={`cancel-reason-${r}`} onPress={() => setReason(r)} accessibilityRole="radio" accessibilityState={{ checked: reason === r }} style={styles.reason}>
            <SelectionIndicator kind="radio" selected={reason === r} />
            <AppText variant="body" color="booking.text" style={styles.reasonText}>
              {r}
            </AppText>
          </Pressable>
        ))}
        <TextInput
          testID="cancel-reason-text"
          value={text}
          onChangeText={setText}
          multiline
          placeholder={t.cancelReasonPlaceholder}
          placeholderTextColor={colors.booking.muted}
          style={[styles.area, typography.variants.body, { color: colors.booking.text }]}
        />
        <PrimaryButton testID="cancel-confirm" label={t.cancel} labelVariant="buttonStrong" showArrow={false} disabled onPress={() => undefined} />
        <AppText variant="hint" color="booking.subtitle" style={styles.soon}>
          {t.comingSoon}
        </AppText>
        <OutlineButton testID="cancel-keep" label={t.keepBooking} onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    body: { paddingVertical: 8, gap: 8 },
    reason: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
    reasonText: { marginLeft: 12 },
    area: { minHeight: 72, padding: 10, borderRadius: radius.field, borderWidth: 1, borderColor: colors.booking.fieldBorder, textAlignVertical: 'top' },
    soon: { textAlign: 'center' },
  });
