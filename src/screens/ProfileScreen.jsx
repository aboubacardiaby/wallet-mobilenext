import { useState, useEffect } from 'react'
import { Alert, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { Clock, CreditCard, HelpCircle, LogOut, Moon, Pencil, ShieldAlert, ShieldCheck, Smartphone, Users } from 'lucide-react-native'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { Button, Card, Field, Header, MenuRow, Row, ui } from '../components/ui'
import { colors } from '../theme/colors'

const KYC_CONFIG = {
  verified:     { Icon: ShieldCheck, label: 'Verified',      color: colors.good },
  not_started:  { Icon: ShieldAlert, label: 'Not started',   color: colors.warn, title: 'Verify your identity', sub: 'Verify your identity to send higher amounts.', cta: 'Start' },
  pending:      { Icon: ShieldAlert, label: 'Pending',       color: colors.warn, title: 'Verify your identity', sub: 'Submit your ID to unlock higher limits.', cta: 'Start' },
  under_review: { Icon: Clock,       label: 'Under review',  color: colors.warn, title: 'We are checking your documents', sub: 'We will tell you when it is done.' },
  rejected:     { Icon: ShieldAlert, label: 'Action needed', color: colors.bad,  title: 'Verification failed', sub: 'Your submission was rejected. Please try again.', cta: 'Try again' },
}

export default function ProfileScreen() {
  const navigation = useNavigation()
  const insets = useSafeAreaInsets()
  const { user, logout, refreshProfile } = useAuth()
  const { isDark, toggleTheme } = useTheme()

  const [profile, setProfile]   = useState(user)
  const [loading, setLoading]   = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [fullName, setFullName] = useState(user?.full_name || '')
  const [email, setEmail]       = useState(user?.email || '')

  useEffect(() => {
    refreshProfile().then(p => {
      if (p) { setProfile(p); setFullName(p.full_name || ''); setEmail(p.email || '') }
    })
  }, [])

  const save = async () => {
    if (!fullName.trim()) return Toast.show({ type: 'error', text1: 'Enter your full name' })
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Toast.show({ type: 'error', text1: 'Enter a valid email' })
    }
    setLoading(true)
    try {
      await api.put('user/profile', { full_name: fullName, email })
      Toast.show({ type: 'success', text1: 'Profile updated!' })
      const p = await refreshProfile()
      if (p) setProfile(p)
      setEditMode(false)
    } catch (err) {
      if (err.response?.status !== 401) {
        Toast.show({ type: 'error', text1: 'Update failed' })
      }
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout },
    ])
  }

  const kycKey = profile?.kyc_status || 'pending'
  const kyc    = KYC_CONFIG[kycKey] || KYC_CONFIG.pending
  const KycIcon = kyc.Icon

  const initials = profile?.full_name
    ? profile.full_name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : (profile?.email?.[0] || 'U').toUpperCase()

  const titleColor = isDark ? colors.onDark : colors.text

  return (
    <View style={[ui.page, isDark && { backgroundColor: colors.navy }]}>
      <Header title="Profile" back={false} />
      <ScrollView
        contentContainerStyle={[ui.column, { paddingTop: 20, paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Card style={s.identity}>
          <View style={s.avatar}><Text style={s.avatarText}>{initials}</Text></View>
          <View style={ui.flex}>
            <Text style={s.name} numberOfLines={2}>{profile?.full_name || 'Set your name'}</Text>
            <View style={s.kycLine}>
              <KycIcon size={16} color={kyc.color} />
              <Text style={[s.kycText, { color: kyc.color }]}>{kyc.label}</Text>
            </View>
          </View>
        </Card>

        {kyc.title && (
          <Card style={s.kycCard}>
            <Text style={s.kycTitle}>{kyc.title}</Text>
            <Text style={ui.body}>{kyc.sub}</Text>
            {kyc.cta && <Button title={kyc.cta} onPress={() => navigation.navigate('KYC')} style={s.kycBtn} />}
          </Card>
        )}

        <View style={s.sectionRow}>
          <Text style={[ui.sectionTitle, { color: titleColor }]}>Personal info</Text>
          {!editMode && (
            <TouchableOpacity style={s.edit} onPress={() => setEditMode(true)} activeOpacity={0.7} accessibilityRole="button">
              <Pencil size={15} color={isDark ? colors.onDark : colors.primary} />
              <Text style={[ui.link, isDark && { color: colors.onDark }]}>Edit</Text>
            </TouchableOpacity>
          )}
        </View>
        {editMode ? (
          <Card style={s.form}>
            <Field label="Full name" value={fullName} onChangeText={setFullName} />
            <Field
              label="Email"
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
            <Button title="Save" onPress={save} loading={loading} />
            <Button title="Cancel" kind="text" onPress={() => setEditMode(false)} />
          </Card>
        ) : (
          <Card>
            <Row first label="Phone" value={profile?.phone_number || '—'} />
            <Row label="Email" value={profile?.email || '—'} />
          </Card>
        )}

        <Text style={[ui.sectionTitle, s.section, { color: titleColor }]}>Settings</Text>
        <Card>
          <MenuRow first icon={ShieldCheck} title="Identity verification" sub={kyc.label} subColor={kyc.color} onPress={() => navigation.navigate('KYC')} />
          <MenuRow icon={Users} title="Recipients" sub="People you send money to" onPress={() => navigation.navigate('Recipients')} />
          {profile?.user_type === 'sender' && (
            <MenuRow icon={CreditCard} title="Payment methods" sub="Cards, bank and wallets" onPress={() => navigation.navigate('PaymentMethods')} />
          )}
          <MenuRow icon={Smartphone} title="Devices" sub="Phones and computers you trust" onPress={() => navigation.navigate('DeviceManager')} />
          <MenuRow
            icon={HelpCircle}
            title="Help and support"
            onPress={() => Alert.alert('Help & Support', 'Our help center and FAQs are coming soon. For urgent issues, contact your support team.')}
          />
          <MenuRow
            icon={Moon}
            title="Dark mode"
            right={
              <Switch
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{ true: colors.primary, false: '#C3C8D6' }}
                thumbColor="#fff"
                activeThumbColor="#fff"
                accessibilityLabel="Dark mode"
              />
            }
          />
        </Card>

        <Card style={s.signOut}>
          <MenuRow first danger icon={LogOut} title="Sign out" onPress={handleLogout} />
        </Card>
      </ScrollView>
    </View>
  )
}

const s = StyleSheet.create({
  identity:   { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16 },
  avatar:     { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 20, fontWeight: '700', color: colors.onDark },
  name:       { fontSize: 18, lineHeight: 24, fontWeight: '700', color: colors.text },
  kycLine:    { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  kycText:    { fontSize: 14, fontWeight: '600' },
  kycCard:    { marginTop: 12, paddingVertical: 16 },
  kycTitle:   { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 4 },
  kycBtn:     { marginTop: 14 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginTop: 16 },
  edit:       { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 4 },
  form:       { paddingTop: 16 },
  section:    { marginTop: 28, marginBottom: 10 },
  signOut:    { marginTop: 20 },
})
