import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { ActivityIndicator, View } from 'react-native'
import { Home, ArrowLeftRight, TrendingUp } from 'lucide-react-native'

import { useAuth } from '../context/AuthContext'
import useAlertPopups from '../hooks/useAlertPopups'
import Avatar from '../components/Avatar'
import ScanTab from '../components/ScanTab'
import { colors } from '../theme/colors'

// Auth screens
import LoginScreen        from '../screens/LoginScreen'
import RegisterScreen     from '../screens/RegisterScreen'
import VerifyOTPScreen    from '../screens/VerifyOTPScreen'
import EnterPINScreen     from '../screens/EnterPINScreen'
import SetPINScreen       from '../screens/SetPINScreen'
import OnboardingScreen   from '../screens/OnboardingScreen'

// Main tab screens
import DashboardScreen    from '../screens/DashboardScreen'
import TransactionsScreen from '../screens/TransactionsScreen'
import ExchangeScreen     from '../screens/ExchangeScreen'
import NotificationsScreen from '../screens/NotificationsScreen'
import ProfileScreen      from '../screens/ProfileScreen'

// Stack screens (within authenticated flow)
import SendMoneyScreen    from '../screens/SendMoneyScreen'
import RequestMoneyScreen from '../screens/RequestMoneyScreen'
import CashScreen         from '../screens/CashScreen'
import AgentCashScreen    from '../screens/AgentCashScreen'
import AgentToWalletScreen from '../screens/AgentToWalletScreen'
import TopUpScreen        from '../screens/TopUpScreen'
import BankTopUpScreen    from '../screens/BankTopUpScreen'
import BankPayScreen      from '../screens/BankPayScreen'
import BankTransferScreen from '../screens/BankTransferScreen'
import QRScreen           from '../screens/QRScreen'
import RecipientsScreen   from '../screens/RecipientsScreen'
import AddRecipientScreen from '../screens/AddRecipientScreen'
import KYCScreen          from '../screens/KYCScreen'
import PaymentMethodsScreen from '../screens/PaymentMethodsScreen'

const Stack = createNativeStackNavigator()
const Tab   = createBottomTabNavigator()

// The scan button opens the full QR page, so this tab itself is never shown.
const NoScreen = () => null

function MainTabs({ navigation }) {
  const { bottom } = useSafeAreaInsets()
  useAlertPopups(() => navigation.navigate('Main', { screen: 'Notifications', params: { tapped: Date.now() } }))
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSoft,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.line,
          paddingTop: 4,
          paddingBottom: bottom + 6,
          height: bottom + 62,
        },
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen}
        options={{ tabBarLabel: 'Home', tabBarAccessibilityLabel: 'Home tab', tabBarIcon: ({ color, size }) => <Home size={size} color={color} /> }} />
      <Tab.Screen name="Transactions" component={TransactionsScreen}
        options={{ tabBarLabel: 'History', tabBarAccessibilityLabel: 'History tab', tabBarIcon: ({ color, size }) => <ArrowLeftRight size={size} color={color} /> }} />
      <Tab.Screen name="ScanTab" component={NoScreen}
        options={{ tabBarButton: () => <ScanTab onPress={() => navigation.navigate('QR', { tab: 'pay' })} /> }} />
      <Tab.Screen name="Exchange" component={ExchangeScreen}
        options={{ tabBarLabel: 'Exchange', tabBarAccessibilityLabel: 'Exchange rates tab', tabBarIcon: ({ color, size }) => <TrendingUp size={size} color={color} /> }} />
      {/* Opened with the bell on Home, so it has no button in the bar. */}
      <Tab.Screen name="Notifications" component={NotificationsScreen}
        options={{ tabBarItemStyle: { display: 'none' } }} />
      <Tab.Screen name="Profile" component={ProfileScreen}
        options={{ tabBarLabel: 'Profile', tabBarAccessibilityLabel: 'Profile tab', tabBarIcon: ({ focused }) => <Avatar active={focused} /> }} />
    </Tab.Navigator>
  )
}

export default function RootNavigator() {
  const { isAuthenticated, loading } = useAuth()

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.card }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    )
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: colors.deep } }}>
        {!isAuthenticated ? (
          <>
            {/* Keep Onboarding first: the first screen here is where signed-out users land. */}
            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
            <Stack.Screen name="Login"      component={LoginScreen} />
            <Stack.Screen name="EnterPIN"   component={EnterPINScreen} />
            <Stack.Screen name="Register"   component={RegisterScreen} />
            <Stack.Screen name="VerifyOTP"  component={VerifyOTPScreen} />
            <Stack.Screen name="SetPIN"     component={SetPINScreen} />
          </>
        ) : (
          <>
            {/* Keep Main first: the first screen here is where users land after signing in. */}
            <Stack.Screen name="Main"           component={MainTabs} />
            <Stack.Screen name="SendMoney"      component={SendMoneyScreen} />
            <Stack.Screen name="RequestMoney"   component={RequestMoneyScreen} />
            <Stack.Screen name="TopUp"          component={TopUpScreen} />
            <Stack.Screen name="BankTopUp"      component={BankTopUpScreen} />
            <Stack.Screen name="BankTransfer"   component={BankTransferScreen} />
            <Stack.Screen name="BankPay"        component={BankPayScreen} />
            <Stack.Screen name="CashIn"         component={CashScreen} initialParams={{ type: 'in' }} />
            <Stack.Screen name="CashOut"        component={CashScreen} initialParams={{ type: 'out' }} />
            <Stack.Screen name="AgentCash"      component={AgentCashScreen} />
            <Stack.Screen name="AgentToWallet"  component={AgentToWalletScreen} />
            <Stack.Screen name="QR"             component={QRScreen} />
            <Stack.Screen name="Recipients"     component={RecipientsScreen} />
            <Stack.Screen name="AddRecipient"   component={AddRecipientScreen} />
            <Stack.Screen name="KYC"            component={KYCScreen} />
            <Stack.Screen name="PaymentMethods" component={PaymentMethodsScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  )
}
