import React from 'react';
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import { DrawerActions, useFocusEffect, useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MyVehicle } from '@/api/services/vehicle.service';
import BookService from '@/assets/icons/dashboard/book-service.svg';
import Car from '@/assets/icons/dashboard/car.svg';
import Driver from '@/assets/icons/dashboard/driver.svg';
import File from '@/assets/icons/dashboard/file.svg';
import Folder from '@/assets/icons/dashboard/folder.svg';
import ShareAccess from '@/assets/icons/dashboard/share-access.svg';
import Wrench from '@/assets/icons/dashboard/wrench.svg';
import { strings } from '@/constants/strings';
import { useDashboard } from '@/hooks/api/useDashboard';
import { useBookingAccess } from '@/hooks/booking/useBookingData';
import { useRefetchProfileCompletionOnFocus } from '@/hooks/api/useProfileCompletionRefresh';
import type { HomeStackScreenProps } from '@/navigation/types';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import DashboardHeader from '../dashboard/components/DashboardHeader';
import DashboardTile, { type DashboardTileProps } from '../dashboard/components/DashboardTile';
import HealthBanner from '../dashboard/components/HealthBanner';
import ProfilePendingBanner from '../dashboard/components/ProfilePendingBanner';
import QuickLinks, { type QuickLinkKey } from '../dashboard/components/QuickLinks';
import PromoCarousel from '../dashboard/components/PromoCarousel';
import { DASHBOARD_PROMOS, visiblePromos, type DashboardPromo } from '../dashboard/dashboardPromos';
import TaskRow from '../dashboard/components/TaskRow';
import VehicleCard from '../dashboard/components/VehicleCard';
import PageGlows from '../dashboard/components/PageGlows';
import { GAP, PROFILE_OVERLAP, sidePadding, tileWidth } from '../dashboard/layout';
import { MotionProvider, STAGGER } from '../dashboard/motion';
import { Enter } from '../dashboard/components/Effects';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth.store';

const t = strings.dashboard;

/** TODO(backend): challans have no API yet, so the tile shows 0 (neutral: the red dot only shows above 0). */
const CHALLANS_PENDING: number = 0;

type TileDef = Omit<DashboardTileProps, 'index' | 'width'> & { testID: string };

const fmt = (n: number | null) => (n === null ? t.unknownCount : String(n));

/**
 * User Dashboard (design/dashboard/dashboard.svg, dashboard-incomplete*.svg).
 * - complete: vehicle carousel → tile grid → health banner → Quick Links
 * - incomplete (profile / licence / vehicle missing): lime "Your Profile info pending" banner first; with
 *   no vehicle, the "N/A" card + task list (variant 2) replaces the carousel + grid. (Variant 1, the grid
 *   with 0 counts, is shown for an incomplete profile that has a vehicle.)
 * Counts: vehicles, documents, shares, open bookings ("N Active") and all bookings (Service History,
 * "N Records") are real (0 when empty, "–" when a count can't be read); challans have no API yet and show 0.
 * Service History opens My Bookings (as the web's /service-history links to /my-bookings), so it needs the
 * My Bookings view permission, like the drawer entry.
 */
