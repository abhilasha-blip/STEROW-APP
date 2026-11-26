import React, { useCallback } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AppText from '@/components/AppText';
import LightScreen from '@/components/LightScreen';
import LinkButton from '@/components/LinkButton';
import { strings } from '@/constants/strings';
import { useMyBookings } from '@/hooks/booking/useBookingData';
import type { HomeStackScreenProps } from '@/navigation/types';
import type { BookingListItem } from '@/services/bookingTypes';
import { useTheme, useThemedStyles } from '@/theme';
import { longDate, to12h } from '@/utils/booking/time';
import { makeBookingsStyles } from './bookingsStyles';
import BookingStatusBadge from './components/BookingStatusBadge';

const t = strings.myBookings;

/** "30 Nov 2026 · 9:30 AM – 10:30 AM". */
export const slotText = (b: Pick<BookingListItem, 'slotDate' | 'slotStart' | 'slotEnd'>) =>
  [b.slotDate ? longDate(b.slotDate) : null, b.slotStart && b.slotEnd ? `${to12h(b.slotStart)} – ${to12h(b.slotEnd)}` : null]
    .filter(Boolean)
    .join(' · ');

function BookingCard({ item, onOpen }: { item: BookingListItem; onOpen: () => void }) {
  const styles = useThemedStyles(makeBookingsStyles);
  const vehicle = [item.vehicleNumber, item.vehicleLabel].filter(Boolean).join(' · ');
  const centre = [item.centreName, item.branchName].filter(Boolean).join(' - ');
  return (
    <Pressable
      testID={`booking-${item.id}`}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${item.bookingNo}, ${vehicle}, ${centre}, ${slotText(item)}`}
      style={styles.card}
    >
      <View style={styles.cardHeader}>
        <AppText variant="cardTitle" color="booking.title">
          {item.bookingNo}
        </AppText>
        <BookingStatusBadge status={item.status} testID={`booking-${item.id}-status`} />
      </View>
      {!!vehicle && (
        <AppText variant="body" color="booking.text">
          {vehicle}
        </AppText>
      )}
      {!!centre && (
        <AppText variant="rowSubtitle" color="booking.subtitle">
          {centre}
        </AppText>
      )}
      <AppText variant="rowSubtitle" color="booking.meta">
        {slotText(item)}
      </AppText>
    </Pressable>
  );
}

/**
 * My Bookings (no Figma yet; styles in bookingsStyles.ts): the user's bookings newest first with their
 * labels, 25 per page, pull to refresh, refetched whenever the screen is focused.
 */
export default function MyBookingsScreen({ navigation }: HomeStackScreenProps<'MyBookings'>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeBookingsStyles);
  const q = useMyBookings();
  const items = q.data?.pages.flatMap(p => p.items) ?? [];
  const { refetch } = q;

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  return (
    <LightScreen testID="my-bookings" title={t.title} onBack={() => navigation.goBack()} aboveTabs scroll={false}>
      {q.isLoading ? (
        <ActivityIndicator testID="my-bookings-loading" color={colors.input.lightSpinner} style={styles.state} />
      ) : q.isError && !items.length ? (
        <View testID="my-bookings-error" style={styles.state}>
          <AppText variant="body" color="booking.subtitle">
            {t.loadError}
          </AppText>
          <LinkButton label={t.retry} onPress={() => q.refetch()} />
        </View>
      ) : (
        <FlatList
          testID="my-bookings-list"
          data={items}
          keyExtractor={b => b.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => <BookingCard item={item} onOpen={() => navigation.navigate('BookingDetail', { id: item.id })} />}
          refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => {
                q.refetch();
              }} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
          ListHeaderComponent={
            <AppText variant="body" color="booking.subtitle">
              {t.subtitle}
            </AppText>
          }
          ListEmptyComponent={
            <View testID="my-bookings-empty" style={styles.state}>
              <AppText variant="sectionTitleSmall" color="booking.text">
                {t.emptyTitle}
              </AppText>
              <AppText variant="body" color="booking.subtitle" style={styles.center}>
                {t.emptyBody}
              </AppText>
            </View>
          }
          ListFooterComponent={
            q.isFetchingNextPage ? (
              <ActivityIndicator color={colors.input.lightSpinner} style={styles.loadMore} />
            ) : q.hasNextPage ? (
              <LinkButton testID="my-bookings-more" label={t.loadMore} onPress={() => q.fetchNextPage()} style={styles.loadMore} />
            ) : undefined
          }
        />
      )}
    </LightScreen>
  );
}
