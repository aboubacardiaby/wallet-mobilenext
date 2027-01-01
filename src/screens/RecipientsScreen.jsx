import { useState, useEffect, useMemo } from 'react'
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { Building2, Contact, Pencil, Search, Smartphone, Star, UserPlus, Users, Wallet } from 'lucide-react-native'
import Toast from 'react-native-toast-message'
import api from '../api/client'
import EmptyState from '../components/EmptyState'
import { Button, Card, Chip, Field, Header, MenuRow, SheetHeader, ui } from '../components/ui'
import { colors } from '../theme/colors'

const DELIVERY_OPTIONS = [
  { id: 'wallet', label: 'Kalipeh Wallet', sub: 'Direct to their wallet', icon: Wallet },
  { id: 'wave',   label: 'Wave',           sub: 'Local currency wallet',  icon: Smartphone },
  { id: 'cash',   label: 'Cash Pickup',    sub: 'Collect from an agent',  icon: Building2 },
]

const DIAL_MAP = [
  { dial: '+221', flag: '🇸🇳', currency: 'XOF', name: 'Senegal' },
  { dial: '+225', flag: '🇨🇮', currency: 'XOF', name: "Côte d'Ivoire" },
  { dial: '+223', flag: '🇲🇱', currency: 'XOF', name: 'Mali' },
  { dial: '+226', flag: '🇧🇫', currency: 'XOF', name: 'Burkina Faso' },
  { dial: '+227', flag: '🇳🇪', currency: 'XOF', name: 'Niger' },
  { dial: '+228', flag: '🇹🇬', currency: 'XOF', name: 'Togo' },
  { dial: '+229', flag: '🇧🇯', currency: 'XOF', name: 'Benin' },
  { dial: '+224', flag: '🇬🇳', currency: 'GNF', name: 'Guinea' },
  { dial: '+237', flag: '🇨🇲', currency: 'XAF', name: 'Cameroon' },
  { dial: '+234', flag: '🇳🇬', currency: 'NGN', name: 'Nigeria' },
  { dial: '+233', flag: '🇬🇭', currency: 'GHS', name: 'Ghana' },
  { dial: '+254', flag: '🇰🇪', currency: 'KES', name: 'Kenya' },
  { dial: '+212', flag: '🇲🇦', currency: 'MAD', name: 'Morocco' },
  { dial: '+27',  flag: '🇿🇦', currency: 'ZAR', name: 'South Africa' },
  { dial: '+20',  flag: '🇪🇬', currency: 'EGP', name: 'Egypt' },
  { dial: '+251', flag: '🇪🇹', currency: 'ETB', name: 'Ethiopia' },
  { dial: '+220', flag: '🇬🇲', currency: 'GMD', name: 'Gambia' },
].sort((a, b) => b.dial.length - a.dial.length)

function detectCountry(phone, countryName) {
  if (countryName) {
    const byName = DIAL_MAP.find(c => c.name === countryName)
    if (byName) return byName
  }
  const n = (phone || '').replace(/[\s\-()]/g, '')
  return DIAL_MAP.find(c => n.startsWith(c.dial)) || { flag: '🌍', currency: '', name: countryName || '' }
}

