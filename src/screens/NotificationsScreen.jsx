import { useCallback, useState } from 'react'
import { useFocusEffect, useRoute } from '@react-navigation/native'
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import Toast from 'react-native-toast-message'
import { ArrowDownLeft, ArrowLeftRight, Banknote, Bell, Gift, Info, ShieldAlert } from 'lucide-react-native'
import api from '../api/client'
import EmptyState from '../components/EmptyState'
import MoneyRequests from '../components/MoneyRequests'
import { Header, ui } from '../components/ui'
import useMoneyRequests from '../hooks/useMoneyRequests'
import { colors } from '../theme/colors'

const TYPE_ICON = {
  transaction: ArrowLeftRight, transfer: ArrowLeftRight, money_request: ArrowDownLeft,
  cash_in: Banknote, cash_out: Banknote, cash_pickup: Banknote,
  security: ShieldAlert, promotion: Gift, system: Info,
}

export default function NotificationsScreen() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const { requests, refresh } = useMoneyRequests()

  const tapped = useRoute().params?.tapped

  // Again each time the page is opened, and when a new notification is tapped while it is open.
  useFocusEffect(useCallback(() => {
    api.get('notifications')
      .then(({ data }) => setItems(data.notifications))
      .catch(() => Toast.show({ type: 'error', text1: 'Failed to load' }))
      .finally(() => setLoading(false))
  }, [tapped]))

  const markRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`)
      setItems(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
    } catch { /* silent */ }
  }

  const renderItem = ({ item: n }) => {
    const Icon = TYPE_ICON[n.type] ?? Info
    const date = new Date(n.created_at).toLocaleString('en', {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    })
    return (
      <TouchableOpacity
        style={[s.card, !n.is_read && s.cardUnread]}
        onPress={() => !n.is_read && markRead(n.id)}
        activeOpacity={n.is_read ? 1 : 0.7}
        accessibilityLabel={`${n.is_read ? '' : 'Unread. '}${n.title}. ${n.message}`}
      >
        <View style={s.icon}><Icon size={20} color={colors.primary} /></View>
        <View style={ui.flex}>
          <View style={s.titleRow}>
            <Text style={[s.title, n.is_read && s.titleRead]}>{n.title}</Text>
            {!n.is_read && <View style={s.dot} />}
          </View>
          <Text style={s.message}>{n.message}</Text>
          <Text style={s.date}>{date}</Text>
        </View>
      </TouchableOpacity>
    )
  }

  return (
    <View style={ui.page}>
      <Header title="Notifications" />
      {loading ? (
        <View style={ui.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={n => String(n.id)}
          renderItem={renderItem}
          contentContainerStyle={[ui.column, s.list]}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={<MoneyRequests requests={requests} onChange={refresh} />}
          ListEmptyComponent={requests.length ? null : <EmptyState icon={Bell} title="No notifications yet" sub="Messages about your money and account appear here" />}
        />
      )}
    </View>
  )
}

const s = StyleSheet.create({
  list:       { paddingVertical: 20, gap: 10 },
  card:       { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  cardUnread: { borderColor: colors.primary },
  icon:       { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  titleRow:   { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title:      { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: '700', color: colors.text },
  titleRead:  { fontWeight: '400' },
  dot:        { width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: colors.primary },
  message:    { fontSize: 14, lineHeight: 20, color: colors.textSoft, marginTop: 4 },
  date:       { fontSize: 13, color: colors.textSoft, marginTop: 8 },
})
