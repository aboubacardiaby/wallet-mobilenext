import { useAuth } from '../context/AuthContext'
import { countryOfPhone } from '../utils/phone'
import COUNTRIES from '../data/countries'

// The currency of the account. It was set from the country of the phone number at registration;
// the number itself is the fallback for an account without one.
export default function useHomeCurrency() {
  const { user } = useAuth()
  return user?.home_currency || countryOfPhone(user?.phone_number || '', COUNTRIES)?.currency || 'USD'
}