export default function RecipientsScreen() {
  const navigation = useNavigation()
  const insets     = useSafeAreaInsets()

  const [query, setQuery]               = useState('')
  const [recipients, setRecipients]     = useState([])
  const [loading, setLoading]           = useState(true)
  const [pickedRecipient, setPickedRecipient] = useState(null)
  const [filter, setFilter]             = useState('all')
  const [favorites, setFavorites]       = useState(new Set())

  const [editingRecipient, setEditingRecipient] = useState(null)
  const [editName, setEditName]         = useState('')
  const [editNickname, setEditNickname] = useState('')
  const [savingEdit, setSavingEdit]     = useState(false)
  const [deleting, setDeleting]         = useState(false)

  const mapRecipient = (r) => ({
    id:           r.id,
    phone:        r.phone_number,
    full_name:    r.full_name || '',
    nickname:     r.nickname || '',
    name:         r.nickname || r.full_name || r.phone_number,
    country_name: r.country_name,
  })

  useEffect(() => {
    api.get('user/recipients')
      .then(({ data }) => setRecipients((data.recipients || []).map(mapRecipient)))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const openEdit = (r) => {
    setEditingRecipient(r)
    setEditName(r.full_name)
    setEditNickname(r.nickname)
  }
  const closeEdit = () => setEditingRecipient(null)

  const saveEdit = async () => {
    if (!editName.trim())
      return Toast.show({ type: 'error', text1: 'Enter a full name' })
    setSavingEdit(true)
    try {
      await api.put(`user/recipients/${editingRecipient.id}`, {
        full_name: editName.trim(),
        nickname:  editNickname.trim(),
      })
      setRecipients(rs => rs.map(r => r.id === editingRecipient.id
        ? mapRecipient({ ...r, phone_number: r.phone, full_name: editName.trim(), nickname: editNickname.trim() })
        : r
      ))
      Toast.show({ type: 'success', text1: 'Recipient updated' })
      closeEdit()
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Failed to update recipient' })
    } finally {
      setSavingEdit(false)
    }
  }

  const deleteRecipient = async () => {
    setDeleting(true)
    try {
      await api.delete(`user/recipients/${editingRecipient.id}`)
      setRecipients(rs => rs.filter(r => r.id !== editingRecipient.id))
      Toast.show({ type: 'success', text1: 'Recipient deleted' })
      closeEdit()
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Failed to delete recipient' })
    } finally {
      setDeleting(false)
    }
  }

  const confirmDelete = () => {
    Alert.alert(
      'Delete recipient',
      `Remove ${editingRecipient.name} from your saved recipients?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: deleteRecipient },
      ]
    )
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    let out = recipients
    if (filter === 'favorites') out = out.filter(r => favorites.has(r.id))
    if (!q) return out
    return out.filter(r =>
      r.name.toLowerCase().includes(q) || r.phone.includes(q)
    )
  }, [query, recipients, filter, favorites])

  const toggleFavorite = (id) => {
    setFavorites(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const importContacts = () => {
    Alert.alert(
      'Import from Contacts',
      'Contact import needs device permission and is not enabled in this build. Add recipients manually for now.'
    )
  }

  const confirmDelivery = (deliveryId) => {
    const r = pickedRecipient
    setPickedRecipient(null)
    navigation.navigate('SendMoney', {
      to_phone:     r.phone,
      country_name: r.country_name,
      delivery:     deliveryId,
    })
  }

  const renderRecipient = ({ item: r, index }) => {
    const country = detectCountry(r.phone, r.country_name)
    const isFav   = favorites.has(r.id)
    return (
      <View style={[s.item, index === 0 && s.itemFirst, index === filtered.length - 1 && s.itemLast]}>
        <TouchableOpacity style={s.person} onPress={() => setPickedRecipient(r)} activeOpacity={0.7} accessibilityRole="button">
          <Text style={s.flag}>{country.flag}</Text>
          <View style={ui.flex}>
            <Text style={s.name} numberOfLines={1}>{r.name}</Text>
            <Text style={ui.hint} numberOfLines={1}>{r.name !== r.phone ? r.phone : r.country_name}</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={ui.iconBtn}
          onPress={() => toggleFavorite(r.id)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={isFav ? `Remove ${r.name} from favorites` : `Add ${r.name} to favorites`}
        >
          <Star size={20} color={isFav ? colors.primary : colors.textSoft} fill={isFav ? colors.primary : 'none'} />
        </TouchableOpacity>
        <TouchableOpacity
          style={ui.iconBtn}
          onPress={() => openEdit(r)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${r.name}`}
        >
          <Pencil size={18} color={colors.textSoft} />
        </TouchableOpacity>
      </View>
    )
  }

  const pc = pickedRecipient

  return (
    <View style={ui.page}>
      <Header title="Recipients" />
      {loading ? (
        <View style={ui.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={r => r.id}
          renderItem={renderRecipient}
          contentContainerStyle={[ui.column, { paddingTop: 20, paddingBottom: insets.bottom + 32 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <>
              <Card>
                <MenuRow first icon={UserPlus} title="Add a new recipient" onPress={() => navigation.navigate('AddRecipient', {})} />
                <MenuRow icon={Contact} title="Import from contacts" sub="Coming soon" onPress={importContacts} />
              </Card>
              <Field
                placeholder="Search name or number"
                value={query}
                onChangeText={setQuery}
                autoCorrect={false}
                left={<Search size={18} color={colors.textSoft} />}
                style={s.search}
              />
              <View style={s.chips}>
                <Chip label="All" active={filter === 'all'} onPress={() => setFilter('all')} />
                <Chip label="Favorites" active={filter === 'favorites'} onPress={() => setFilter('favorites')} />
              </View>
            </>
          }
          ListEmptyComponent={
            <EmptyState
              icon={Users}
              title={query ? 'No match found' : filter === 'favorites' ? 'No favorites yet' : 'No recipients yet'}
              sub={query
                ? 'Try a different name or number.'
                : filter === 'favorites'
                  ? 'Tap the star next to a person to add them here.'
                  : 'Recipients you save will appear here.'}
            />
          }
        />
      )}

      {/* ── How should they get the money ── */}
      <Modal visible={!!pc} animationType="slide" transparent onRequestClose={() => setPickedRecipient(null)}>
        <View style={ui.overlay}>
          <TouchableOpacity style={ui.flex} activeOpacity={1} onPress={() => setPickedRecipient(null)} accessibilityLabel="Close" />
          <View style={[ui.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <SheetHeader title={pc ? `Send to ${pc.name}` : ''} onClose={() => setPickedRecipient(null)} />
            <View style={s.sheetBody}>
              <Text style={[ui.body, s.question]}>How should they receive the money?</Text>
              <Card>
                {DELIVERY_OPTIONS.map((opt, i) => (
                  <MenuRow key={opt.id} first={i === 0} icon={opt.icon} title={opt.label} sub={opt.sub} onPress={() => confirmDelivery(opt.id)} />
                ))}
              </Card>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Edit or delete ── */}
      <Modal visible={!!editingRecipient} animationType="slide" transparent onRequestClose={closeEdit}>
        <KeyboardAvoidingView style={ui.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableOpacity style={ui.flex} activeOpacity={1} onPress={closeEdit} accessibilityLabel="Close" />
          <View style={[ui.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <SheetHeader title="Edit recipient" onClose={closeEdit} />
            <View style={s.sheetBody}>
              <Field label="Full name" value={editName} onChangeText={setEditName} />
              <Field label="Nickname (optional)" value={editNickname} onChangeText={setEditNickname} />
              <Button title="Save changes" onPress={saveEdit} loading={savingEdit} />
              <Button title="Delete recipient" kind="danger" onPress={confirmDelete} loading={deleting} style={s.delete} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  )
}

const s = StyleSheet.create({
  search:    { marginTop: 20, marginBottom: 12 },
  chips:     { flexDirection: 'row', gap: 8, marginBottom: 16 },
  item:      { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, paddingLeft: 16, paddingRight: 4, borderWidth: 1, borderTopWidth: 0, borderColor: colors.line },
  itemFirst: { borderTopWidth: 1, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  itemLast:  { borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
  person:    { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10 },
  flag:      { fontSize: 22, width: 30, textAlign: 'center' },
  name:      { fontSize: 15, fontWeight: '600', color: colors.text, marginBottom: 2 },
  sheetBody: { paddingHorizontal: 20 },
  question:  { marginBottom: 14 },
  delete:    { marginTop: 10 },
})
