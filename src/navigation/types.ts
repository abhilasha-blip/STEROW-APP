import type { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { DrawerScreenProps } from '@react-navigation/drawer';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { CountryCode } from '@/constants/countries';
import type { OnboardingProfileInitialValues } from '@/screens/onboarding/useOnboardingProfileForm';
import type { BookingDetailSectionKey } from '@/types/bookingDetail';
import type { LatLng } from '@/utils/booking/haversine';

export type AuthMode = 'signin' | 'signup';

export type AuthStackParamList = {
  MobileEntry: { mode?: AuthMode; country?: CountryCode; phone?: string } | undefined;
  VerifyOtp: {
    mode: AuthMode;
    country: CountryCode;
    /** National number as typed (no dial code). */
    phone: string;
    requestId: string;
    /** Test backends only (see OtpRequestResponse.displayOtp). In memory only: never logged or stored. */
    displayOtp?: string;
    fullName?: string;
    referralCode?: string;
  };
};

export type OnboardingStackParamList = {
  /** 1/3 "My Profile": avatar, Full Name, DOB, Email (prefilled from user_details). */
  Step1Profile: { initialValues?: OnboardingProfileInitialValues } | undefined;
  /** 2/3 "Driving Licence": number, file, Issued on, Valid up to. */
  Step2DrivingLicence: undefined;
  /**
   * 3/3 "Your Vehicle Documents": vehicle selector + RC, Insurance, PUC, FASTag. Next / Skip → the
   * Dashboard (onboarding reset out of history). `vehicleId`: the vehicle just added (selected).
   */
  Step3Documents: { vehicleId?: string } | undefined;
  /** "Add new vehicle" from 3/3's vehicle selector. */
  Step3AddVehicle: undefined;
  /** RC "Add Manually": Your Vehicle details (onboarding 2b design). */
  Step3RcDetails: undefined;
};

/** The Home tab's stack: the dashboard and the light screens opened from it / the drawer. */
export type HomeStackParamList = {
  Home: undefined;
  MyProfile: undefined;
  /** My Profile → Driving Licence: the saved licence; a new upload once it has expired (or none yet). */
  DrivingLicence: undefined;
  MyDocuments: { vehicleId?: string } | undefined;
  /** My Documents → "Upload documents": the document cards for one vehicle. */
  UploadDocuments: { vehicleId: string };
  ShareAccess: undefined;
  MyVehicles: undefined;
  /** `selectForBooking`: opened from Book a Service step 1; the saved vehicle gets selected there. */
  AddVehicle: { selectForBooking?: boolean } | undefined;
  ComingSoon: { title: string };
  /** Book a Service: the 4-step flow (its own stack, tabs stay visible). */
  BookService: NavigatorScreenParams<BookServiceStackParamList> | undefined;
  /** "Congratulations!": outside the flow's stack, so Back goes to the dashboard. */
  BookingSuccess: { bookingNo: string; centreName: string };
  /** The user's bookings (service_bookings + booking_labels), newest first. */
  MyBookings: undefined;
  /** One booking (/bookings/:id on the web). */
  BookingDetail: { id: string };
  /**
   * Booking Details (docs/design/booking-details): vehicle card + accordion. Opened from a My Bookings card.
   * `section`: the section to open first (default Booking Overview).
   */
  BookingDetails: { bookingId: string; section?: BookingDetailSectionKey };
  /** Refer a Friend (drawer row, dashboard "Refer & Earn" slide). */
  ReferFriend: undefined;
};

/** Book a Service steps (design/book-service step1–4.1). */
export type BookServiceStackParamList = {
  BookVehicle: undefined;
  BookServices: undefined;
  BookCentre: undefined;
  BookSlot: undefined;
};

/** The Dealers tab's stack: Service Dealers → Dealers Details (tabs stay visible). */
export type DealersStackParamList = {
  DealersList: undefined;
  /** One service centre (booking_centers branch_id); `from` = the list's location (for the distance). */
  DealerDetails: { branchId: string; from?: LatLng | null };
};

/**
 * The Services tab's stack: the same My Bookings list and booking detail as the Home stack (same route
 * names and components, so a booking opens the same detail screen from either place).
 */
export type ServicesStackParamList = Pick<HomeStackParamList, 'MyBookings' | 'BookingDetail' | 'BookingDetails'>;

/** Bottom tabs (Home, Services = My Bookings, Rewards = My Rewards, Dealers, and a "Coming soon" Help tab). */
export type TabParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList> | undefined;
  ServicesTab: NavigatorScreenParams<ServicesStackParamList> | undefined;
  RewardsTab: undefined;
  DealersTab: NavigatorScreenParams<DealersStackParamList> | undefined;
  HelpTab: undefined;
};

/** The side drawer wraps the tabs. */
export type DrawerParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
};

export type AppStackParamList = {
  /** The signed-in home: drawer → tabs → Home stack. Onboarding resets to this route. */
  Dashboard: NavigatorScreenParams<DrawerParamList> | undefined;
  Onboarding: NavigatorScreenParams<OnboardingStackParamList> | undefined;
};

/** Exactly one of these is mounted, chosen by the auth store's status. */
export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  App: NavigatorScreenParams<AppStackParamList>;
};

export type RootStackScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  T
>;

export type AuthStackScreenProps<T extends keyof AuthStackParamList> = CompositeScreenProps<
  NativeStackScreenProps<AuthStackParamList, T>,
  RootStackScreenProps<keyof RootStackParamList>
>;

export type AppStackScreenProps<T extends keyof AppStackParamList> = CompositeScreenProps<
  NativeStackScreenProps<AppStackParamList, T>,
  RootStackScreenProps<keyof RootStackParamList>
>;

export type DrawerParamScreenProps<T extends keyof DrawerParamList> = CompositeScreenProps<
  DrawerScreenProps<DrawerParamList, T>,
  AppStackScreenProps<keyof AppStackParamList>
>;

export type TabScreenProps<T extends keyof TabParamList> = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, T>,
  DrawerParamScreenProps<keyof DrawerParamList>
>;

export type HomeStackScreenProps<T extends keyof HomeStackParamList> = CompositeScreenProps<
  NativeStackScreenProps<HomeStackParamList, T>,
  TabScreenProps<keyof TabParamList>
>;

export type ServicesStackScreenProps<T extends keyof ServicesStackParamList> = CompositeScreenProps<
  NativeStackScreenProps<ServicesStackParamList, T>,
  TabScreenProps<'ServicesTab'>
>;

/** My Bookings and the booking detail are mounted in the Home stack and in the Services tab. */
export type BookingsScreenProps<T extends keyof ServicesStackParamList> = HomeStackScreenProps<T> | ServicesStackScreenProps<T>;

export type DealersStackScreenProps<T extends keyof DealersStackParamList> = CompositeScreenProps<
  NativeStackScreenProps<DealersStackParamList, T>,
  TabScreenProps<'DealersTab'>
>;

export type BookServiceStackScreenProps<T extends keyof BookServiceStackParamList> = CompositeScreenProps<
  NativeStackScreenProps<BookServiceStackParamList, T>,
  HomeStackScreenProps<'BookService'>
>;

export type OnboardingStackScreenProps<T extends keyof OnboardingStackParamList> = CompositeScreenProps<
  NativeStackScreenProps<OnboardingStackParamList, T>,
  AppStackScreenProps<keyof AppStackParamList>
>;

declare global {
  namespace ReactNavigation {
    // Enables typed useNavigation() / Link throughout the app.
    interface RootParamList extends RootStackParamList {}
  }
}
