import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { Info } from 'lucide-react-native'
import { Haptics } from '../utils/haptics'
import { inviteFriend } from '../utils/invite'
import api from '../api/client'
import PickerModal from '../components/PickerModal'
import { Button, Card, Field, Page, Row, Segmented, ui } from '../components/ui'
import useCountries from '../hooks/useCountries'
import { colors } from '../theme/colors'

const PAYOUT_METHODS = [
  { id: 'wallet', label: 'Kalipeh Wallet', sub: 'USDC digital dollars' },
  { id: 'wave',   label: 'Wave Mobile Money', sub: 'Local currency wallet' },
  { id: 'cash',   label: 'Cash Pickup',     sub: 'Agent collection point' },
]

const METHOD_TOOLTIPS = {
  wallet: 'Recipient needs a Kalipeh wallet to receive USDC. If they do not have one, use Wave or Cash Pickup.',
  wave:   'Money is sent to a Wave mobile money wallet in the recipient\'s local currency.',
  cash:   'Recipient picks up cash at a nearby agent after receiving an SMS code.',
}

export default function AddRecipientScreen() {
  const navigation = useNavigation()
  const route = useRoute()

  const { countries } = useCountries()
  const initialCountry =
    countries.find(c => c.name === route.params?.country_name) ||
    countries.find(c => c.code === 'GM') || countries[0]

  const initialMethod =
    PAYOUT_METHODS.find(m => m.id === route.params?.delivery) || PAYOUT_METHODS[0]

  const walletOnly = route.params?.delivery === 'wallet'
  const isWave     = !walletOnly

  const [country, setCountry]           = useState(initialCountry)
  const [method, setMethod]             = useState(initialMethod)
  const [phone, setPhone]               = useState(route.params?.to_phone || '')
  const [phoneConfirm, setPhoneConfirm] = useState('')
  const [fullName, setFullName]         = useState('')
  const [saving, setSaving]             = useState(false)

  const payoutCurrency = method.id === 'wallet' ? 'USDC' : country.currency

  const save = async () => {
    if (isWave && !fullName.trim()) {
      Haptics.error()
      return Toast.show({ type: 'error', text1: 'Enter recipient full name' })
    }
    if (!phone.trim()) {
      Haptics.error()
      return Toast.show({ type: 'error', text1: 'Enter a mobile number' })
    }
    if (isWave && phone !== phoneConfirm) {
      Haptics.error()
      return Toast.show({ type: 'error', text1: 'Mobile numbers do not match' })
    }

    setSaving(true)
    try {
      let p = phone.replace(/[\s\-().]/g, '')
      if (!p.startsWith('+')) p = country.dial + p.replace(/^0+/, '')
      await api.post('user/recipients', {
        phone_number:  p,
        full_name:     fullName || p,
        country_code:  country.code,
        country_name:  country.name,
        payout_method: method.id,
      })
      Haptics.success()
      Toast.show({ type: 'success', text1: 'Recipient saved!' })
      navigation.navigate('SendMoney', {
        to_phone:     p,
        country_name: country.name,
        delivery:     method.id,
      })
    } catch (err) {
      Haptics.error()
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Failed to save recipient' })
    } finally {
      setSaving(false)
    }
  }

  const numbersDiffer = phoneConfirm.length >= phone.length && phoneConfirm.length > 0 && phone !== phoneConfirm

  return (
    <Page title="Add recipient">
      <Text style={ui.label}>Country</Text>
      <PickerModal
        value={country.name}
        onChange={setCountry}
        options={countries}
        placeholder="Select country"
        keyField="name"
        labelField="name"
        subField="currency"
        renderLeading={c => <Text style={s.flag}>{c.flag}</Text>}
      />

      <Text style={[ui.label, s.gap]}>How they get it</Text>
      {walletOnly ? (
        <Card>
          <Row first label="Method" value={method.label} />
          <Row label="They get" value={payoutCurrency} sub="Digital dollars, stable value" />
        </Card>
      ) : (
        <Segmented
          options={[{ id: 'wallet', label: 'Wallet' }, { id: 'wave', label: 'Wave' }, { id: 'cash', label: 'Cash Pickup' }]}
          value={method.id}
          onChange={id => setMethod(PAYOUT_METHODS.find(m => m.id === id))}
        />
      )}
      <Text style={[ui.hint, walletOnly ? s.tipWallet : s.tip]}>{METHOD_TOOLTIPS[method.id]}</Text>

      {isWave && (
        <Field label="Full name" placeholder="As on their ID" value={fullName} onChangeText={setFullName} />
      )}
      <Field
        label="Mobile number"
        placeholder={`${country.dial} …`}
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
      />
      {isWave && (
        <Field
          label="Type the number again"
          placeholder={`${country.dial} …`}
          keyboardType="phone-pad"
          value={phoneConfirm}
          onChangeText={setPhoneConfirm}
          error={numbersDiffer ? "Numbers don't match" : null}
          hint={phoneConfirm && phone === phoneConfirm ? 'Numbers match' : null}
        />
      )}

      <View style={s.note}>
        <Info size={18} color={colors.textSoft} />
        <Text style={[ui.hint, ui.flex]}>
          {walletOnly
            ? "USDC transfers can't be undone. Make sure you know this recipient and double-check all details. If you feel coerced or something seems off, don't send."
            : "The recipient's name must match their ID. Their phone number must be correct so they receive the pickup SMS code. Transfers to incorrect numbers may not be refundable."}
        </Text>
      </View>

      <Button title="Save recipient" onPress={save} loading={saving} />
      <Button title="Invite them to Kalipeh Wallet" kind="text" onPress={inviteFriend} style={s.invite} />
    </Page>
  )
}

const s = StyleSheet.create({
  flag:      { fontSize: 20, width: 28, textAlign: 'center' },
  gap:       { marginTop: 20 },
  tip:       { marginTop: -8, marginBottom: 20 },
  tipWallet: { marginTop: 10, marginBottom: 20 },
  note:      { flexDirection: 'row', gap: 10, marginTop: 4, marginBottom: 20 },
  invite:    { marginTop: 8 },
})
