import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type ListRenderItem } from 'react-native';
import Filter from '@/assets/icons/book-service/filter.svg';
import Pin from '@/assets/icons/book-service/pin.svg';
import Navigate from '@/assets/icons/loyalty/navigate.svg';
import AppText from '@/components/AppText';
import LightScreen from '@/components/LightScreen';
import { strings } from '@/constants/strings';
import AutoCarousel from '@/features/common/AutoCarousel';
import CountChip from '@/features/common/CountChip';
import FilterSheet from '@/features/common/FilterSheet';
import HeaderIconButton from '@/features/common/HeaderIconButton';
import { CHIP_FONT_SCALE, MAX_STAGGERED_ROWS, sidePadding } from '@/features/common/layout';
import { Enter, RowEnter, ScreenMotion } from '@/features/common/motion';
import SearchFilterRow from '@/features/common/SearchFilterRow';
import { SkeletonBlock } from '@/features/common/Skeleton';
import { EmptyState, ErrorRetry } from '@/features/common/StateViews';
import { useDeviceLocation } from '@/hooks/booking/useDeviceLocation';
import type { DealersStackScreenProps } from '@/navigation/types';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { LatLng } from '@/utils/booking/haversine';
import DealerBannerCard from './DealerBannerCard';
import DealerCard from './DealerCard';
import type { DealerBanner } from './dealerBanners';
import { applyDealerQuery, availableFilters, availableSorts, type DealerFilter, type DealerSort } from './dealersList';
import { useDealerBanners, useDealers, type DealerView } from './useDealers';

const t = strings.dealers;
/** Rendered in pages (the list is loaded once; infinite scroll only limits what is drawn). */
export const DEALERS_PAGE_SIZE = 20;

type Props = { onBack: () => void; onOpen?: (d: DealerView, from: LatLng | null) => void; onBannerAction?: (b: DealerBanner) => void };

