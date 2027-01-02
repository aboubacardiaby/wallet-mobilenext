import { useState } from 'react'
import { Alert, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import api from '../api/client'
import { Button, Card, SectionTitle, ui } from './ui'
import { useAuth } from '../context/AuthContext'
import COUNTRIES from '../data/countries'
import { qrPayment } from '../utils/qrPayment'
import { colors } from '../theme/colors'

// Waiting money requests, with the buttons to answer them.
export default function MoneyRequests({ requests, onChange }) {
  const navigation = useNavigation()
  const { user } = useAuth()
  const [busy, setBusy] = useState(null)
  if (!requests.length) return null

  const pay = (r) => {
    const { error, params, note } = qrPayment(
      { recipient: { phone_number: r.phone_number }, amount: r.amount, currency: r.currency },
      { ...user, home_currency: r.payer_currency },
      COUNTRIES,
    )
    if (error) return Toast.show({ type: 'error', text1: error })
    if (note) Toast.show({ type: 'info', text1: note })
    navigation.navigate('SendMoney', { ...params, request_id: r.id })
  }

  const close = async (r) => {
    setBusy(r.id)
    try {
      await api.post(`transfer/request/${r.id}/close`)
      Toast.show({ type: 'success', text1: r.direction === 'in' ? 'Request declined' : 'Request cancelled' })
    } catch (err) {
      const detail = err.response?.data?.detail
      Toast.show({ type: 'error', text1: typeof detail === 'string' ? detail : 'Check your internet, then try again' })
    } finally {
      setBusy(null)
      onChange()
    }
  }

  const decline = (r) => Alert.alert('Decline this request?', `${r.name || r.phone_number} will be told.`, [
    { text: 'Keep', style: 'cancel' },
    { text: 'Decline', style: 'destructive', onPress: () => close(r) },
  ])

  return (
    <View style={s.wrap}>
      <SectionTitle first>Money requests</SectionTitle>
      <View style={s.list}>
        {requests.map(r => {
          const incoming = r.direction === 'in'
          const who = r.name || r.phone_number
          return (
            <Card key={r.id} style={s.card}>
              <Text style={ui.body}>{incoming ? `${who} asks you for` : `You asked ${who} for`}</Text>
              <Text style={s.amount} numberOfLines={1} adjustsFontSizeToFit>
                {Number(r.amount).toLocaleString(undefined, { maximumFractionDigits: 2 })} {r.currency}
              </Text>
              {r.name ? <Text style={ui.hint}>{r.phone_number}</Text> : null}
              {r.description ? <Text style={[ui.hint, s.note]}>{r.description}</Text> : null}
              <View style={s.buttons}>
                {incoming
                  ? (
                    <>
                      <Button title="Decline" kind="secondary" onPress={() => decline(r)} loading={busy === r.id} style={ui.flex} />
                      <Button title="Pay" onPress={() => pay(r)} disabled={busy === r.id} style={ui.flex} />
                    </>
                  )
                  : <Button title="Cancel request" kind="secondary" onPress={() => close(r)} loading={busy === r.id} style={ui.flex} />}
              </View>
            </Card>
          )
        })}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  wrap:    { marginBottom: 16 },
  list:    { gap: 12 },
  card:    { paddingTop: 4, paddingBottom: 12 },
  amount:  { marginVertical: 4, fontSize: 24, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  note:    { marginTop: 4 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 16 },
})
