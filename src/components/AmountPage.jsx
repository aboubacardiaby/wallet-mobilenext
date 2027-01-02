// Every money page starts here: a big amount, and with `who` also the person, on one page.
// The number pad types into the field that was tapped last, where its cursor stands.
import { useCallback, useState } from 'react'
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { Wallet } from 'lucide-react-native'
import PadInput from './PadInput'
import PadPage, { PadButton, pad } from './PadPage'
import PhoneBox from './PhoneBox'
import { SIDE } from './ui'
import { pressKey } from '../utils/amountKeys'
import { typeAt } from '../utils/cursor'
import { fullPhone, localPart, onlyDigits, pressPhoneKey } from '../utils/phone'
import { colors } from '../theme/colors'

// who: { label, status, problem, phone, onPhone, country, onCountry, countries, people, right, check }
// `phone` is the full number with the country code. `check()` returns what is wrong with it, or ''.
// It is asked on Continue; `problem` is shown at once and keeps Continue off.
export default function AmountPage({
  title, right, amount, onChange, currency, hint, balance, who, children, note, onNote,
  button = 'Continue', busy, canGoOn = Number(amount) > 0, onNext, onBack, extra,
}) {
  const [active, setActive] = useState('amount')
  const [after, setAfter] = useState(0) // characters behind the cursor, 0 is the end
  const [noting, setNoting] = useState(false)
  const [error, setError] = useState('')

  const wrong = who?.problem || error

  const setPhone = (text, country = who.country) => { setError(''); who.onPhone(fullPhone(text, country)) }
  const choose = (field, place = 0) => { setNoting(false); setActive(field); setAfter(place) }
  const moveAmount = useCallback(place => choose('amount', place), [])
  const movePhone = useCallback(place => choose('phone', place), [])
  const pressAmount = (key) => onChange(a => pressKey(String(a), key, active === 'amount' ? after : 0))
  const pressPhone = (key) => {
    const place = active === 'phone' ? after : 0
    const local = localPart(who.phone, who.country)
    if (local.startsWith('+')) { setError(''); return who.onPhone(typeAt(local, key, place)) }
    setPhone(pressPhoneKey(local, key, place))
  }
  const press = (key) => {
    setNoting(false)
    if (active === 'amount') pressAmount(key)
    else pressPhone(key)
  }
  const next = () => {
    const problem = who?.check()
    if (!problem) return onNext()
    setError(problem)
    choose('phone')
  }

  return (
    <PadPage
      bar={title}
      right={right}
      onBack={onBack}
      busy={busy}
      decimal={active === 'amount'}
      onKey={press}
      below={(
        <>
          <PadButton title={button} onPress={next} disabled={!canGoOn || busy || !!who?.problem} />
          {extra}
        </>
      )}
    >
      <PadInput
        style={s.amountBox}
        textStyle={[s.amount, String(amount).length > 7 && s.amountLong]}
        active={active === 'amount' && !noting}
        placeholder="0"
        accessibilityLabel={`Amount${currency ? ` in ${currency}` : ''}`}
        value={amount}
        after={active === 'amount' ? after : 0}
        onMove={moveAmount}
        onKey={pressAmount}
        onChangeText={v => { onChange(v); choose('amount') }}
        onFocus={() => { if (active !== 'amount') choose('amount') }}
        maxLength={12}
        autoFocus
      />
      {currency && !balance ? <Text style={s.currency}>{currency}</Text> : null}
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
      {balance ? (
        <View style={s.pill}>
          <Wallet size={16} color={colors.onDark} />
          <Text style={s.pillText} numberOfLines={1}>{balance}</Text>
        </View>
      ) : null}

      {who && (
        <View style={s.group}>
          <View style={s.labelRow}>
            <Text style={s.label}>{who.label}</Text>
            {wrong
              ? <Text style={[s.status, s.error]} numberOfLines={1} accessibilityLiveRegion="polite">{wrong}</Text>
              : <Text style={s.status} numberOfLines={1} accessibilityLiveRegion="polite">{who.status}</Text>}
          </View>
          <PhoneBox
            country={who.country}
            countries={who.countries}
            onCountry={c => {
              who.onCountry(c)
              setPhone(onlyDigits(localPart(who.phone, who.country)), c)
              choose('phone')
            }}
            value={localPart(who.phone, who.country)}
            after={active === 'phone' ? after : 0}
            onMove={movePhone}
            onKey={pressPhone}
            onChangeText={v => { setPhone(v); choose('phone') }}
            onFocus={() => { if (active !== 'phone') choose('phone') }}
            active={active === 'phone' && !noting}
            placeholder="Number"
            right={who.right}
          />
          {who.people.length > 0 && (
            <Chips
              items={who.people.map(p => ({ id: p.phone_number, label: p.nickname || p.full_name || p.phone_number }))}
              value={who.phone}
              onPick={phone => { setError(''); who.onPhone(phone); if (active === 'phone') setAfter(0) }}
            />
          )}
        </View>
      )}
      {children}
      {onNote && (
        <View style={[pad.box, s.note]}>
          <TextInput
            style={[pad.text, s.noteText]}
            placeholder="Add note"
            placeholderTextColor={colors.onDarkSoft}
            selectionColor={colors.onDark}
            accessibilityLabel="Add note"
            value={note}
            onChangeText={onNote}
            onFocus={() => setNoting(true)}
            onBlur={() => setNoting(false)}
            maxLength={140}
            returnKeyType="done"
          />
        </View>
      )}
    </PadPage>
  )
}

