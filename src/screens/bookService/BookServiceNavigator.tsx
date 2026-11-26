import React, { useEffect } from 'react';
import { Alert } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { strings } from '@/constants/strings';
import { queryKeys } from '@/hooks/api/queryKeys';
import type { BookServiceStackParamList, HomeStackScreenProps } from '@/navigation/types';
import { isWizardDirty, useBookingWizardStore } from '@/store/bookingWizardStore';
import { useTheme } from '@/theme';
import ChooseCentreScreen from './ChooseCentreScreen';
import ChooseServiceScreen from './ChooseServiceScreen';
import ChooseVehicleScreen from './ChooseVehicleScreen';
import SlotPickupScreen from './SlotPickupScreen';

const Stack = createNativeStackNavigator<BookServiceStackParamList>();
const t = strings.bookService;

/**
 * BookServiceStack: the four steps, inside the Home tab. Leaving the flow with something chosen asks
 * "Discard this booking?"; leaving resets the wizard and drops the session's catalogues (the next booking
 * starts fresh at step 1). A finished booking resets the store first, so it leaves without asking.
 */
export default function BookServiceNavigator({ navigation }: HomeStackScreenProps<'BookService'>) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();

  useEffect(
    () =>
      navigation.addListener('beforeRemove', e => {
        const state = useBookingWizardStore.getState();
        // A booking row already exists (partial failure): leaving can't undo it, so don't ask.
        if (!isWizardDirty(state) || state.submission.bookingId) {
          return;
        }
        e.preventDefault();
        Alert.alert(t.discardTitle, t.discardBody, [
          { text: t.discardKeep, style: 'cancel' },
          { text: t.discardLeave, style: 'destructive', onPress: () => navigation.dispatch(e.data.action) },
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
      <Stack.Screen name="BookVehicle" component={ChooseVehicleScreen} />
      <Stack.Screen name="BookServices" component={ChooseServiceScreen} />
      <Stack.Screen name="BookCentre" component={ChooseCentreScreen} />
      <Stack.Screen name="BookSlot" component={SlotPickupScreen} />
    </Stack.Navigator>
  );
}
