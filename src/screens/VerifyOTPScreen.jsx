import { useState, useRef, useEffect, useCallback } from 'react'
import { Alert, Platform, StyleSheet, Text, TextInput, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import api from '../api/client'
import PadPage, { PadLink, pad, padInput } from '../components/PadPage'
import { colors } from '../theme/colors'

const RESEND_COOLDOWN = 60
const CODE_TTL = 300
const LENGTH = 6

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
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN)
  const [expiry, setExpiry] = useState(CODE_TTL)
  const timerRef = useRef(null)
  const expiryRef = useRef(null)

  const startCooldown = useCallback((used = 0) => {
    setCooldown(Math.max(0, RESEND_COOLDOWN - used))
    clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setCooldown(prev => {
        if (prev <= 1) { clearInterval(timerRef.current); return 0 }
        return prev - 1
      })
    }, 1000)
  }, [])

  const startExpiry = useCallback((used = 0) => {
    setExpiry(Math.max(0, CODE_TTL - used))
    clearInterval(expiryRef.current)
    expiryRef.current = setInterval(() => {
      setExpiry(prev => {
        if (prev <= 1) { clearInterval(expiryRef.current); return 0 }
        return prev - 1
      })
    }, 1000)
  }, [])

  useEffect(() => {
    if (!params.phone_number) return navigation.navigate('Login')
    // The code left when the number was entered, one page earlier.
    const used = params.sent_at ? Math.round((Date.now() - params.sent_at) / 1000) : 0
    startCooldown(used)
    startExpiry(used)
    return () => {
      clearInterval(timerRef.current)
      clearInterval(expiryRef.current)
    }
  }, [startCooldown, startExpiry])

  useEffect(() => {
    if (code.length === LENGTH) submit()
    // Only a new code may send it, not a redraw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])

  const submit = async () => {
    setLoading(true)
    setError('')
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
      const detail = err.response?.data?.detail
      setError(!err.response ? 'Could not connect. Check your internet and try again.' : typeof detail === 'string' ? detail : 'This code is not right')
      setCode('')
    } finally {
      setLoading(false)
    }
  }

  const resend = async () => {
    if (cooldown > 0 || resending) return
    setResending(true)
    setCode('')
    setError('')
    try {
      await api.post('auth/register', {
        phone_number: params.phone_number,
        country_code: params.country_code || '',
        full_name:    params.full_name    || '',
      })
      Toast.show({ type: 'success', text1: 'New code sent!' })
      startCooldown()
      startExpiry()
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Could not resend code' })
    } finally {
      setResending(false)
    }
  }

  const showHelp = () => Alert.alert(
    "Didn't receive the code?",
    `Check that ${maskPhone(params.phone_number)} is correct and that your phone has signal. Some messages take a little longer. Still nothing? Send a new code or contact support.`,
    [
      { text: 'Change my number', onPress: () => navigation.navigate('Login') },
      { text: 'OK', style: 'cancel' },
    ],
  )

  const expired = expiry <= 0
  const type = (next) => { if (!expired && !loading) { setError(''); setCode(next) } }

  return (
    <PadPage
      title="Enter your code"
      sub={`We sent 6 digits to ${maskPhone(params.phone_number)}`}
      error={expired ? 'The code expired. Send a new one.' : error}
      busy={loading || resending}
      onBack={() => navigation.goBack()}
      onKey={key => type(key === 'back' ? code.slice(0, -1) : (code + key).slice(0, LENGTH))}
      below={(
        <>
          <PadLink title={cooldown > 0 ? `Send a new code in ${cooldown}s` : 'Send a new code'} onPress={resend} disabled={cooldown > 0 || resending} />
          <PadLink title="Didn't receive the code?" onPress={showHelp} />
        </>
      )}
    >
      <View style={s.boxes}>
        {Array.from({ length: LENGTH }, (_, i) => (
          <View key={i} style={[s.box, i === code.length && !expired && s.boxNext]}>
            <Text style={s.digit}>{code[i] || ''}</Text>
          </View>
        ))}
        <TextInput
          {...padInput}
          style={pad.hidden}
          value={code}
          onChangeText={v => type(v.replace(/\D/g, '').slice(0, LENGTH))}
          autoComplete={Platform.OS === 'web' ? 'one-time-code' : 'sms-otp'}
          textContentType="oneTimeCode"
          caretHidden
          autoFocus
          accessibilityLabel={`Code, ${code.length} of ${LENGTH} digits entered`}
        />
      </View>
      {!expired && <Text style={s.expiry}>Code expires in {fmtSeconds(expiry)}</Text>}
    </PadPage>
  )
}

const s = StyleSheet.create({
  boxes:   { flexDirection: 'row', gap: 8, height: 58 },
  box:     { width: 42, height: 58, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  boxNext: { borderWidth: 2, borderColor: colors.onDark },
  digit:   { fontSize: 24, fontWeight: '700', color: colors.onDark, fontVariant: ['tabular-nums'] },
  expiry:  { marginTop: 12, fontSize: 14, color: colors.onDarkSoft, fontVariant: ['tabular-nums'] },
})
