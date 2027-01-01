// Country button and phone number in one field, for the purple pages.
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { ChevronDown } from 'lucide-react-native'
import PickerModal from './PickerModal'
import { pad, padInput } from './PadPage'
import { colors } from '../theme/colors'

export default function PhoneBox({ country, countries, onCountry, active, right, ...input }) {
  return (
    <View style={[pad.box, active && s.active]}>
      <PickerModal
        value={country.name}
        onChange={onCountry}
        options={countries}
        placeholder="Country"
        keyField="name"
        subField="dial"
        renderLeading={c => <Text style={s.listFlag}>{c.flag}</Text>}
        renderTrigger={(_, open) => (
          <TouchableOpacity style={s.country} onPress={open} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Country: ${country.name}, ${country.dial}. Change`}>
            <Text style={s.flag}>{country.flag}</Text>
            <Text style={s.dial}>{country.dial}</Text>
            <ChevronDown size={16} color={colors.onDark} />
          </TouchableOpacity>
        )}
      />
      <TextInput
        {...padInput}
        style={pad.text}
        placeholder="Phone number"
        placeholderTextColor={colors.onDarkSoft}
        selectionColor={colors.onDark}
        accessibilityLabel="Phone number"
        autoComplete="off"
        {...input}
      />
      {right}
    </View>
  )
}

const s = StyleSheet.create({
  active:   { borderColor: colors.onDark },
  country:  { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'stretch', paddingLeft: 16, paddingRight: 12, borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.28)' },
  flag:     { fontSize: 18, color: colors.onDark },
  listFlag: { fontSize: 18, width: 26, textAlign: 'center', color: colors.text },
  dial:     { fontSize: 20, fontWeight: '600', color: colors.onDark, fontVariant: ['tabular-nums'] },
})
