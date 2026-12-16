import { useEffect } from 'react';
import { Tabs } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StripeProvider } from '@stripe/stripe-react-native';
import { AuthProvider, useAuth } from '../context/auth';
import { CartProvider } from '../context/cart';
import AppTabs from '../components/app-tabs';
import { colors } from '../components/medi-flow-theme';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading) SplashScreen.hide();
  }, [loading]);

  return (
    <Tabs
      tabBar={(props) => <AppTabs {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        sceneStyle: { backgroundColor: colors.background },
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
        },
      }}
    >
      <Tabs.Protected guard={!!user}>
        <Tabs.Screen name="index" options={{ title: 'My Day', tabBarLabel: 'My Day' }} />
        <Tabs.Screen name="store" options={{ title: 'Store', tabBarLabel: 'Store' }} />
        <Tabs.Screen name="booking" options={{ title: 'Booking', tabBarLabel: 'Booking' }} />
        <Tabs.Screen name="checkout" options={{ title: 'Checkout', tabBarLabel: 'Checkout' }} />
      </Tabs.Protected>
      <Tabs.Protected guard={!user}>
        <Tabs.Screen name="sign-in" options={{ title: 'Sign in', href: null }} />
      </Tabs.Protected>
    </Tabs>
  );
}

export default function RootLayout() {
  return (
    <StripeProvider publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY!}>
      <AuthProvider>
        <CartProvider>
          <RootNavigator />
        </CartProvider>
      </AuthProvider>
    </StripeProvider>
  );
}