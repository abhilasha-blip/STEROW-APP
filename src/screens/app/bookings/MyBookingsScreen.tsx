import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { CommonActions, useFocusEffect } from '@react-navigation/native';
import AppText from '@/components/AppText';
import LightScreen from '@/components/LightScreen';
import LinkButton from '@/components/LinkButton';
import { BOOKINGS_SEARCH_MAX_PAGES } from '@/constants/bookingEnums';
import { strings } from '@/constants/strings';
import { useMyBookings } from '@/hooks/booking/useBookingData';
import type { BookingsScreenProps } from '@/navigation/types';
import type { BookingListItem } from '@/services/bookingTypes';
import { useTheme, useThemedStyles } from '@/theme';
import { matchesBookingSearch } from '@/utils/booking/search';
import { statusLabel } from '@/utils/booking/status';
import { istDateTime, longDate, to12h } from '@/utils/booking/time';
import { makeBookingsStyles } from './bookingsStyles';
import BookingFilterBar from './components/BookingFilterBar';
import BookingCardTitle, { CARD_LINES } from './components/BookingCardTitle';
import BookingStatusBadge from './components/BookingStatusBadge';
import StatusFilterSheet from './components/StatusFilterSheet';

const t = strings.myBookings;

/** "30 Nov 2026 · 9:30 AM – 10:30 AM". */
export const slotText = (b: Pick<BookingListItem, 'slotDate' | 'slotStart' | 'slotEnd'>) =>
  [b.slotDate ? longDate(b.slotDate) : null, b.slotStart && b.slotEnd ? `${to12h(b.slotStart)} – ${to12h(b.slotEnd)}` : null]
    .filter(Boolean)
    .join(' · ');

