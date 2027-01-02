import { useEffect } from 'react'
import api from '../api/client'
import useRemembered from './useRemembered'

// Where cash pickup and Wave work: { cash_countries, wave_country, wave_notice }. Null until the first answer,
// and then every way can be tried: the server checks it again.
export default function useTransferWays() {
  const [ways, setWays] = useRemembered('transferWays', null)
  useEffect(() => {
    api.get('transfer/ways').then(({ data }) => setWays(data)).catch(() => {})
  }, [setWays])
  return ways
}
