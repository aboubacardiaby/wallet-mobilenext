import { useState, useEffect, useCallback } from 'react'
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import Toast from 'react-native-toast-message'
import { ArrowUpDown, RefreshCw, Search, TrendingDown, TrendingUp } from 'lucide-react-native'
import api from '../api/client'
import Spinner from '../components/Spinner'
import PickerModal from '../components/PickerModal'
import { Card, Field, Header, SectionTitle, ui } from '../components/ui'
import { colors } from '../theme/colors'

const TABLE_CURRENCIES = [
  { code: 'EUR', name: 'Euro',            flag: '🇪🇺' },
  { code: 'USD', name: 'US Dollar',       flag: '🇺🇸' },
  { code: 'GBP', name: 'British Pound',   flag: '🇬🇧' },
  { code: 'XAF', name: 'CFA Franc BEAC',  flag: '🌍' },
  { code: 'MAD', name: 'Moroccan Dirham', flag: '🇲🇦' },
  { code: 'NGN', name: 'Nigerian Naira',  flag: '🇳🇬' },
  { code: 'GHS', name: 'Ghanaian Cedi',   flag: '🇬🇭' },
  { code: 'KES', name: 'Kenyan Shilling', flag: '🇰🇪' },
  { code: 'ZAR', name: 'S. African Rand', flag: '🇿🇦' },
  { code: 'CAD', name: 'Canadian Dollar', flag: '🇨🇦' },
  { code: 'CHF', name: 'Swiss Franc',     flag: '🇨🇭' },
  { code: 'AED', name: 'UAE Dirham',      flag: '🇦🇪' },
  { code: 'SAR', name: 'Saudi Riyal',     flag: '🇸🇦' },
  { code: 'CNY', name: 'Chinese Yuan',    flag: '🇨🇳' },
  { code: 'INR', name: 'Indian Rupee',    flag: '🇮🇳' },
  { code: 'BRL', name: 'Brazilian Real',  flag: '🇧🇷' },
  { code: 'JPY', name: 'Japanese Yen',    flag: '🇯🇵' },
]

const ALL_CURRENCIES = [{ code: 'XOF', name: 'West African CFA', flag: '🌍' }, ...TABLE_CURRENCIES]

function fmt(n) {
  if (n == null) return '—'
  if (n >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 2 })
  if (n >= 1) return n.toLocaleString(undefined, { maximumFractionDigits: 4 })
  return n.toFixed(6)
}

