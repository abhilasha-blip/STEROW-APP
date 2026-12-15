import React, { useEffect } from 'react';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { createDrawerNavigator, type DrawerContentComponentProps } from '@react-navigation/drawer';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DashboardScreen from '@/screens/app/DashboardScreen';
import ComingSoonScreen from '@/screens/common/ComingSoonScreen';
import BookServiceNavigator from '@/screens/bookService/BookServiceNavigator';
import AddVehicleScreen from '@/screens/vehicles/AddVehicleScreen';
import MyRewardsScreen from '@/features/rewards/MyRewardsScreen';
import DealerDetailsScreen from '@/features/dealers/DealerDetailsScreen';
import ServiceDealersScreen from '@/features/dealers/ServiceDealersScreen';
import { useTheme } from '@/theme';
import DrawerContent from './DrawerContent';
import TabBar, { TABS } from './TabBar';
import type {
  DealersStackParamList,
  DrawerParamList,
  DrawerParamScreenProps,
  HomeStackParamList,
  HomeStackScreenProps,
  ServicesStackParamList,
  ServicesStackScreenProps,
  TabParamList,
  TabScreenProps,
} from './types';
import { strings } from '@/constants/strings';
import { useNavigationState } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/hooks/api/queryKeys';
import { useAuthStore } from '@/store/auth.store';
import { useBookingWizardStore } from '@/store/bookingWizardStore';
import { useBookingAccess } from '@/hooks/booking/useBookingData';
import LightScreen from '@/components/LightScreen';
import AppText from '@/components/AppText';
import BookingDetailsScreen from '@/screens/app/bookings/BookingDetailsScreen';
import MyBookingsScreen from '@/screens/app/bookings/MyBookingsScreen';
import { homeScreens } from './homeScreens';
import { isInBookingFlow, isOnFullScreenDetail } from './bookingFlow';
import { SHELL_TRANSITION } from './transitions';

const Drawer = createDrawerNavigator<DrawerParamList>();
const Tabs = createBottomTabNavigator<TabParamList>();
const Home = createNativeStackNavigator<HomeStackParamList>();
const Dealers = createNativeStackNavigator<DealersStackParamList>();
const Services = createNativeStackNavigator<ServicesStackParamList>();

function ComingSoonRoute({ navigation, route }: HomeStackScreenProps<'ComingSoon'>) {
  return <ComingSoonScreen title={route.params.title} onBack={() => navigation.goBack()} />;
}

function AddVehicleRoute({ navigation, route }: HomeStackScreenProps<'AddVehicle'>) {
  const queryClient = useQueryClient();
  const uid = useAuthStore(s => s.user?.id ?? '');
  return (
    <AddVehicleScreen
      showActive
      onBack={() => navigation.goBack()}
      onSaved={vehicleId => {
        // Book a Service step 1: refetch the bookable list and select the new vehicle there.
        queryClient.invalidateQueries({ queryKey: queryKeys.bookableVehicles(uid) });
        if (route.params?.selectForBooking) {
          useBookingWizardStore.getState().setVehicle(vehicleId);
        }
        navigation.goBack();
      }}
    />
  );
}

/**
 * The Home tab: the dashboard and the light screens opened from it or from the drawer (tabs stay, except
 * in Book a Service: see bookingFlow.ts). The flow's screens can't be swiped away: leaving goes through
 * the "Leave booking?" confirm (BookServiceNavigator) or the success screen's two buttons.
 */
function HomeStack() {
  const { colors } = useTheme();
  const screens = homeScreens();
  return (
    <Home.Navigator
      screenOptions={{
        headerShown: false,
        // Drawer rows and dashboard tiles open these screens instantly (transitions.ts).
        animation: SHELL_TRANSITION,
        contentStyle: { backgroundColor: colors.dashboard.background },
      }}
    >
      <Home.Screen name="Home" component={DashboardScreen} />
      <Home.Screen name="MyProfile" component={screens.MyProfile} />
      <Home.Screen name="DrivingLicence" component={screens.DrivingLicence} />
      <Home.Screen name="MyDocuments" component={screens.MyDocuments} />
      <Home.Screen name="UploadDocuments" component={screens.UploadDocuments} />
      <Home.Screen name="ShareAccess" component={screens.ShareAccess} />
      <Home.Screen name="MyVehicles" component={screens.MyVehicles} />
      <Home.Screen name="AddVehicle" component={AddVehicleRoute} />
      <Home.Screen name="ComingSoon" component={ComingSoonRoute} />
      <Home.Screen name="BookService" component={BookServiceNavigator} options={NO_SWIPE_BACK} />
      <Home.Screen name="BookingSuccess" component={screens.BookingSuccess} options={NO_SWIPE_BACK} />
      <Home.Screen name="MyBookings" component={screens.MyBookings} options={{ title: strings.myBookings.title }} />
      <Home.Screen name="BookingDetails" component={screens.BookingDetails} />
      <Home.Screen name="ReferFriend" component={screens.ReferFriend} />
    </Home.Navigator>
  );
}

