import { useEffect, useState } from 'react'
import { TextInput, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import PadPage, { PadButton, PadLink, pad } from '../components/PadPage'
import { colors } from '../theme/colors'

// Opened from the phone page for a number without an account. The code is already on its way.
export default function RegisterScreen() {
  const navigation = useNavigation()
  const params = useRoute().params || {}
  const [fullName, setFullName] = useState('')
  const [error, setError] = useState('')

  useEffect(() => { if (!params.phone_number) navigation.navigate('Login') }, [navigation, params.phone_number])

  const next = () => {
    if (!fullName.trim()) return setError('Enter your full name')
    navigation.navigate('VerifyOTP', { ...params, full_name: fullName.trim() })
  }

  return (
    <PadPage
      title="What is your name?"
      sub={`${params.phone_number} is new to Kalipeh. We sent it a 6-digit code for the next step.`}
      error={error}
      onBack={() => navigation.navigate('Login')}
      below={(
        <>
          <PadButton title="Continue" onPress={next} disabled={!fullName.trim()} />
          <PadLink title="Change my number" onPress={() => navigation.navigate('Login')} />
        </>
      )}
    >
      <View style={pad.box}>
        <TextInput
          style={pad.text}
          placeholder="Full name"
          placeholderTextColor={colors.onDarkSoft}
          selectionColor={colors.onDark}
          accessibilityLabel="Full name"
          value={fullName}
          onChangeText={v => { setFullName(v); setError('') }}
          autoCapitalize="words"
          autoComplete="name"
          returnKeyType="done"
          onSubmitEditing={next}
          autoFocus
        />
      </View>
    </PadPage>
  )
}
