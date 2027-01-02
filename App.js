import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { StripeProvider } from '@stripe/stripe-react-native'
import { AuthProvider } from './src/context/AuthContext'
import { ThemeProvider } from './src/context/ThemeContext'
import AppAlert from './src/components/AppAlert'
import AppFrame from './src/components/AppFrame'
import Messages from './src/components/Message'
import RootNavigator from './src/navigation'

export default function App() {
  return (
    <SafeAreaProvider>
      <StripeProvider publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY}>
        <AuthProvider>
          <ThemeProvider>
            <AppFrame>
              <RootNavigator />
              <StatusBar style="auto" />
              <Messages />
              <AppAlert />
            </AppFrame>
          </ThemeProvider>
        </AuthProvider>
      </StripeProvider>
    </SafeAreaProvider>
  )
}
