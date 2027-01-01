import { useState } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet,
  FlatList, Modal, SafeAreaView,
} from 'react-native'
import { Check, ChevronDown, Search } from 'lucide-react-native'
import { Field, SheetHeader, ui, SIDE } from './ui'
import { colors } from '../theme/colors'

// Shared chrome for "compact trigger + full-screen searchable list" pickers.
// `keyField`/`labelField` name the option's identity/display keys, and
// `renderLeading(item)` renders optional per-row content (e.g. a flag emoji)
// before the label, both in the trigger and in each list row. `subField` is an
// optional second line in the list, which the search also looks at.
// `searchNote(item, search)` can also find an item; the text it returns is shown in front of the second line.
// `renderTrigger(selected, open)` replaces the button that opens the list.
export default function PickerModal({
  value, onChange, options, placeholder = 'Select',
  keyField = 'code', labelField = 'name', renderLeading, subField, searchNote, renderTrigger,
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  const selected = options.find(o => o[labelField] === value)
  const filtered = search
    ? options.filter(o => `${o[labelField]} ${subField ? o[subField] : ''}`.toLowerCase().includes(search.trim().toLowerCase()) || searchNote?.(o, search))
    : options

  const select = (o) => {
    onChange(o)
    setSearch('')
    setOpen(false)
  }

  return (
    <>
      {renderTrigger ? renderTrigger(selected, () => setOpen(true)) : (
        <TouchableOpacity style={pm.trigger} onPress={() => setOpen(true)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`${placeholder}: ${selected ? selected[labelField] : 'not chosen'}`}>
          {selected ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              {renderLeading && renderLeading(selected)}
              <Text style={pm.triggerText} numberOfLines={1}>{selected[labelField]}</Text>
            </View>
          ) : (
            <Text style={pm.placeholder} numberOfLines={1}>{placeholder}</Text>
          )}
          <ChevronDown size={18} color={colors.textSoft} />
        </TouchableOpacity>
      )}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={pm.modal}>
          <View style={pm.column}>
            <SheetHeader title={placeholder} onClose={() => setOpen(false)} />
            <Field
              placeholder="Search"
              value={search}
              onChangeText={setSearch}
              autoFocus
              autoCorrect={false}
              left={<Search size={18} color={colors.textSoft} />}
              style={pm.search}
            />
            <FlatList
              data={filtered}
              keyExtractor={o => o[keyField]}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item: o }) => (
                <TouchableOpacity style={pm.option} onPress={() => select(o)} activeOpacity={0.7} accessibilityRole="button" accessibilityState={{ selected: o[labelField] === value }}>
                  {renderLeading && renderLeading(o)}
                  <View style={ui.flex}>
                    <Text style={pm.optionText}>{o[labelField]}</Text>
                    {subField ? <Text style={ui.hint}>{[searchNote?.(o, search), o[subField]].filter(Boolean).join(' · ')}</Text> : null}
                  </View>
                  {o[labelField] === value && <Check size={20} color={colors.primary} />}
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={pm.empty}>No results found</Text>}
            />
          </View>
        </SafeAreaView>
      </Modal>
    </>
  )
}

const pm = StyleSheet.create({
  trigger:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, minHeight: 50, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line, borderRadius: 16, paddingHorizontal: 16 },
  triggerText: { fontSize: 16, fontWeight: '600', color: colors.text, flexShrink: 1 },
  placeholder: { flex: 1, fontSize: 16, color: colors.textSoft },
  modal:       { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: colors.card },
  column:      { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  search:      { marginHorizontal: SIDE, marginTop: 4, marginBottom: 8 },
  option:      { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, marginHorizontal: SIDE, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  optionText:  { fontSize: 16, fontWeight: '600', color: colors.text },
  empty:       { textAlign: 'center', fontSize: 15, color: colors.textSoft, marginTop: 40 },
})