const comingSoonTab = (name: Exclude<keyof TabParamList, 'HomeTab'>) =>
  function ComingSoonTab(_: TabScreenProps<typeof name>) {
    return <ComingSoonScreen title={TABS[name].label} />;
  };
const HelpTab = comingSoonTab('HelpTab');

/** The Dealers tab: Service Dealers → Dealers Details. The tab bar stays (no change to when it shows). */
function DealersStack() {
  const { colors } = useTheme();
  return (
    <Dealers.Navigator
      screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: colors.loyalty.background } }}
    >
      <Dealers.Screen name="DealersList" component={ServiceDealersScreen} />
      <Dealers.Screen name="DealerDetails" component={DealerDetailsScreen} />
    </Dealers.Navigator>
  );
}


/**
 * The My Bookings tab's first screen: the list, or (no view permission on My Bookings, as the tile and the
 * drawer row that are hidden then) a no-access state with the app's permission text and no actions.
 */
function ServicesBookings(props: ServicesStackScreenProps<'MyBookings'>) {
  const { canViewBookings } = useBookingAccess();
  if (!canViewBookings) {
    return (
      <LightScreen testID="services-no-access" title={strings.tabs.services} aboveTabs scroll={false}>
        <AppText variant="body" color="booking.subtitle">
          {strings.errors.notAllowed}
        </AppText>
      </LightScreen>
    );
  }
  return <MyBookingsScreen {...props} />;
}

/**
 * The My Bookings tab: the list (search + status filter) → booking detail. The same screens and hooks as
 * the Home stack's MyBookings / BookingDetails (dashboard Services tile, drawer), not a copy. The tabs stay
 * on the list and hide on Booking Details (the designs show it full screen).
 */
function ServicesStack() {
  const { colors } = useTheme();
  return (
    <Services.Navigator
      screenOptions={{ headerShown: false, animation: SHELL_TRANSITION, contentStyle: { backgroundColor: colors.dashboard.background } }}
    >
      <Services.Screen name="MyBookings" component={ServicesBookings} options={{ title: strings.myBookings.title }} />
      <Services.Screen name="BookingDetails" component={BookingDetailsScreen} />
    </Services.Navigator>
  );
}

const NO_SWIPE_BACK = { gestureEnabled: false, fullScreenGestureEnabled: false } as const;

const HIDDEN_TAB_BAR = { tabBarStyle: { display: 'none' } } as const;

/**
 * Whether Book a Service is the focused screen under this navigator's own route. Read from the navigation
 * state tree (route props passed to `options` don't carry the nested state in React Navigation 7). The
 * selector returns a boolean, so this re-renders only when the flow is entered or left.
 */
const useBookingFlowFocused = () => useNavigationState(s => isInBookingFlow(s.routes[s.index ?? 0]));

/** Whether Booking Details (Home or My Bookings tab) is the focused screen: it has no tab bar. */
const useFullScreenDetailFocused = () => useNavigationState(s => isOnFullScreenDetail(s.routes[s.index ?? 0]));

const renderTabBar = (props: BottomTabBarProps) => <TabBar {...props} />;
const renderDrawer = (props: DrawerContentComponentProps) => <DrawerContent {...props} />;

function TabsNavigator({ navigation }: DrawerParamScreenProps<'Tabs'>) {
  // No tab bar while Book a Service is on screen (TabBar honours `display: 'none'`), and no drawer
  // edge-swipe either (it would also fight the disabled swipe-back). Read here, inside the drawer, so it
  // works wherever MainNavigator is mounted.
  const inBooking = useBookingFlowFocused();
  const inDetail = useFullScreenDetailFocused();
  useEffect(() => {
    navigation.setOptions({ swipeEnabled: !inBooking });
  }, [navigation, inBooking]);
  return (
    <Tabs.Navigator screenOptions={{ headerShown: false, animation: SHELL_TRANSITION }} tabBar={renderTabBar}>
      <Tabs.Screen name="HomeTab" component={HomeStack} options={inBooking || inDetail ? HIDDEN_TAB_BAR : undefined} />
      <Tabs.Screen name="ServicesTab" component={ServicesStack} options={inDetail ? { title: strings.tabs.services, ...HIDDEN_TAB_BAR } : { title: strings.tabs.services }} />
      <Tabs.Screen name="RewardsTab" component={MyRewardsScreen} />
      <Tabs.Screen name="DealersTab" component={DealersStack} />
      <Tabs.Screen name="HelpTab" component={HelpTab} />
    </Tabs.Navigator>
  );
}

/** Signed-in home: side drawer (side-drawer.svg) → bottom tabs → Home stack. */
export default function MainNavigator() {
  const { colors } = useTheme();
  return (
    <Drawer.Navigator
      id={undefined}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        overlayColor: colors.surface.scrimLight,
        drawerStyle: { width: 308, backgroundColor: colors.dashboard.drawer, borderTopRightRadius: 24, borderBottomRightRadius: 24 },
        swipeEdgeWidth: 24,
      }}
      drawerContent={renderDrawer}
    >
      <Drawer.Screen name="Tabs" component={TabsNavigator} options={{ title: strings.dashboard.title }} />
    </Drawer.Navigator>
  );
}
