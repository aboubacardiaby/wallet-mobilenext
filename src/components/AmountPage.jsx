// Every money page starts here: a big amount, and with `who` also the person, on one page.
// The number pad types into the field that was tapped last.
import { useState } from 'react'
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { Wallet } from 'lucide-react-native'
import EndInput from './EndInput'
import PadPage, { PadButton, pad } from './PadPage'
import PhoneBox from './PhoneBox'
import { SIDE } from './ui'
import { pressKey } from '../utils/amountKeys'
import { fullPhone, localPart, onlyDigits } from '../utils/phone'
import { colors } from '../theme/colors'

// who: { label, status, phone, onPhone, country, onCountry, countries, people, right, check }
// `phone` is the full number with the country code. `check()` returns what is wrong with it, or ''.
export default function AmountPage({
  title, right, amount, onChange, currency, hint, balance, who, children, note, onNote,
  button = 'Continue', busy, canGoOn = Number(amount) > 0, onNext, onBack, extra,
}) {
  const [active, setActive] = useState('amount')
  const [noting, setNoting] = useState(false)
  const [error, setError] = useState('')

  const setPhone = (text, country = who.country) => { setError(''); who.onPhone(fullPhone(text, country)) }
  const press = (key) => {
    setNoting(false)
    if (active === 'amount') return onChange(a => pressKey(String(a), key))
    const local = localPart(who.phone, who.country)
    if (local.startsWith('+')) return who.onPhone(key === 'back' ? local.slice(0, -1) : local + key)
    setPhone(key === 'back' ? onlyDigits(local).slice(0, -1) : onlyDigits(local) + key)
  }
  const next = () => {
    const problem = who?.check()
    if (!problem) return onNext()
    setError(problem)
    setActive('phone')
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
          <PadButton title={button} onPress={next} disabled={!canGoOn || busy} />
          {extra}
        </>
      )}
    >
      <EndInput
        style={s.amountBox}
        textStyle={[s.amount, String(amount).length > 7 && s.amountLong]}
        active={active === 'amount' && !noting}
        placeholder="0"
        accessibilityLabel={`Amount${currency ? ` in ${currency}` : ''}`}
        value={amount}
        onChangeText={onChange}
        onFocus={() => setActive('amount')}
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
            {error
              ? <Text style={[s.status, s.error]} numberOfLines={1} accessibilityLiveRegion="polite">{error}</Text>
              : <Text style={s.status} numberOfLines={1} accessibilityLiveRegion="polite">{who.status}</Text>}
          </View>
          <PhoneBox
            country={who.country}
            countries={who.countries}
            onCountry={c => {
              who.onCountry(c)
              setPhone(onlyDigits(localPart(who.phone, who.country)), c)
              setActive('phone')
            }}
            value={localPart(who.phone, who.country)}
            onChangeText={v => setPhone(v)}
            onFocus={() => setActive('phone')}
            active={active === 'phone' && !noting}
            placeholder="Number"
            right={who.right}
          />
          {who.people.length > 0 && (
            <Chips
              items={who.people.map(p => ({ id: p.phone_number, label: p.nickname || p.full_name || p.phone_number }))}
              value={who.phone}
              onPick={phone => { setError(''); who.onPhone(phone) }}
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