// A row of choices that scrolls sideways. items: { id, label, icon, dim }
export function Chips({ items, value, onPick }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
      {items.map(({ id, label, icon: Icon, dim }) => {
        const on = id === value
        return (
          <TouchableOpacity key={id} style={[s.chip, on && s.chipOn, dim && s.chipDim]} onPress={() => onPick(id)} activeOpacity={0.7} accessibilityRole="button" accessibilityState={{ selected: on }}>
            {Icon ? <Icon size={16} color={on ? colors.primary : colors.onDark} /> : null}
            <Text style={[s.chipText, on && s.chipTextOn]} numberOfLines={1}>{label}</Text>
          </TouchableOpacity>
        )
      })}
    </ScrollView>
  )
}

const s = StyleSheet.create({
  amountBox:  { width: '100%', height: 60, justifyContent: 'center' },
  amount:     { fontSize: 52, lineHeight: 60, fontWeight: '600', color: colors.onDark, fontVariant: ['tabular-nums'] },
  amountLong: { fontSize: 38 },
  currency:   { fontSize: 16, fontWeight: '600', color: colors.onDark },
  hint:       { maxWidth: 320, marginTop: 4, fontSize: 14, lineHeight: 20, color: colors.onDarkSoft, textAlign: 'center' },
  pill:       { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%', minHeight: 32, marginTop: 8, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.glass },
  pillText:   { flexShrink: 1, fontSize: 14, fontWeight: '600', color: colors.onDark },
  group:      { width: '100%', marginTop: 12, gap: 8 },
  labelRow:   { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label:      { fontSize: 14, fontWeight: '600', color: colors.onDark },
  status:     { flex: 1, fontSize: 14, color: colors.onDarkSoft, textAlign: 'right' },
  error:      { fontWeight: '600', color: colors.badOnDark },
  // Scrolls to the edge of the screen instead of being cut before it.
  chipScroll: { flexGrow: 0, alignSelf: 'stretch', marginHorizontal: -SIDE },
  chips:      { gap: 8, paddingHorizontal: SIDE },
  chip:       { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, maxWidth: 200, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.glass },
  chipOn:     { backgroundColor: colors.card },
  chipDim:    { opacity: 0.55 },
  chipText:   { flexShrink: 1, fontSize: 14, fontWeight: '600', color: colors.onDark },
  chipTextOn: { color: colors.primary },
  note:       { height: 46, marginTop: 12 },
  noteText:   { fontSize: 16, fontWeight: '400' },
})
