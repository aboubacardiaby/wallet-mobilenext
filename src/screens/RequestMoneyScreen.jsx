import { useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import AmountPage from '../components/AmountPage'
import useHomeCurrency from '../hooks/useHomeCurrency'
import useWalletBalance from '../hooks/useWalletBalance'
import useCountries from '../hooks/useCountries'
import useRecipients from '../hooks/useRecipients'
import { countryOfPhone, localPart, ownNumber, phoneError } from '../utils/phone'

export default function RequestMoneyScreen() {
  const navigation = useNavigation()
  const { user } = useAuth()
  const homeCurrency = useHomeCurrency()
  const { wallet } = useWalletBalance()
  const currency = wallet?.currency || homeCurrency // the request is paid into the wallet
  const { countries } = useCountries()
  const { recipients } = useRecipients()
  const [picked, setPicked] = useState(null)
  const country = picked || countryOfPhone(user?.phone_number || '', countries) || countries.find(c => c.code === 'GM') || countries[0]
  const [fromPhone, setFromPhone] = useState('')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)

  // A saved or pasted number brings its own country.
  const onPhone = (phone) => {
    setFromPhone(phone)
    if (phone.startsWith('+') && !phone.startsWith(country.dial)) setPicked(countryOfPhone(phone, countries) || picked)
  }

  const submit = async () => {
    if (!fromPhone) return Toast.show({ type: 'error', text1: 'Enter phone number' })
    if (!amount) return Toast.show({ type: 'error', text1: 'Enter an amount' })
    setLoading(true)
    try {
      await api.post('transfer/request', {
        from_phone: fromPhone, amount: parseFloat(amount), description,
      })
      Toast.show({ type: 'success', text1: 'Request sent!' })
      navigation.navigate('Main')
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Request failed' })
    } finally { setLoading(false) }
  }

  return (
    <AmountPage
      title="Request money"
      amount={amount}
      onChange={setAmount}
      currency={currency}
      who={{
        label: 'Request from',
        problem: ownNumber(fromPhone, user?.phone_number),
        phone: fromPhone,
        onPhone,
        country,
        onCountry: setPicked,
        countries,
        people: recipients,
        check: () => !fromPhone ? 'Enter a phone number'
          : fromPhone.startsWith(country.dial) ? phoneError(localPart(fromPhone, country), country) : '',
      }}
      note={description}
      onNote={setDescription}
      button="Send request"
      busy={loading}
      onNext={submit}
      onBack={() => navigation.goBack()}
    />
  )
}
