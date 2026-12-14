import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import AppText from '@/components/AppText';
import type { BookingListItem } from '@/services/bookingTypes';

type Item = Pick<BookingListItem, 'id' | 'bookingNo' | 'vehicleNumber' | 'vehicleLabel'>;

/** "BK-71390C91 · TS09AB1234": the order ID (booking_no) and the plate. */
export const orderLine = (b: Item) => [b.bookingNo, b.vehicleNumber].filter(Boolean).join(' · ');
/** "Hyundai Verna 1.6 VTVT SX": make, model, variant (booking_labels.vehicle_label). */
export const vehicleLine = (b: Item) => b.vehicleLabel ?? '';

/** The card's two title lines, top to bottom. Swap these to swap them on every card. */
export const CARD_LINES = [orderLine, vehicleLine] as const;

/** My Bookings card: the two title lines (the first one bold). An empty line is left out. */
function BookingCardTitle({ item }: { item: Item }) {
  const [first, second] = CARD_LINES.map(line => line(item));
  return (
    <View style={styles.lines}>
      <AppText testID={`booking-${item.id}-line1`} variant="cardTitle" color="booking.title" numberOfLines={1}>
        {first}
      </AppText>
      {!!second && (
        <AppText testID={`booking-${item.id}-line2`} variant="body" color="booking.text" numberOfLines={1}>
          {second}
        </AppText>
      )}
    </View>
  );
}

export default memo(BookingCardTitle);

const styles = StyleSheet.create({ lines: { flex: 1, minWidth: 0, gap: 2 } });
