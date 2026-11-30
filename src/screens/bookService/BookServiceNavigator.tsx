import React, { useEffect } from 'react';
import { Alert } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { strings } from '@/constants/strings';
import { queryKeys } from '@/hooks/api/queryKeys';
import type { BookServiceStackParamList, HomeStackScreenProps } from '@/navigation/types';
import { isFinishingBooking } from '@/navigation/bookingFlow';
import { isWizardDirty, useBookingWizardStore } from '@/store/bookingWizardStore';
import { useTheme } from '@/theme';
import ChooseCentreScreen from './ChooseCentreScreen';
import ChooseServiceScreen from './ChooseServiceScreen';
import ChooseVehicleScreen from './ChooseVehicleScreen';
import SlotPickupScreen from './SlotPickupScreen';

const Stack = createNativeStackNavigator<BookServiceStackParamList>();
const t = strings.bookService;

/**
 * BookServiceStack: the four steps, full screen (no tabs, no drawer swipe: MainNavigator / bookingFlow.ts).
 * Once the user has chosen or typed something, every way out of the flow (header back / Android back on
 * step 1, the Close button) asks "Leave booking? Your progress will be lost." (Stay / Leave). An untouched
 * step 1 leaves without asking. Swipe-back works between steps (N → N-1); it is off on step 1 and on the
 * flow's route, where it would leave the flow and a native swipe can't be held for the confirm. Leaving
 * resets the wizard and drops the session's catalogues. Not asked: the hand-over to Congratulations after
 * a successful submit, and a booking that already exists (partial failure: leaving can't undo it).
 * Congratulations itself has no confirm: the booking is saved and the wizard already reset.
 */
export default function BookServiceNavigator({ navigation }: HomeStackScreenProps<'BookService'>) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();

  useEffect(
    () =>
      navigation.addListener('beforeRemove', e => {
        const state = useBookingWizardStore.getState();
        // Not asked: nothing chosen or typed yet (an untouched step 1), the hand-over to Congratulations,
        // or a booking row that already exists (partial failure: leaving can't undo it).
        if (!isWizardDirty(state) || isFinishingBooking(e.data.action) || state.submission.bookingId) {
          return;
        }
        e.preventDefault();
        Alert.alert(t.leaveTitle, t.leaveBody, [
          { text: t.leaveStay, style: 'cancel' },
          { text: t.leaveConfirm, style: 'destructive', onPress: () => navigation.dispatch(e.data.action) },
        ]);
      }),
    [navigation],
  );

  useEffect(
    () => () => {
      useBookingWizardStore.getState().reset();
      queryClient.removeQueries({ queryKey: queryKeys.bookingCatalog() });
    },
    [queryClient],
  );

  return (
    <Stack.Navigator
      initialRouteName="BookVehicle"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.booking.background },
      }}
    >
      {/* Step 1: swiping back would leave the flow, which must go through the confirm. */}
      <Stack.Screen name="BookVehicle" component={ChooseVehicleScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="BookServices" component={ChooseServiceScreen} />
      <Stack.Screen name="BookCentre" component={ChooseCentreScreen} />
      <Stack.Screen name="BookSlot" component={SlotPickupScreen} />
    </Stack.Navigator>
  );
}