function timeAgo(ts) {
  if (!ts) return ''
  const secs = Math.round(Date.now() / 1000 - ts)
  if (secs < 60) return `${secs}s ago`
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`
  return `${Math.floor(secs / 3600)}h ago`
}

export default function ExchangeScreen() {
  const [rates, setRates] = useState({})
  const [prevRates, setPrevRates] = useState({})
  const [fetchedAt, setFetchedAt] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')
  const [fromCcy, setFromCcy] = useState('XOF')
  const [toCcy, setToCcy] = useState('EUR')
  const [fromAmt, setFromAmt] = useState('10000')
  const [toAmt, setToAmt] = useState('')
  const [converting, setConverting] = useState(false)

  const loadRates = useCallback(async (silent = false) => {
    if (!silent) setLoading(true); else setRefreshing(true)
    try {
      const { data } = await api.get('exchange/rates?base=XOF&popular_only=true')
      setPrevRates(rates)
      setRates(data.rates)
      setFetchedAt(data.fetched_at)
    } catch {
      if (!silent) Toast.show({ type: 'error', text1: 'Could not load exchange rates' })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => { loadRates() }, [loadRates])

  const convert = useCallback(async (amount, from, to) => {
    if (!amount || isNaN(parseFloat(amount))) { setToAmt(''); return }
    setConverting(true)
    try {
      const { data } = await api.get(`/exchange/convert?from=${from}&to=${to}&amount=${parseFloat(amount)}`)
      setToAmt(fmt(data.result))
    } catch { setToAmt('error') }
    finally { setConverting(false) }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => convert(fromAmt, fromCcy, toCcy), 400)
    return () => clearTimeout(t)
  }, [fromAmt, fromCcy, toCcy, convert])

  // The converted amount as a number; NaN while empty or after a failed request.
  const toValue = parseFloat(toAmt.replace(/,/g, ''))
  const fromValue = parseFloat(fromAmt.replace(/,/g, ''))

  const swap = () => {
    setFromCcy(toCcy)
    setToCcy(fromCcy)
    if (!isNaN(toValue)) setFromAmt(String(toValue))
  }

  const filtered = TABLE_CURRENCIES.filter(c =>
    !search || c.code.toLowerCase().includes(search.toLowerCase()) ||
    c.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <View style={ui.page}>
      <Header
        title="Exchange rates"
        back={false}
        right={
          <TouchableOpacity
            style={s.refresh}
            onPress={() => loadRates(true)}
            disabled={refreshing}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Refresh rates"
          >
            {refreshing
              ? <ActivityIndicator size="small" color={colors.onDark} />
              : <RefreshCw size={20} color={colors.onDark} />}
          </TouchableOpacity>
        }
      />
      <ScrollView
        contentContainerStyle={[ui.column, s.content]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadRates(true)} tintColor={colors.primary} />}
      >
        <Card style={s.converter}>
          <View style={s.line}>
            <CurrencyPicker label="Change from" value={fromCcy} onChange={setFromCcy} exclude={toCcy} />
            <Field
              style={s.amountField}
              inputStyle={s.amountInput}
              value={fromAmt}
              onChangeText={setFromAmt}
              keyboardType="numeric"
              placeholder="0"
              accessibilityLabel="Amount"
            />
          </View>

          <TouchableOpacity style={s.swap} onPress={swap} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Swap currencies">
            <ArrowUpDown size={20} color={colors.primary} />
          </TouchableOpacity>

          <View style={s.line}>
            <CurrencyPicker label="Change to" value={toCcy} onChange={setToCcy} exclude={fromCcy} />
            <View style={s.result}>
              {converting
                ? <Spinner size="sm" />
                : <Text style={s.resultText} numberOfLines={1} adjustsFontSizeToFit>{toAmt === 'error' ? 'Not available' : toAmt || '—'}</Text>}
            </View>
          </View>

          {toValue > 0 && fromValue > 0 ? (
            <Text style={[ui.hint, s.rateHint]}>1 {fromCcy} = {fmt(toValue / fromValue)} {toCcy}</Text>
          ) : null}
        </Card>

        <SectionTitle right={fetchedAt ? <Text style={ui.hint}>Updated {timeAgo(fetchedAt)}</Text> : null}>
          Value of 1 XOF
        </SectionTitle>
        <Field
          placeholder="Search currency"
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
          left={<Search size={18} color={colors.textSoft} />}
          style={s.search}
        />

        {loading ? (
          <View style={s.loading}><Spinner /></View>
        ) : filtered.length === 0 ? (
          <Text style={[ui.body, s.none]}>No currency found</Text>
        ) : (
          <Card>
            {filtered.map((c, i) => {
              const rate = rates[c.code]
              const prev = prevRates[c.code]
              const change = prev != null ? rate - prev : 0
              const Direction = change > 0 ? TrendingUp : change < 0 ? TrendingDown : null
              return (
                <View key={c.code} style={[s.rateRow, i > 0 && ui.line]}>
                  <Text style={s.flag}>{c.flag}</Text>
                  <View style={ui.flex}>
                    <Text style={s.code}>{c.code}</Text>
                    <Text style={ui.hint} numberOfLines={1}>{c.name}</Text>
                  </View>
                  <View style={s.rateRight}>
                    <View style={s.rateValueRow}>
                      {Direction && <Direction size={14} color={change > 0 ? colors.good : colors.bad} />}
                      <Text style={s.rateValue}>{rate !== undefined ? fmt(rate) : '—'}</Text>
                    </View>
                    {rate ? <Text style={ui.hint}>1 {c.code} = {fmt(1 / rate)} XOF</Text> : null}
                  </View>
                </View>
              )
            })}
          </Card>
        )}
        <Text style={[ui.hint, s.disclaimer]}>Rates are indicative · Source: exchangerate-api.com</Text>
      </ScrollView>
    </View>
  )
}

function CurrencyPicker({ label, value, onChange, exclude }) {
  return (
    <View style={s.picker}>
      <PickerModal
        value={value}
        onChange={c => onChange(c.code)}
        options={ALL_CURRENCIES.filter(c => c.code !== exclude)}
        placeholder={label}
        labelField="code"
        subField="name"
        renderLeading={c => <Text style={s.pickerFlag}>{c.flag}</Text>}
      />
    </View>
  )
}

const s = StyleSheet.create({
  refresh:      { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  content:      { paddingTop: 20, paddingBottom: 32 },
  converter:    { paddingVertical: 16 },
  line:         { flexDirection: 'row', alignItems: 'center', gap: 10 },
  picker:       { width: 128 },
  pickerFlag:   { fontSize: 18 },
  amountField:  { flex: 1, minWidth: 0, marginBottom: 0 },
  amountInput:  { fontSize: 20, fontWeight: '700', textAlign: 'right' },
  swap:         { width: 44, height: 44, borderRadius: 22, alignSelf: 'center', marginVertical: 8, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  result:       { flex: 1, minWidth: 0, minHeight: 50, paddingHorizontal: 14, alignItems: 'flex-end', justifyContent: 'center' },
  resultText:   { fontSize: 20, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  rateHint:     { textAlign: 'center', marginTop: 12 },
  search:       { marginBottom: 12 },
  loading:      { paddingVertical: 40, alignItems: 'center' },
  none:         { textAlign: 'center', paddingVertical: 24 },
  rateRow:      { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  flag:         { fontSize: 20, width: 28, textAlign: 'center' },
  code:         { fontSize: 15, fontWeight: '600', color: colors.text },
  rateRight:    { alignItems: 'flex-end' },
  rateValueRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rateValue:    { fontSize: 15, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  disclaimer:   { textAlign: 'center', marginTop: 16 },
})
