import React, { type ComponentType } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { render } from '@testing-library/react-native';
import { queryClient } from '@/api/queryClient';
import { useAuthStore } from '@/store/auth.store';
import { Providers } from './render';

export const TEST_UID = 'u-test';

/** Signs a test user in (store only, no session / network). */
export function signInTestUser() {
  useAuthStore.setState({ user: { id: TEST_UID, fullName: 'Test User', phone: '9876543210', roles: ['user'], permissions: [] } });
}

/** Seeded adapter data that never refetches (like the QA launches). */
export function seed<T>(key: readonly unknown[], data: T) {
  queryClient.setQueryDefaults(key, { staleTime: Infinity, gcTime: Infinity });
  queryClient.setQueryData(key, data);
}

/** No retries for this key (an error shows at once in tests). */
export function noRetry(key: readonly unknown[]) {
  queryClient.setQueryDefaults(key, { retry: false });
}

export function resetSeeds(keys: readonly (readonly unknown[])[]) {
  keys.forEach(k => queryClient.setQueryDefaults(k, {}));
  queryClient.clear();
}

/** One screen in a native stack (focus, navigation props) with the app's providers. */
export async function renderScreen(component: ComponentType<any>, params?: object) {
  const Stack = createNativeStackNavigator();
  return await render(
    <Providers>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Screen" component={component} initialParams={params} />
        </Stack.Navigator>
      </NavigationContainer>
    </Providers>,
  );
}
