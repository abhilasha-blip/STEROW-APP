import React from 'react';
import { StyleSheet, View } from 'react-native';
import TrashIcon from '@/assets/icons/booking-detail/trash.svg';
import AppText from '@/components/AppText';
import { bookingDetailStrings as t } from '@/constants/bookingDetailStrings';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { BookingServices } from '@/types/bookingDetail';
import { DashedAddButton, EmptyState, IconButton, useComingSoon } from './parts';

/**
 * B. Service Details (02): the requested services / packages. Trash icons and "+ Add Service / Item" only
 * while `canEditServices` (assumed: the booking is still Requested). Every action: "Coming soon".
 */
export default function ServiceDetailsSection({ services }: { services: BookingServices | null }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const soon = useComingSoon();
  if (!services || services.items.length === 0) {
    return <EmptyState title={t.services.empty} testID="services-empty" />;
  }
  const edit = services.canEditServices;
  return (
    <View testID="services-list">
      {services.items.map((item, i) => (
        <View key={item.id} testID={`service-${item.id}`} style={[styles.row, i > 0 && styles.divider]}>
          <AppText variant="rowSubtitle" color="bookingDetail.title" style={styles.name}>
            {item.name}
          </AppText>
          {edit && (
            <IconButton
              testID={`service-${item.id}-remove`}
              icon={TrashIcon}
              color={colors.bookingDetail.danger}
              compact
              onPress={soon}
              accessibilityLabel={t.services.removeA11y(item.name)}
            />
          )}
        </View>
      ))}
      {edit && (
        <View style={styles.add}>
          <DashedAddButton testID="services-add" label={t.addServiceItem} onPress={soon} />
        </View>
      )}
    </View>
  );
}

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', minHeight: 38, gap: 8 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.bookingDetail.divider },
    name: { flex: 1, paddingVertical: 8 },
    add: { marginTop: 10 },
  });