function BookingCard({ item, onOpen }: { item: BookingListItem; onOpen: () => void }) {
  const styles = useThemedStyles(makeBookingsStyles);
  const lines = CARD_LINES.map(line => line(item)).filter(Boolean).join(', ');
  const centre = [item.centreName, item.branchName].filter(Boolean).join(' - ');
  const booked = istDateTime(item.createdAt);
  return (
    <Pressable
      testID={`booking-${item.id}`}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${lines}, ${statusLabel(item.status)}, ${centre}, ${t.date} ${booked}, ${t.slot} ${slotText(item)}`}
      style={styles.card}
    >
      <View style={styles.cardHeader}>
        <BookingCardTitle item={item} />
        <BookingStatusBadge status={item.status} testID={`booking-${item.id}-status`} />
      </View>
      {!!centre && (
        <AppText testID={`booking-${item.id}-centre`} variant="rowSubtitle" color="booking.subtitle">
          {centre}
        </AppText>
      )}
      {!!booked && (
        <AppText testID={`booking-${item.id}-date`} variant="rowSubtitle" color="booking.meta">
          {`${t.date}: ${booked}`}
        </AppText>
      )}
      <AppText testID={`booking-${item.id}-slot`} variant="rowSubtitle" color="booking.meta">
        {`${t.slot}: ${slotText(item) || '—'}`}
      </AppText>
    </Pressable>
  );
}

/**
 * My Bookings (the web's /my-bookings; no Figma yet; styles in bookingsStyles.ts): every booking, newest
 * first, 25 per page, with the web's "Search records…" (on the device, over every page, at most
 * BOOKINGS_SEARCH_MAX_PAGES), its Status filter (on the server) and "N records". Pull to refresh; refetched
 * whenever the screen is focused. Opened by the dashboard's Services tile and the drawer (Home stack; as
 * the web's /service-history links here) and shown by the bottom Services tab (its own stack, same detail).
 */
export default function MyBookingsScreen({ navigation }: BookingsScreenProps<'MyBookings'>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeBookingsStyles);
  const [query, setQuery] = useState('');
  const [statuses, setStatuses] = useState<string[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const q = useMyBookings(statuses);
  const { refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = q;
  const pages = q.data?.pages ?? [];
  const all = pages.flatMap(p => p.items);
  const searching = query.trim().length > 0;
  const items = searching ? all.filter(b => matchesBookingSearch(b, query)) : all;
  const filtered = searching || statuses.length > 0;
  const capped = searching && !!hasNextPage && pages.length >= BOOKINGS_SEARCH_MAX_PAGES;
  const total = pages[0]?.total ?? null;
  const count = searching ? items.length : total ?? all.length;

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  // Searching covers every booking: load the remaining pages (capped, so it can't run forever).
  useEffect(() => {
    if (searching && hasNextPage && !isFetchingNextPage && pages.length < BOOKINGS_SEARCH_MAX_PAGES) {
      fetchNextPage();
    }
  }, [searching, hasNextPage, isFetchingNextPage, pages.length, fetchNextPage]);

  const clear = () => {
    setQuery('');
    setStatuses([]);
  };

  return (
    <LightScreen testID="my-bookings" title={t.title} onBack={() => navigation.goBack()} aboveTabs scroll={false}>
      <AppText testID="my-bookings-subtitle" variant="body" color="booking.subtitle">
        {t.subtitle}
      </AppText>
      <BookingFilterBar query={query} onQuery={setQuery} activeFilters={statuses.length} onFilter={() => setFilterOpen(true)} />
      {q.isLoading ? (
        <ActivityIndicator testID="my-bookings-loading" color={colors.input.lightSpinner} style={styles.state} />
      ) : q.isError && !all.length ? (
        <View testID="my-bookings-error" style={styles.state}>
          <AppText variant="body" color="booking.subtitle">
            {t.loadError}
          </AppText>
          <LinkButton label={t.retry} onPress={() => refetch()} />
        </View>
      ) : (
        <FlatList
          testID="my-bookings-list"
          data={items}
          keyExtractor={b => b.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => <BookingCard item={item} onOpen={() => navigation.dispatch(CommonActions.navigate('BookingDetails', { bookingId: item.id }))} />}
          refreshControl={<RefreshControl refreshing={q.isRefetching && !isFetchingNextPage} onRefresh={() => {
                refetch();
              }} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => !searching && hasNextPage && !isFetchingNextPage && fetchNextPage()}
          ListHeaderComponent={
            <View style={styles.countRow}>
              <AppText testID="my-bookings-count" variant="rowSubtitle" color="booking.subtitle">
                {t.records(count)}
              </AppText>
              {capped && (
                <AppText testID="my-bookings-capped" variant="rowSubtitle" color="booking.subtitle">
                  {t.searchCapped(items.length)}
                </AppText>
              )}
            </View>
          }
          ListEmptyComponent={
            searching && isFetchingNextPage ? undefined : filtered ? (
              <View testID="my-bookings-no-records" style={styles.state}>
                <AppText variant="sectionTitleSmall" color="booking.text">
                  {t.noRecords}
                </AppText>
                <LinkButton testID="my-bookings-clear" label={t.clearFilters} onPress={clear} />
              </View>
            ) : (
              <View testID="my-bookings-empty" style={styles.state}>
                <AppText variant="sectionTitleSmall" color="booking.text">
                  {t.emptyTitle}
                </AppText>
                <AppText variant="body" color="booking.subtitle" style={styles.center}>
                  {t.emptyBody}
                </AppText>
              </View>
            )
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <ActivityIndicator color={colors.input.lightSpinner} style={styles.loadMore} />
            ) : hasNextPage && !searching ? (
              <LinkButton testID="my-bookings-more" label={t.loadMore} onPress={() => fetchNextPage()} style={styles.loadMore} />
            ) : undefined
          }
        />
      )}
      <StatusFilterSheet
        visible={filterOpen}
        value={statuses}
        onApply={s => {
          setStatuses(s);
          setFilterOpen(false);
        }}
        onClose={() => setFilterOpen(false)}
      />
    </LightScreen>
  );
}