/** Service Dealers (design/new-screens/frames/service-dealers.png). Centres: the existing booking_centers hook. */
export function ServiceDealersView({ onBack, onOpen, onBannerAction }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { width } = useWindowDimensions();
  const side = sidePadding(width);
  const location = useDeviceLocation();
  const dealers = useDealers(location.coords);
  const banners = useDealerBanners();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<DealerSort>('best');
  const [filters, setFilters] = useState<DealerFilter[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [pages, setPages] = useState(1);
  useEffect(() => setPages(1), [query, sort, filters]);

  const firstLoad = useRef(true);
  const animateRows = firstLoad.current;
  useEffect(() => {
    if (!dealers.isLoading && dealers.data.length > 0) {
      firstLoad.current = false;
    }
  }, [dealers.isLoading, dealers.data.length]);

  const sorts = useMemo(() => availableSorts(dealers.data), [dealers.data]);
  const filterOptions = useMemo(() => availableFilters(dealers.data), [dealers.data]);
  const list = useMemo(
    () => applyDealerQuery(dealers.data, { query, sort, filters, location: location.coords }),
    [dealers.data, query, sort, filters, location.coords],
  );
  const visible = useMemo(() => list.slice(0, pages * DEALERS_PAGE_SIZE), [list, pages]);
  const hasMore = list.length > visible.length;

  const locate = useCallback(() => location.locate(), [location]);
  const chooseSort = useCallback(
    (key: DealerSort) => {
      if (key === 'nearest' && !location.coords) {
        location.locate().then(c => c && setSort('nearest'));
        return;
      }
      setSort(key);
    },
    [location],
  );
  const open = useCallback(
    (d: DealerView) => {
      setSelected(d.branchId);
      onOpen?.(d, location.coords);
    },
    [onOpen, location.coords],
  );
  const renderItem = useCallback<ListRenderItem<DealerView>>(
    ({ item, index }) => (
      <RowEnter animate={animateRows && index < MAX_STAGGERED_ROWS} index={index}>
        <DealerCard dealer={item} selected={item.branchId === selected} onPress={open} />
      </RowEnter>
    ),
    [animateRows, selected, open],
  );
  const contentWidth = width - 2 * side;
  const busy = location.status === 'locating';

  const header = (
    <View>
      <Enter>
        <SearchFilterRow testID="dealers-search" value={query} onChangeText={setQuery} placeholder={t.searchPlaceholder} accessibilityLabel={t.searchA11y} onWhite />
      </Enter>
      {banners.data.length > 0 && (
        <Enter delay={60} style={styles.banner}>
          <AutoCarousel
            testID="dealers-banners"
            items={banners.data}
            keyOf={b => b.id}
            width={contentWidth}
            dotLabel={t.bannerA11y}
            renderItem={(b, w) => <DealerBannerCard banner={b} width={w} onAction={bb => onBannerAction?.(bb)} />}
          />
        </Enter>
      )}
      <Enter delay={120} style={styles.foundRow}>
        <View style={styles.found}>
          <AppText variant="sectionTitle" color="loyalty.heading" numberOfLines={1} style={styles.shrink}>
            {t.found}
          </AppText>
          {!dealers.isLoading && <CountChip testID="dealers-found-count" count={list.length} />}
        </View>
        <Pressable
          testID="dealers-change-location"
          onPress={locate}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ busy }}
          hitSlop={6}
          style={({ pressed }) => [styles.changeLocation, pressed && styles.pressed]}
        >
          {busy ? <ActivityIndicator size="small" color={colors.loyalty.accent} /> : <Pin width={18} height={18} color={colors.loyalty.accent} />}
          <AppText variant="linkSmall" color="loyalty.accent" numberOfLines={1} maxFontSizeMultiplier={CHIP_FONT_SCALE} style={styles.shrink}>
            {t.changeLocation}
          </AppText>
        </Pressable>
        {filterOptions.length > 0 && (
          <HeaderIconButton
            testID="dealers-filter"
            icon={Filter}
            onPress={() => setFilterOpen(true)}
            badge={filters.length}
            selected={filters.length > 0}
            accessibilityLabel={strings.loyalty.filterA11y(filters.length)}
          />
        )}
      </Enter>
      {(location.status === 'denied' || location.status === 'unavailable') && (
        <AppText testID="dealers-location-denied" variant="hint" color="loyalty.grey" style={styles.denied}>
          {strings.bookService.centre.locationDenied}
        </AppText>
      )}
      <Enter delay={180}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[styles.sorts, { marginHorizontal: -side }]}
          contentContainerStyle={[styles.sortsContent, { paddingHorizontal: side }]}
          accessibilityRole="radiogroup"
          accessibilityLabel={t.sortA11y}
        >
          {sorts.map(key => {
            const active = key === sort;
            return (
              <Pressable
                key={key}
                testID={`dealers-sort-${key}`}
                onPress={() => chooseSort(key)}
                accessibilityRole="radio"
                accessibilityLabel={t.sort[key]}
                accessibilityState={{ selected: active, checked: active }}
                style={[styles.sortChip, active && styles.sortChipActive]}
              >
                <AppText variant={active ? 'chipSelected' : 'chip'} color={active ? 'loyalty.sortChipActiveText' : 'loyalty.sortChipText'} maxFontSizeMultiplier={CHIP_FONT_SCALE}>
                  {t.sort[key]}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </Enter>
    </View>
  );

  const empty = dealers.isLoading ? (
    <View testID="dealers-loading" style={styles.gap}>
      {[0, 1, 2].map(i => (
        <SkeletonBlock key={i} height={112} radius={16} />
      ))}
    </View>
  ) : dealers.error ? (
    <ErrorRetry testID="dealers-error" onRetry={dealers.refetch} />
  ) : (
    <EmptyState
      testID="dealers-empty"
      title={t.emptyTitle}
      body={query ? t.emptyBody : undefined}
      action={query || filters.length ? { label: strings.loyalty.clearSearch, onPress: () => { setQuery(''); setFilters([]); } } : undefined}
    />
  );

  return (
    <LightScreen
      testID="service-dealers"
      title={t.title}
      onBack={onBack}
      aboveTabs
      scroll={false}
      paddingH={side}
      headerRight={<HeaderIconButton testID="dealers-locate" icon={Navigate} onPress={locate} busy={busy} selected={location.status === 'granted'} accessibilityLabel={t.locateA11y} />}
    >
      <FlatList
        testID="dealers-list"
        data={dealers.isLoading || dealers.error ? [] : visible}
        keyExtractor={d => d.branchId}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListHeaderComponentStyle={styles.header}
        ListEmptyComponent={empty}
        ItemSeparatorComponent={Separator}
        ListFooterComponent={
          hasMore ? (
            <View testID="dealers-loading-more" style={styles.more} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color={colors.loyalty.accent} />
              <AppText variant="body" color="loyalty.muted">
                {t.loadingMore}
              </AppText>
            </View>
          ) : undefined
        }
        onEndReached={() => hasMore && setPages(p => p + 1)}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        style={{ marginHorizontal: -side }}
        contentContainerStyle={[styles.listContent, { paddingHorizontal: side }]}
        initialNumToRender={6}
        windowSize={7}
      />
      <FilterSheet
        testID="dealers-filter-sheet"
        visible={filterOpen}
        title={strings.loyalty.filter}
        multi
        options={filterOptions.map(f => ({ key: f, label: t.filters[f] }))}
        selected={filters}
        onChange={keys => setFilters(keys as DealerFilter[])}
        onClose={() => setFilterOpen(false)}
      />
    </LightScreen>
  );
}

function Separator() {
  return <View style={separator.gap} />;
}
const separator = StyleSheet.create({ gap: { height: 12 } });

/** The Dealers tab's first screen. Back returns to the previous tab. */
export default function ServiceDealersScreen({ navigation }: DealersStackScreenProps<'DealersList'>) {
  return (
    <ScreenMotion>
      <ServiceDealersView
        onBack={() => navigation.goBack()}
        onOpen={(d, from) => navigation.navigate('DealerDetails', { branchId: d.branchId, from })}
        onBannerAction={b => b.action === 'bookService' && navigation.navigate('HomeTab', { screen: 'BookService' })}
      />
    </ScreenMotion>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    header: { marginBottom: 16 },
    banner: { marginTop: 20 },
    foundRow: { flexDirection: 'row', alignItems: 'center', marginTop: 20, gap: 8 },
    found: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
    shrink: { flexShrink: 1 },
    changeLocation: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, flexShrink: 1 },
    pressed: { opacity: 0.7 },
    denied: { marginTop: 4 },
    sorts: { marginTop: 16, flexGrow: 0 },
    sortsContent: { gap: 10 },
    sortChip: {
      minHeight: 44,
      paddingHorizontal: 20,
      justifyContent: 'center',
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.loyalty.sortChipBorder,
      backgroundColor: colors.loyalty.sortChip,
    },
    sortChipActive: { backgroundColor: colors.loyalty.sortChipActive, borderColor: colors.loyalty.sortChipActive },
    listContent: { paddingBottom: 24 },
    gap: { gap: 12 },
    more: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, paddingVertical: 20 },
  });
