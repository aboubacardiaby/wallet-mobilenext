import { useState, useRef, useEffect, useCallback } from 'react'
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { ChevronDown, ChevronUp, MessageSquare } from 'lucide-react-native'
import api from '../api/client'
import { AuthPage, Button, Card, noOutline, ui } from '../components/ui'
import { colors } from '../theme/colors'

const RESEND_COOLDOWN = 60
const CODE_TTL = 300

function maskPhone(phone) {
  if (!phone || phone.length <= 8) return phone
  const prefix = phone.slice(0, -5)
  return `${prefix} •••• ${phone.slice(-4)}`
}

function fmtSeconds(total) {
  const m = Math.floor(total / 60).toString().padStart(2, '0')
  const s = (total % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

export default function VerifyOTPScreen() {
  const navigation = useNavigation()
  const route = useRoute()
  const params = route.params || {}
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN)
  const [expiry, setExpiry] = useState(CODE_TTL)
  const [showHelp, setShowHelp] = useState(false)
  const inputs = useRef([])
  const timerRef = useRef(null)
  const expiryRef = useRef(null)

  const startCooldown = useCallback(() => {
    setCooldown(RESEND_COOLDOWN)
    clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setCooldown(prev => {
        if (prev <= 1) { clearInterval(timerRef.current); return 0 }
        return prev - 1
      })
    }, 1000)
  }, [])

  const startExpiry = useCallback(() => {
    setExpiry(CODE_TTL)
    clearInterval(expiryRef.current)
    expiryRef.current = setInterval(() => {
      setExpiry(prev => {
        if (prev <= 1) { clearInterval(expiryRef.current); return 0 }
        return prev - 1
      })
    }, 1000)
  }, [])

  useEffect(() => {
    if (!params.phone_number) return navigation.navigate('Register')
    setTimeout(() => inputs.current[0]?.focus(), 300)
    startCooldown()
    startExpiry()
    return () => {
      clearInterval(timerRef.current)
      clearInterval(expiryRef.current)
    }
  }, [startCooldown, startExpiry])

  const handleDigit = (i, val) => {
    if (!/^\d?$/.test(val)) return
    const next = [...digits]
    next[i] = val
    setDigits(next)
    if (val && i < 5) {
      inputs.current[i + 1]?.focus()
    } else if (val && i === 5) {
      inputs.current[5]?.blur()
      submit(next.join(''))
    }
  }

  const handleKey = (i, e) => {
    if (e.nativeEvent.key === 'Backspace' && !digits[i] && i > 0) {
      inputs.current[i - 1]?.focus()
    }
  }

  const submit = async (overrideCode) => {
    const code = overrideCode ?? digits.join('')
    if (expiry <= 0) return Toast.show({ type: 'error', text1: 'Code has expired. Resend for a new one.' })
    if (code.length < 6) return Toast.show({ type: 'error', text1: 'Enter the 6-digit code' })
    setLoading(true)
    try {
      const { data } = await api.post('auth/verify-otp', {
        phone_number: params.phone_number,
        code,
        user_type:     params.user_type     || 'receiver',
        home_currency: params.home_currency || 'USD',
        full_name:     params.full_name     || '',
        home_country:  params.home_country  || '',
      })
      Toast.show({ type: 'success', text1: 'Account created! Set your PIN.' })
      navigation.navigate('SetPIN', {
        token: data.token,
        user: {
          id: data.user_id,
          phone_number: params.phone_number,
          full_name:     params.full_name     || '',
          user_type:     params.user_type     || 'receiver',
          home_country:  params.home_country  || '',
          home_currency: params.home_currency || '',
        },
      })
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Invalid OTP' })
    } finally {
      setLoading(false)
    }
  }

  const resend = async () => {
    if (cooldown > 0 || resending) return
    setResending(true)
    setDigits(['', '', '', '', '', ''])
    try {
      await api.post('auth/register', {
        phone_number: params.phone_number,
        country_code: params.country_code || '',
        full_name:    params.full_name    || '',
      })
      Toast.show({ type: 'success', text1: 'New code sent!' })
      startCooldown()
      startExpiry()
      setTimeout(() => inputs.current[0]?.focus(), 300)
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Could not resend code' })
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthPage icon={MessageSquare} title="Enter your code" sub={`We sent 6 digits to ${maskPhone(params.phone_number)}`}>
      <View style={s.boxes}>
        {digits.map((d, i) => (
          <TextInput
            key={i}
            ref={el => inputs.current[i] = el}
            style={[s.box, d ? s.boxFilled : null, expiry <= 0 && s.boxExpired]}
            value={d}
            onChangeText={v => handleDigit(i, v)}
            onKeyPress={e => handleKey(i, e)}
            keyboardType="number-pad"
            maxLength={1}
            textAlign="center"
            selectTextOnFocus
            editable={expiry > 0}
            accessibilityLabel={`Digit ${i + 1} of 6`}
          />
        ))}
      </View>
      <Text style={[ui.hint, s.expiry, expiry <= 0 && { color: colors.bad }]}>
        {expiry > 0 ? `Code expires in ${fmtSeconds(expiry)}` : 'Code expired. Resend for a new one.'}
      </Text>

      <Button title="Verify" onPress={() => submit()} loading={loading} disabled={expiry <= 0} />
      <Button
        title={cooldown > 0 ? `Send a new code in ${cooldown}s` : 'Send a new code'}
        kind="text"
        onPress={resend}
        loading={resending}
        disabled={cooldown > 0}
        style={s.resend}
      />

      <TouchableOpacity
        style={s.help}
        onPress={() => setShowHelp(v => !v)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityState={{ expanded: showHelp }}
      >
        <Text style={ui.link}>Didn't receive the code?</Text>
        {showHelp ? <ChevronUp size={18} color={colors.primary} /> : <ChevronDown size={18} color={colors.primary} />}
      </TouchableOpacity>

      {showHelp && (
        <Card style={s.helpCard}>
          <Text style={ui.body}>Make sure your phone has signal and can receive SMS.</Text>
          <Text style={ui.body}>Double-check that the number {maskPhone(params.phone_number)} is correct.</Text>
          <Text style={ui.body}>Wait a few seconds. Some carriers can delay messages.</Text>
          <Text style={ui.body}>Still nothing? Send a new code or contact support.</Text>
          <Button title="Change my number" kind="secondary" onPress={() => navigation.goBack()} />
        </Card>
      )}
    </AuthPage>
  )
}

const s = StyleSheet.create({
  boxes:      { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  box:        { flex: 1, minWidth: 0, maxWidth: 54, height: 58, borderWidth: 1.5, borderColor: colors.line, borderRadius: 16, fontSize: 24, fontWeight: '700', color: colors.text, backgroundColor: colors.card, ...noOutline },
  boxFilled:  { borderColor: colors.primary },
  boxExpired: { borderColor: colors.bad },
  expiry:     { textAlign: 'center', marginTop: 14, marginBottom: 24 },
  resend:     { marginTop: 4 },
  help:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44 },
  helpCard:   { gap: 10, paddingVertical: 16, marginTop: 8 },
})
