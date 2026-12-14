import type React from 'react';
import BookingDetailScreen from '@/screens/app/bookings/BookingDetailScreen';
import BookingDetailsScreen from '@/screens/app/bookings/BookingDetailsScreen';
import MyBookingsScreen from '@/screens/app/bookings/MyBookingsScreen';
import MyDocumentsScreen from '@/screens/app/documents/MyDocumentsScreen';
import UploadDocumentsScreen from '@/screens/app/documents/UploadDocumentsScreen';
import DrivingLicenceEditScreen from '@/screens/app/profile/DrivingLicenceEditScreen';
import MyProfileScreen from '@/screens/app/profile/MyProfileScreen';
import ShareAccessScreen from '@/screens/app/share/ShareAccessScreen';
import MyVehiclesScreen from '@/screens/app/vehicles/MyVehiclesScreen';
import ReferFriendScreen from '@/features/referral/ReferFriendScreen';
import BookingSuccessScreen from '@/screens/bookService/BookingSuccessScreen';
import type { HomeStackParamList, HomeStackScreenProps } from './types';

type Name = Exclude<keyof HomeStackParamList, 'Home' | 'AddVehicle' | 'ComingSoon' | 'BookService'>;
type Screens = { [K in Name]: React.ComponentType<HomeStackScreenProps<K>> };

/** The Home stack's light screens (opened from the dashboard tiles and the drawer). */
export function homeScreens(): Screens {
  return {
    MyProfile: MyProfileScreen,
    DrivingLicence: DrivingLicenceEditScreen,
    MyDocuments: MyDocumentsScreen,
    UploadDocuments: UploadDocumentsScreen,
    ShareAccess: ShareAccessScreen,
    MyVehicles: MyVehiclesScreen,
    BookingSuccess: BookingSuccessScreen,
    MyBookings: MyBookingsScreen,
    BookingDetail: BookingDetailScreen,
    BookingDetails: BookingDetailsScreen,
    ReferFriend: ReferFriendScreen,
  };
}
