import { useEffect, useState } from 'react'
import { FlatList, KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronDown, MapPin, Search, X } from 'lucide-react-native'
import api from '../api/client'
import Spinner from './Spinner'

// Choose a cash agent by name or place. With `forDeposit`, agents who cannot take one now are greyed out.
export default function AgentPicker({ value, onChange, forDeposit }) {
  const insets = useSafeAreaInsets()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [agents, setAgents] = useState(null)   // null while loading
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!open) return
    let stale = false   // a slow answer for older text must not replace a newer one
    setAgents(null); setFailed(false)
    const timer = setTimeout(() => {
      api.get('/agents', { params: { search: search.trim() } })
        .then(({ data }) => { if (!stale) setAgents(data.agents) })
        .catch(() => { if (!stale) { setAgents([]); setFailed(true) } })
    }, search ? 400 : 0)
    return () => { stale = true; clearTimeout(timer) }
  }, [open, search, attempt])

  const close = () => { setOpen(false); setSearch('') }

  return (
    <>
      <TouchableOpacity style={s.trigger} onPress={() => setOpen(true)} accessibilityLabel="Choose an agent">
        <MapPin size={18} color="#6B7280" />
        <View style={{ flex: 1 }}>
          <Text style={value ? s.name : s.placeholder}>{value ? value.business_name : 'Choose an agent'}</Text>
          {!!value?.address && <Text style={s.small}>{value.address}</Text>}
        </View>
        <ChevronDown size={16} color="#9CA3AF" />
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" onRequestClose={close}>
        <KeyboardAvoidingView style={[s.sheet, { paddingTop: insets.top + 8 }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={s.header}>
            <Text style={s.title}>Choose an agent</Text>
            <TouchableOpacity onPress={close} style={s.close} accessibilityLabel="Close"><X size={20} color="#374151" /></TouchableOpacity>
          </View>
          <View style={s.search}>
            <Search size={16} color="#9CA3AF" />
            <TextInput style={s.searchInput} placeholder="Name, street or country" placeholderTextColor="#9CA3AF"
              value={search} onChangeText={setSearch} autoCorrect={false} />
          </View>
          {agents === null ? <View style={s.center}><Spinner /></View> : (
            <FlatList
              data={agents}
              keyExtractor={a => a.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 20 }}
              ListEmptyComponent={(
                <View style={s.center}>
                  <Text style={s.small}>{failed ? 'Could not load the agents.' : 'No agent found.'}</Text>
                  {failed && <TouchableOpacity onPress={() => setAttempt(n => n + 1)}><Text style={s.retry}>Try again</Text></TouchableOpacity>}
                </View>
              )}
              renderItem={({ item: agent }) => {
                const unavailable = forDeposit && !agent.takes_deposits
                return (
                  <TouchableOpacity style={[s.row, unavailable && { opacity: 0.5 }]} disabled={unavailable}
                    onPress={() => { onChange(agent); close() }}>
                    <Text style={s.name}>{agent.business_name}</Text>
                    <Text style={s.small}>{[agent.address, agent.country, agent.phone_number].filter(Boolean).join(' · ')}</Text>
                    {unavailable && <Text style={s.unavailable}>Cannot take deposits in your currency now</Text>}
                  </TouchableOpacity>
                )
              }}
            />
          )}
        </KeyboardAvoidingView>
      </Modal>
    </>
  )
}

const s = StyleSheet.create({
  trigger:     { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13 },
  placeholder: { fontSize: 15, color: '#9CA3AF' },
  name:        { fontSize: 15, fontWeight: '600', color: '#111827' },
  small:       { fontSize: 13, color: '#6B7280', marginTop: 2 },
  sheet:       { flex: 1, backgroundColor: '#F9FAFB' },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  title:       { fontSize: 18, fontWeight: '700', color: '#111827' },
  close:       { width: 36, height: 36, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  search:      { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14, paddingHorizontal: 14, marginHorizontal: 20, marginBottom: 12 },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#111827' },
  center:      { alignItems: 'center', paddingVertical: 40, gap: 12 },
  retry:       { fontSize: 14, fontWeight: '600', color: '#4F46E5' },
  row:         { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 8 },
  unavailable: { fontSize: 12, color: '#B45309', marginTop: 4 },
})
