import { useState, useEffect } from 'react'
import { Alert, FlatList, Platform, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Toast from 'react-native-toast-message'
import { Laptop, Monitor, Smartphone, Tablet } from 'lucide-react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Button, Card, Header, ui } from '../components/ui'
import { colors } from '../theme/colors'

const STORAGE_KEY = 'device_manager_list'

function detectCurrentDevice() {
  const os = Platform.OS === 'ios' ? 'iOS' : Platform.OS === 'android' ? 'Android' : 'Unknown'
  const type = Platform.OS === 'ios' || Platform.OS === 'android' ? 'mobile' : 'desktop'
  return {
    id: 'current',
    name: Platform.OS === 'ios' ? 'iPhone' : Platform.OS === 'android' ? 'Android Device' : 'This Device',
    os, browser: 'App', type, trusted: true, current: true,
    lastSeen: new Date().toISOString(),
  }
}

const MOCK_DEVICES = [
  { id: 'd1', name: 'MacBook Pro',        os: 'macOS 14',    browser: 'Chrome', type: 'desktop', trusted: true,  current: false, lastSeen: new Date(Date.now() - 2 * 3600000).toISOString(), ip: '192.168.1.5', location: 'New York, US' },
  { id: 'd2', name: 'Samsung Galaxy S23', os: 'Android 14',  browser: 'Chrome', type: 'mobile',  trusted: false, current: false, lastSeen: new Date(Date.now() - 2 * 86400000).toISOString(), ip: '10.0.0.5', location: 'Paris, FR' },
  { id: 'd3', name: 'iPad Pro',           os: 'iPadOS 17',   browser: 'Safari', type: 'tablet',  trusted: false, current: false, lastSeen: new Date(Date.now() - 7 * 86400000).toISOString(), ip: '172.16.0.3', location: 'London, UK' },
]

function formatLastSeen(iso) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'Just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

function isRecent(iso) {
  return Date.now() - new Date(iso).getTime() < 15 * 60000
}

const DEVICE_ICON = { mobile: Smartphone, tablet: Tablet, desktop: Laptop }

export default function DeviceManagerScreen() {
  const insets = useSafeAreaInsets()
  const currentDevice = detectCurrentDevice()
  const [devices, setDevices] = useState([currentDevice, ...MOCK_DEVICES])

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(saved => {
      if (saved) {
        const parsed = JSON.parse(saved)
        setDevices([currentDevice, ...parsed.filter(d => d.id !== 'current')])
      }
    }).catch(() => {})
  }, [])

  useEffect(() => {
    const others = devices.filter(d => d.id !== 'current')
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(others)).catch(() => {})
  }, [devices])

  const remove = (id) => {
    Alert.alert('Remove Device', 'Remove this device?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => {
        setDevices(prev => prev.filter(d => d.id !== id))
        Toast.show({ type: 'success', text1: 'Device removed' })
      }},
    ])
  }

  const toggleTrust = (id) => {
    setDevices(prev => prev.map(d => {
      if (d.id !== id) return d
      const next = { ...d, trusted: !d.trusted }
      Toast.show({ type: 'success', text1: next.trusted ? 'Device trusted' : 'Device untrusted' })
      return next
    }))
  }

  const trusted   = devices.filter(d => d.trusted)
  const untrusted = devices.filter(d => !d.trusted)

  const renderDevice = ({ item: d }) => {
    const Icon = DEVICE_ICON[d.type] ?? Monitor
    const active = isRecent(d.lastSeen)
    return (
      <Card style={s.card}>
        <View style={s.top}>
          <View style={ui.menuIcon}><Icon size={20} color={colors.primary} /></View>
          <View style={ui.flex}>
            <Text style={ui.menuTitle}>{d.name}</Text>
            <Text style={ui.hint}>{d.os} · {d.browser}</Text>
            {d.location ? <Text style={ui.hint}>{d.location}{d.ip ? ` · ${d.ip}` : ''}</Text> : null}
            <Text style={[s.status, d.trusted && { color: colors.good }]}>
              {d.current ? 'This device · ' : ''}{d.trusted ? 'Trusted' : 'Not trusted'}
            </Text>
          </View>
          <Text style={[ui.hint, active && { color: colors.good }]}>{active ? 'Active' : formatLastSeen(d.lastSeen)}</Text>
        </View>
        {!d.current && (
          <View style={s.actions}>
            <Button
              kind="secondary"
              title={d.trusted ? 'Stop trusting' : 'Trust'}
              onPress={() => toggleTrust(d.id)}
              style={s.action}
            />
            <Button kind="danger" title="Remove" onPress={() => remove(d.id)} style={s.action} />
          </View>
        )}
      </Card>
    )
  }

  return (
    <View style={ui.page}>
      <Header title="Devices" />
      <FlatList
        data={[...trusted, ...untrusted]}
        keyExtractor={d => d.id}
        contentContainerStyle={[ui.column, { paddingTop: 20, paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <Text style={[ui.body, s.intro]}>
            {devices.length} {devices.length === 1 ? 'device' : 'devices'}, {trusted.length} trusted. Remove any you do not know.
          </Text>
        }
        renderItem={renderDevice}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListFooterComponent={devices.some(d => !d.current) ? (
          <Button
            kind="danger"
            title="Remove all other devices"
            style={s.removeAll}
            onPress={() => {
              setDevices(prev => prev.filter(d => d.current))
              Toast.show({ type: 'success', text1: 'All other devices removed' })
            }}
          />
        ) : null}
      />
    </View>
  )
}

const s = StyleSheet.create({
  intro:     { marginBottom: 16 },
  card:      { paddingVertical: 16 },
  top:       { flexDirection: 'row', gap: 12 },
  status:    { fontSize: 13, fontWeight: '600', color: colors.warn, marginTop: 6 },
  actions:   { flexDirection: 'row', gap: 10, marginTop: 14 },
  action:    { flex: 1, paddingHorizontal: 8, minHeight: 44 },
  removeAll: { marginTop: 24 },
})
