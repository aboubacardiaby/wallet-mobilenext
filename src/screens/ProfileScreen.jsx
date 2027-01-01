import { useState, useEffect } from 'react'
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { Clock, CreditCard, HelpCircle, LogOut, Pencil, QrCode, ShieldAlert, ShieldCheck, Users } from 'lucide-react-native'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import Avatar from '../components/Avatar'
import { Button, Card, Field, Header, MenuRow, Row, SectionTitle, SheetHeader, SwitchRow, ui } from '../components/ui'
import useHomeCurrency from '../hooks/useHomeCurrency'
import { openHelp } from '../utils/help'
import { popups, setPopups } from '../utils/popups'
import { countryOfPhone } from '../utils/phone'
import COUNTRIES from '../data/countries'
import { CURRENCY_NAMES } from '../data/currencyNames'
import { colors } from '../theme/colors'
import { expo } from '../../app.json'

const KYC_CONFIG = {
  verified:     { Icon: ShieldCheck, label: 'Verified',      color: colors.good },
  not_started:  { Icon: ShieldAlert, label: 'Not started',   color: colors.warn, title: 'Verify your identity', sub: 'Verify your identity to send higher amounts.', cta: 'Start' },
  pending:      { Icon: ShieldAlert, label: 'Not verified',  color: colors.warn, title: 'Verify your identity', sub: 'Send your ID, then you can send money.', cta: 'Start' },
  under_review: { Icon: Clock,       label: 'Under review',  color: colors.warn, title: 'We are checking your documents', sub: 'We will tell you when it is done.' },
  rejected:     { Icon: ShieldAlert, label: 'Action needed', color: colors.bad,  title: 'Verification failed', sub: 'Your submission was rejected. Please try again.', cta: 'Try again' },
}

export default function ProfileScreen() {
  const navigation = useNavigation()
  const insets = useSafeAreaInsets()
  const { user, logout, refreshProfile } = useAuth()
  const currency = useHomeCurrency()
  const [editing, setEditing] = useState(false)
  const [popupsOn, setPopupsOn] = useState(popups.on)

  useEffect(() => { refreshProfile() }, [refreshProfile])

  const changePopups = (on) => {
    setPopupsOn(on)
    setPopups(on)
  }

  const handleLogout = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: logout },
    ])
  }

  const kyc = KYC_CONFIG[user?.kyc_status] || KYC_CONFIG.pending
  const KycIcon = kyc.Icon
  const country = user?.country || countryOfPhone(user?.phone_number || '', COUNTRIES)?.name

  return (
    <View style={ui.page}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <Header
          title="Profile"
          back={false}
          right={(
            <TouchableOpacity style={ui.backBtn} onPress={() => setEditing(true)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Edit profile">
              <Pencil size={20} color={colors.onDark} />
            </TouchableOpacity>
          )}
        >
          <View style={s.person}>
            <Avatar size={76} onDark />
            <Text style={s.name} numberOfLines={2}>{user?.full_name || 'Add your name'}</Text>
            <Text style={s.phone}>{user?.phone_number}</Text>
            <View style={s.badge}>
              <KycIcon size={16} color={colors.onDark} />
              <Text style={s.badgeText}>{kyc.label}</Text>
            </View>
          </View>
        </Header>

        <View style={[ui.column, s.content]}>
          {kyc.title && (
            <Card style={s.kycCard}>
              <Text style={s.kycTitle}>{kyc.title}</Text>
              <Text style={ui.body}>{kyc.sub}</Text>
              {kyc.cta && <Button title={kyc.cta} onPress={() => navigation.navigate('KYC')} style={s.kycBtn} />}
            </Card>
          )}

          <SectionTitle first>Your account</SectionTitle>
          <Card>
            <Row first label="Email" value={user?.email || 'Not added yet'} color={user?.email ? undefined : colors.textSoft} />
            <Row label="Country" value={country} />
            <Row label="Currency" value={[CURRENCY_NAMES[currency], currency].filter(Boolean).join(' · ')} />
          </Card>

          <SectionTitle>Money</SectionTitle>
          <Card>
            <MenuRow first icon={QrCode} title="My QR" sub="Let others scan to pay you" onPress={() => navigation.navigate('QR', { tab: 'receive' })} />
            <MenuRow icon={Users} title="Recipients" sub="People you send money to" onPress={() => navigation.navigate('Recipients')} />
            {user?.user_type === 'sender' && (
              <MenuRow icon={CreditCard} title="Payment methods" sub="Cards, bank and wallets" onPress={() => navigation.navigate('PaymentMethods')} />
            )}
          </Card>

          <SectionTitle>Notifications</SectionTitle>
          <Card>
            <SwitchRow
              label="Push notifications"
              sub="When money moves or your account changes"
              value={popupsOn}
              onValueChange={changePopups}
              style={s.switch}
            />
          </Card>

          <SectionTitle>Security and help</SectionTitle>
          <Card>
            <MenuRow first icon={ShieldCheck} title="Identity verification" sub={kyc.label} subColor={kyc.color} onPress={() => navigation.navigate('KYC')} />
            <MenuRow icon={HelpCircle} title="Help and support" sub="Write to our team" onPress={openHelp} />
          </Card>

          <Button title="Sign out" kind="danger" icon={LogOut} onPress={handleLogout} style={s.signOut} />
          <Text style={[ui.hint, s.version]}>Kalipeh Wallet {expo.version}</Text>
        </View>
      </ScrollView>

      <Modal visible={editing} transparent animationType="slide" onRequestClose={() => setEditing(false)}>
        <EditSheet user={user} onClose={() => setEditing(false)} refreshProfile={refreshProfile} />
      </Modal>
    </View>
  )
}

