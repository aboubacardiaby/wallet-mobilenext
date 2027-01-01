// Step one of every money page: a big amount with the number pad. Step two asks for the rest.
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { Wallet } from 'lucide-react-native'
import PadPage, { PadButton, pad, padInput } from './PadPage'
import { noOutline } from './ui'
import { pressKey } from '../utils/amountKeys'
import { colors } from '../theme/colors'

export default function AmountPage({
  title, amount, onChange, currency, hint, balance, note, onNote, canGoOn = Number(amount) > 0, onNext, onBack, extra,
}) {
  return (
    <PadPage
      bar={title}
      onBack={onBack}
      decimal
      onKey={key => onChange(a => pressKey(String(a), key))}
      below={(
        <>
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
                maxLength={140}
                returnKeyType="done"
              />
            </View>
          )}
          <PadButton title="Continue" onPress={onNext} disabled={!canGoOn} />
          {extra}
        </>
      )}
    >
      <TextInput
        {...padInput}
        style={[s.amount, String(amount).length > 7 && s.amountLong]}
        placeholder="0"
        placeholderTextColor={colors.onDarkSoft}
        selectionColor={colors.onDark}
        accessibilityLabel={`Amount${currency ? ` in ${currency}` : ''}`}
        value={amount}
        onChangeText={onChange}
        maxLength={12}
        autoFocus
      />
      {currency ? <Text style={s.currency}>{currency}</Text> : null}
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
      {balance ? (
        <View style={s.pill}>
          <Wallet size={16} color={colors.onDark} />
          <Text style={s.pillText} numberOfLines={1}>{balance}</Text>
        </View>
      ) : null}
    </PadPage>
  )
}

const s = StyleSheet.create({
  amount:     { width: '100%', height: 68, fontSize: 56, fontWeight: '600', textAlign: 'center', color: colors.onDark, paddingVertical: 0, fontVariant: ['tabular-nums'], ...noOutline },
  amountLong: { fontSize: 38 },
  currency:   { fontSize: 16, fontWeight: '600', color: colors.onDark },
  hint:       { maxWidth: 320, marginTop: 8, fontSize: 14, lineHeight: 20, color: colors.onDarkSoft, textAlign: 'center' },
  pill:       { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%', minHeight: 36, marginTop: 14, paddingHorizontal: 16, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.16)' },
  pillText:   { flexShrink: 1, fontSize: 14, fontWeight: '600', color: colors.onDark },
  note:       { height: 50 },
  noteText:   { fontSize: 16, fontWeight: '400' },
})
