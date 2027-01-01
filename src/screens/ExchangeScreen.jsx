import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { ArrowUpDown, RefreshCw, Search, TrendingDown, TrendingUp } from 'lucide-react-native'
import Spinner from '../components/Spinner'
import PickerModal from '../components/PickerModal'
import { Button, Card, Field, Header, SectionTitle, ui } from '../components/ui'
import useHomeCurrency from '../hooks/useHomeCurrency'
import useRates from '../hooks/useRates'
import { countryInSearch, formatRate, listCurrencies, pickCurrency, rateBetween } from '../utils/rates'
import COUNTRIES from '../data/countries'
import { CURRENCY_NAMES } from '../data/currencyNames'
import { colors } from '../theme/colors'

const CURRENCIES = listCurrencies(COUNTRIES, CURRENCY_NAMES, ['EUR', 'USD', 'GBP', 'XOF', 'GMD', 'XAF', 'NGN', 'GHS', 'MAD', 'CAD', 'CHF'])

function timeAgo(ts) {
  if (!ts) return ''
  const secs = Math.round(Date.now() / 1000 - ts)
  if (secs < 60) return `${secs}s ago`
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`
  return `${Math.floor(secs / 3600)}h ago`
}

export default function ExchangeScreen() {
  const home = useHomeCurrency()
  const { rates, previous, fetchedAt, loading, failed, refresh } = useRates()
  // Nothing chosen yet: from the money of the account to euros.
  const [from, setFrom] = useState(null)
  const [to, setTo] = useState(null)
  const fromCcy = from || home
  const toCcy = to || (fromCcy === 'EUR' ? 'USD' : 'EUR')
  const [amount, setAmount] = useState('1000')
  const [search, setSearch] = useState('')

  // "Updated 2m ago" counts on while the page is open.
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => tick(n => n + 1), 30000)
    return () => clearInterval(timer)
  }, [])

  const rate = rateBetween(rates, fromCcy, toCcy)
  const value = parseFloat(amount.replace(/,/g, ''))
  const result = rate && value >= 0 ? value * rate : null
  const resultText = result == null ? '—'
    : result > 0 && result < 0.01 ? formatRate(result)
      : result.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  const pickFrom = (code) => {
    const next = pickCurrency(code, fromCcy, toCcy, home)
    setFrom(next.current)
    setTo(next.other)
  }
  const pickTo = (code) => {
    const next = pickCurrency(code, toCcy, fromCcy, home)
    setTo(next.current)
    setFrom(next.other)
  }

  const swap = () => {
    setFrom(toCcy)
    setTo(fromCcy)
    if (result > 0) setAmount(String(Number(result < 0.01 ? result.toPrecision(4) : result.toFixed(2))))
  }

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return CURRENCIES.filter(c =>
      c.code !== fromCcy && rateBetween(rates, fromCcy, c.code) &&
      (!q || `${c.code} ${c.name}`.toLowerCase().includes(q) || countryInSearch(c, search)))
  }, [search, fromCcy, rates])

  const renderRow = ({ item: c, index }) => {
    const now = rateBetween(rates, fromCcy, c.code)
    const before = rateBetween(previous, fromCcy, c.code)
    const change = before ? now - before : 0
    const Direction = change > 0 ? TrendingUp : change < 0 ? TrendingDown : null
    return (
      <View style={[s.rowBox, index === 0 && s.rowFirst, index === rows.length - 1 && s.rowLast]}>
        <View style={[s.rateRow, index > 0 && ui.line]}>
          <Text style={s.flag}>{c.flag}</Text>
          <View style={ui.flex}>
            <Text style={s.code}>{c.code}</Text>
            <Text style={ui.hint} numberOfLines={1}>{[countryInSearch(c, search), c.name].filter(Boolean).join(' · ')}</Text>
          </View>
          <View style={s.rateRight}>
            <View style={s.rateValueRow}>
              {Direction && <Direction size={14} color={change > 0 ? colors.good : colors.bad} />}
              <Text style={s.rateValue}>{formatRate(now)}</Text>
            </View>
            <Text style={ui.hint}>1 {c.code} = {formatRate(1 / now)} {fromCcy}</Text>
          </View>
        </View>
      </View>
    )
  }

  return (
    <View style={ui.page}>
      <Header
        title="Exchange rates"
        back={false}
        right={
          <TouchableOpacity
            style={s.refresh}
            onPress={refresh}
            disabled={loading}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Refresh rates"
          >
            {loading
              ? <ActivityIndicator size="small" color={colors.onDark} />
              : <RefreshCw size={20} color={colors.onDark} />}
          </TouchableOpacity>
        }
      />
      <FlatList
        data={rows}
        keyExtractor={c => c.code}
        renderItem={renderRow}
        contentContainerStyle={[ui.column, s.content]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading && !!rates} onRefresh={refresh} tintColor={colors.primary} />}
        ListHeaderComponent={(
          <>
            <Card style={s.converter}>
              <View style={s.line}>
                <CurrencyPicker label="Change from" value={fromCcy} onChange={pickFrom} />
                <Field
                  style={s.amountField}
                  inputStyle={s.amountInput}
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="numeric"
                  placeholder="0"
                  accessibilityLabel="Amount"
                />
              </View>

              <TouchableOpacity style={s.swap} onPress={swap} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Swap currencies">
                <ArrowUpDown size={20} color={colors.primary} />
              </TouchableOpacity>

              <View style={s.line}>
                <CurrencyPicker label="Change to" value={toCcy} onChange={pickTo} />
                <View style={s.result}>
                  <Text style={s.resultText} numberOfLines={1} adjustsFontSizeToFit>{resultText}</Text>
                </View>
              </View>

              {rate ? <Text style={[ui.hint, s.rateHint]}>1 {fromCcy} = {formatRate(rate)} {toCcy}</Text> : null}
            </Card>

            <SectionTitle right={fetchedAt ? <Text style={ui.hint}>Updated {timeAgo(fetchedAt)}</Text> : null}>
              Value of 1 {fromCcy}
            </SectionTitle>
            {failed && rates ? <Text style={[ui.hint, s.old]}>Could not update. These are the last rates we have.</Text> : null}
            <Field
              placeholder="Search currency or country"
              value={search}
              onChangeText={setSearch}
              autoCorrect={false}
              left={<Search size={18} color={colors.textSoft} />}
              style={s.search}
            />
          </>
        )}
        ListEmptyComponent={rates
          ? <Text style={[ui.body, s.none]}>No currency found</Text>
          : failed
            ? <><Text style={[ui.body, s.none]}>Could not load the rates. Check your internet.</Text><Button title="Try again" onPress={refresh} loading={loading} /></>
            : <View style={s.loading}><Spinner /></View>}
        ListFooterComponent={<Text style={[ui.hint, s.disclaimer]}>Rates are indicative · Source: exchangerate-api.com</Text>}
      />
    </View>
  )
}

function CurrencyPicker({ label, value, onChange }) {
  return (
    <View style={s.picker}>
      <PickerModal
        value={value}
        onChange={c => onChange(c.code)}
        options={CURRENCIES}
        placeholder={label}
        labelField="code"
        subField="name"
        searchNote={countryInSearch}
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
  pickerFlag:   { width: 26, fontSize: 18, textAlign: 'center' },
  amountField:  { flex: 1, minWidth: 0, marginBottom: 0 },
  amountInput:  { fontSize: 20, fontWeight: '700', textAlign: 'right' },
  swap:         { width: 44, height: 44, borderRadius: 22, alignSelf: 'center', marginVertical: 8, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  result:       { flex: 1, minWidth: 0, minHeight: 50, paddingHorizontal: 14, alignItems: 'flex-end', justifyContent: 'center' },
  resultText:   { fontSize: 20, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  rateHint:     { textAlign: 'center', marginTop: 12 },
  search:       { marginBottom: 12 },
  loading:      { paddingVertical: 40, alignItems: 'center' },
  none:         { textAlign: 'center', paddingVertical: 24 },
  old:          { marginBottom: 8, color: colors.warn },
  rowBox:       { paddingHorizontal: 16, backgroundColor: colors.card, borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.line },
  rowFirst:     { borderTopWidth: 1, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  rowLast:      { borderBottomWidth: 1, borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
  rateRow:      { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  flag:         { fontSize: 20, width: 28, textAlign: 'center' },
  code:         { fontSize: 15, fontWeight: '600', color: colors.text },
  rateRight:    { alignItems: 'flex-end' },
  rateValueRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rateValue:    { fontSize: 15, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  disclaimer:   { textAlign: 'center', marginTop: 16 },
})