// It opens with the saved details each time, so closing it throws away what was typed.
function EditSheet({ user, onClose, refreshProfile }) {
  const insets = useSafeAreaInsets()
  const [fullName, setFullName] = useState(user?.full_name || '')
  const [email, setEmail] = useState(user?.email || '')
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  const save = async () => {
    const mail = email.trim()
    const found = {
      name: fullName.trim() ? '' : 'Enter your full name',
      email: !mail || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) ? '' : 'This email is not complete',
    }
    setErrors(found)
    if (found.name || found.email) return
    setLoading(true)
    try {
      await api.put('user/profile', { full_name: fullName.trim(), email: mail })
      await refreshProfile()
      onClose()
      Toast.show({ type: 'success', text1: 'Profile saved' })
    } catch (err) {
      const detail = err.response?.data?.detail
      setErrors({ save: !err.response ? 'Could not connect. Check your internet and try again.' : typeof detail === 'string' ? detail : 'Could not save. Try again.' })
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView style={ui.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={[ui.sheet, { paddingBottom: insets.bottom + 20 }]}>
        <SheetHeader title="Edit profile" onClose={onClose} />
        <ScrollView style={ui.sheetScroll} contentContainerStyle={s.form} keyboardShouldPersistTaps="handled">
          <Field label="Full name" value={fullName} onChangeText={setFullName} error={errors.name} autoCapitalize="words" autoComplete="name" />
          <Field
            label="Email"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
            error={errors.email}
          />
          <Field label="Phone number" value={user?.phone_number || ''} editable={false} hint="You sign in with this number, so it cannot be changed here." boxStyle={s.locked} />
          {errors.save ? <Text style={s.saveError} accessibilityLiveRegion="polite">{errors.save}</Text> : null}
          <Button title="Save" onPress={save} loading={loading} />
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  )
}

const s = StyleSheet.create({
  person:    { alignItems: 'center', paddingTop: 12, paddingBottom: 4 },
  name:      { marginTop: 12, fontSize: 22, lineHeight: 28, fontWeight: '700', color: colors.onDark, textAlign: 'center' },
  phone:     { marginTop: 2, fontSize: 15, lineHeight: 20, color: colors.onDarkSoft, fontVariant: ['tabular-nums'] },
  badge:     { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, marginTop: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.glass },
  badgeText: { fontSize: 14, fontWeight: '600', color: colors.onDark },
  content:   { paddingTop: 20 },
  kycCard:   { marginBottom: 28, paddingVertical: 16 },
  kycTitle:  { marginBottom: 4, fontSize: 16, fontWeight: '700', color: colors.text },
  kycBtn:    { marginTop: 14 },
  switch:  { marginBottom: 0 },
  signOut:   { marginTop: 28 },
  version:   { marginTop: 16, textAlign: 'center' },
  form:      { paddingTop: 8 },
  locked:    { backgroundColor: colors.primarySoft },
  saveError: { marginBottom: 12, fontSize: 14, lineHeight: 20, color: colors.bad },
})