export default function DashboardScreen({ navigation }: HomeStackScreenProps<'Home'>) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const data = useDashboard();
  const access = useBookingAccess();
  const queryClient = useQueryClient();
  const uid = useAuthStore(s => s.user?.id);
  const [refreshing, setRefreshing] = React.useState(false);
  // Profile completion updates live: back from onboarding / My Documents / My Profile → refetch.
  useRefetchProfileCompletionOnFocus(uid);
  // Light status bar text over the dark header (light screens switch it to dark while focused).
  useFocusEffect(React.useCallback(() => StatusBar.setBarStyle('light-content', true), []));
  const hasVehicle = data.vehicles.length > 0;
  const comingSoon = React.useCallback((title: string) => navigation.navigate('ComingSoon', { title }), [navigation]);
  const showBanner = !data.loading && data.completion.percent < 100;
  const vehicleCount = fmt(data.loading ? null : data.vehicles.length);
  const side = sidePadding(width);

  // Stable handlers so the memoised hero / cards don't re-render with every data change.
  const onMenu = React.useCallback(() => navigation.dispatch(DrawerActions.openDrawer()), [navigation]);
  const onBell = React.useCallback(() => comingSoon(strings.dashboard.notificationsA11y), [comingSoon]);
  const onSos = React.useCallback(() => comingSoon(strings.dashboard.sosA11y), [comingSoon]);
  const onOpenVehicle = React.useCallback((_: MyVehicle) => navigation.navigate('MyVehicles'), [navigation]);
  const nextStep = data.completion.nextStep;
  const nextVehicleId = data.completion.nextVehicleId;
  const onCompleteProfile = React.useCallback(() => {
    if (nextStep === 'Step3Documents' && nextVehicleId) {
      // Every document of this vehicle has expired: 3/3 with it selected, where they can be replaced.
      navigation.navigate('Onboarding', { screen: 'Step3Documents', params: { vehicleId: nextVehicleId } });
    } else if (nextStep) {
      navigation.navigate('Onboarding', { screen: nextStep });
    }
  }, [navigation, nextStep, nextVehicleId]);
  const toVehicles = React.useCallback(() => navigation.navigate('MyVehicles'), [navigation]);
  const toShareAccess = React.useCallback(() => navigation.navigate('ShareAccess'), [navigation]);
  const toBookService = React.useCallback(() => navigation.navigate('BookService'), [navigation]);
  const toServiceHistory = React.useCallback(() => navigation.navigate('MyBookings'), [navigation]);
  const toDocuments = React.useCallback(() => navigation.navigate('MyDocuments'), [navigation]);
  const toChallans = React.useCallback(() => comingSoon(t.tiles.challans), [comingSoon]);
  const tileW = tileWidth(width);
  // Order: Vehicles, Share Access, Book Service (only with booking access, as before), Service History,
  // My Documents, Challans. Counts are the real ones ("–" when unknown).
  const bookTile: TileDef = {
    testID: 'tile-book-service',
    icon: BookService,
    tint: 'book',
    title: t.tiles.bookService,
    count: t.active(fmt(data.counts.bookings)),
    onPress: toBookService,
  };
  const historyTile: TileDef = {
    testID: 'tile-service-history',
    icon: Wrench,
    tint: 'history',
    title: t.tiles.serviceHistory,
    count: t.records(fmt(data.counts.allBookings)),
    onPress: toServiceHistory,
  };
  const tiles: TileDef[] = [
    {
      testID: 'tile-vehicles',
      icon: Car,
      tint: 'vehicles',
      title: t.tiles.vehicles,
      count: t.available(vehicleCount),
      onPress: toVehicles,
    },
    {
      testID: 'tile-share-access',
      icon: ShareAccess,
      tint: 'share',
      title: t.tiles.shareAccess,
      count: t.available(fmt(data.counts.shares)),
      onPress: toShareAccess,
    },
    ...(access.canBook ? [bookTile] : []),
    ...(access.canViewBookings ? [historyTile] : []),
    {
      testID: 'tile-documents',
      icon: Folder,
      tint: 'docs',
      title: t.tiles.documents,
      count: t.available(fmt(data.counts.documents)),
      onPress: toDocuments,
    },
    {
      testID: 'tile-challans',
      icon: File,
      tint: 'challans',
      title: t.tiles.challans,
      count: t.pending(String(CHALLANS_PENDING)),
      alert: CHALLANS_PENDING > 0,
      onPress: toChallans,
    },
  ];
  const onHealth = React.useCallback(() => comingSoon(t.health.title.replace('\n', ' ')), [comingSoon]);
  const onQuickLink = React.useCallback(
    (key: QuickLinkKey) => comingSoon(t.quickLinks[key].replace('\n', ' ')),
    [comingSoon],
  );
  const onViewAllLinks = React.useCallback(() => comingSoon(t.quickLinks.title), [comingSoon]);
  // Promo slides: service slides exactly when the Book Service tile shows (booking access + the tile
  // grid, i.e. not the no-vehicle state); Refer & Earn opens what the drawer's "Refer a Friend" opens.
  const canBookService = access.canBook && (hasVehicle || data.loading);
  const promos = React.useMemo(() => visiblePromos(DASHBOARD_PROMOS, { canBookService }), [canBookService]);
  const onPromo = React.useCallback(
    (promo: DashboardPromo) =>
      promo.action === 'bookService' ? navigation.navigate('BookService') : comingSoon(strings.drawer.referFriend),
    [navigation, comingSoon],
  );
  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes(uid ?? '') });
    setRefreshing(false);
  }, [queryClient, uid]);

  return (
    <MotionProvider focused={focused}>
      <View testID="dashboard" style={styles.root}>
        {/* Dark behind the hero only: shows when pulling to refresh (shorter than the hero, so the
            hero's rounded bottom corners stay on the light page). */}
        <View pointerEvents="none" style={[styles.backdrop, { height: insets.top + 120 }]} />
        <PageGlows />
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.spotlight.onHero}
              progressViewOffset={insets.top}
            />
          }
        >
          <DashboardHeader
            firstName={data.firstName}
            vehicles={data.vehicles}
            onMenu={onMenu}
            onBell={onBell}
            onSos={onSos}
            onOpenVehicle={onOpenVehicle}
          />
          <View style={[styles.content, { paddingHorizontal: side }, !showBanner && styles.noOverlap]}>
            {showBanner && (
              <ProfilePendingBanner percent={data.completion.percent} onPress={onCompleteProfile} />
            )}

            {!hasVehicle && (
              <Enter delay={STAGGER.tiles} style={styles.block}>
                <VehicleCard
                  testID="vehicle-placeholder"
                  style={styles.placeholder}
                  placeholder
                  title={t.noVehicleTitle}
                  subtitle={t.noVehicleSubtitle}
                  onPress={() => navigation.navigate('AddVehicle')}
                />
              </Enter>
            )}

            {hasVehicle || data.loading ? (
              <View testID="dashboard-tiles" style={styles.grid}>
                {tiles.map((tile, i) => (
                  <DashboardTile key={tile.testID} {...tile} index={i} width={tileW} />
                ))}
              </View>
            ) : (
              <Enter delay={STAGGER.tiles + STAGGER.tileStep}>
                <View testID="dashboard-tasks" style={styles.tasks}>
                  {access.canViewBookings && (
                    <TaskRow
                      testID="task-service-history"
                      icon={Wrench}
                      title={t.tasks.serviceHistory}
                      subtitle={t.tasks.serviceHistorySubtitle}
                      onPress={toServiceHistory}
                    />
                  )}
                  <TaskRow
                    testID="task-documents"
                    icon={Folder}
                    title={t.tasks.documents}
                    subtitle={t.tasks.documentsSubtitle}
                    onPress={() => navigation.navigate('MyDocuments')}
                  />
                  <TaskRow
                    testID="task-drivers"
                    icon={Driver}
                    title={t.tasks.drivers}
                    subtitle={t.tasks.driversSubtitle}
                    onPress={() => navigation.navigate('ShareAccess')}
                  />
                </View>
              </Enter>
            )}

            <View style={styles.block}>
              <HealthBanner onPress={onHealth} />
            </View>
            <View style={styles.section}>
              <QuickLinks side={side} onOpen={onQuickLink} onViewAll={onViewAllLinks} />
            </View>
            {promos.length > 0 && (
              <Enter delay={STAGGER.promos} style={styles.block}>
                <PromoCarousel promos={promos} onOpen={onPromo} />
              </Enter>
            )}
          </View>
        </ScrollView>
        </View>
      </MotionProvider>
    );
  }

/* Spotlight v2: 20pt sides (16 under 360pt), 12pt gaps; the profile bar overlaps the hero by 20pt. */
const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.spotlight.bg },
    backdrop: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.spotlight.heroStart },
    flex: { flex: 1 },
    // The tab bar is laid out below the screen (not over it): no tab-bar padding needed, just air.
    scroll: { flexGrow: 1, paddingBottom: 24 },
    content: { marginTop: -PROFILE_OVERLAP },
    noOverlap: { marginTop: GAP - 4 },
    block: { marginTop: GAP },
    section: { marginTop: GAP + 8 },
    // The shared VehicleCard (My Vehicles / My Documents keep theirs) in the Spotlight card style.
    placeholder: { borderRadius: 22, borderColor: colors.spotlight.border, backgroundColor: colors.spotlight.card },
    grid: { marginTop: GAP, flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
    tasks: { marginTop: GAP, gap: GAP },
  });
