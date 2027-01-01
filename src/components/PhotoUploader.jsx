// A box for one photo of a document: take it with the camera or choose it, then see it large and change it.
import { useState } from 'react'
import { Image, Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as ImagePicker from 'expo-image-picker'
import * as DocumentPicker from 'expo-document-picker'
import { Camera, CheckCircle, FolderOpen, Images, RefreshCw } from 'lucide-react-native'
import Spinner from './Spinner'
import { Card, MenuRow, SheetHeader, ui, SIDE } from './ui'
import { colors } from '../theme/colors'

// What the server accepts.
const MAX_BYTES = 5 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp']
// Smaller than the camera's own file, still sharp enough to read.
const PHOTO = { mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.5, base64: true }

// Shown to the person as it is; any other error gets a general text.
class PhotoError extends Error {}

async function takePhoto(selfie) {
  if (Platform.OS !== 'web') {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync()
    if (!granted) throw new PhotoError('Allow the camera for Kalipeh in your phone settings, or choose a photo.')
  }
  const cameraType = selfie ? ImagePicker.CameraType.front : ImagePicker.CameraType.back
  return fromPicker(await ImagePicker.launchCameraAsync({ ...PHOTO, cameraType }))
}

const choosePhoto = async () => fromPicker(await ImagePicker.launchImageLibraryAsync(PHOTO))

function fromPicker({ canceled, assets }) {
  if (canceled || !assets?.[0]) return null
  const { base64, mimeType } = assets[0]
  return { type: mimeType || 'image/jpeg', base64 }
}

async function chooseFile() {
  const { canceled, assets } = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true })
  if (canceled || !assets?.[0]) return null
  const blob = await (await fetch(assets[0].uri)).blob()
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = () => resolve(reader.result)
    reader.readAsDataURL(blob)
  })
  return { type: assets[0].mimeType || blob.type, base64: data.split(',')[1] }
}

// `icon` shows what to photograph. `value` is the photo as a data address, or ''.
export default function PhotoUploader({ label, hint, icon: Icon, selfie, value, onChange }) {
  const insets = useSafeAreaInsets()
  const [choosing, setChoosing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = (get) => async () => {
    setChoosing(false)
    setError('')
    setBusy(true)
    try {
      // An iPhone cannot open the camera while the sheet is still closing.
      if (Platform.OS === 'ios') await new Promise(done => setTimeout(done, 500))
      const photo = await get(selfie)
      if (!photo) return
      if (!photo.base64) throw new Error('empty photo')
      if (!TYPES.includes(photo.type)) throw new PhotoError('This file cannot be used. Choose a JPG or PNG photo.')
      if (photo.base64.length * 0.75 > MAX_BYTES) throw new PhotoError('This photo is larger than 5 MB. Choose a smaller one.')
      onChange(`data:${photo.type};base64,${photo.base64}`)
    } catch (err) {
      setError(err instanceof PhotoError ? err.message : 'Could not open that photo. Try again or choose another one.')
    } finally { setBusy(false) }
  }

  return (
    <View style={ui.fieldWrap}>
      <TouchableOpacity
        style={[s.box, value ? s.boxDone : s.boxEmpty, error && s.boxBad]}
        onPress={() => setChoosing(true)}
        disabled={busy}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={`${value ? 'Change' : 'Add'} photo: ${label}`}
      >
        {value ? (
          <>
            <Image source={{ uri: value }} style={s.photo} resizeMode="cover" accessibilityLabel={label} />
            <View style={s.bar}>
              <CheckCircle size={20} color={colors.good} />
              <Text style={[ui.menuTitle, ui.flex]} numberOfLines={1}>{label}</Text>
              {busy ? <Spinner size="sm" color={colors.primary} /> : <><RefreshCw size={16} color={colors.primary} /><Text style={ui.link}>Change</Text></>}
            </View>
          </>
        ) : (
          <>
            <View style={s.frame}>
              {busy ? <Spinner size="sm" color={colors.primary} /> : <Icon size={34} color={colors.primary} strokeWidth={1.6} />}
              {CORNERS.map((corner, i) => <View key={i} style={[s.corner, corner]} />)}
            </View>
            <View style={ui.flex}>
              <Text style={ui.menuTitle}>{label}</Text>
              <Text style={ui.hint}>{hint}</Text>
              <View style={s.add}>
                <Camera size={16} color={colors.primary} />
                <Text style={ui.link}>Add photo</Text>
              </View>
            </View>
          </>
        )}
      </TouchableOpacity>
      {error ? <Text style={ui.errorText} accessibilityLiveRegion="polite">{error}</Text> : null}

      <Modal visible={choosing} animationType="slide" transparent onRequestClose={() => setChoosing(false)}>
        <View style={ui.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setChoosing(false)} accessibilityRole="button" accessibilityLabel="Close" />
          <View style={[ui.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <SheetHeader title={label} onClose={() => setChoosing(false)} />
            <Card style={s.sheetCard}>
              <MenuRow first icon={Camera} title="Take photo" sub="Use your camera now" onPress={run(takePhoto)} />
              <MenuRow icon={Images} title="Choose from photos" sub="A photo you already have" onPress={run(choosePhoto)} />
              <MenuRow icon={FolderOpen} title="Choose from files" sub="A saved JPG or PNG" onPress={run(chooseFile)} />
            </Card>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const LINE = 2.5
const CORNERS = [
  { top: 0, left: 0, borderTopWidth: LINE, borderLeftWidth: LINE, borderTopLeftRadius: 10 },
  { top: 0, right: 0, borderTopWidth: LINE, borderRightWidth: LINE, borderTopRightRadius: 10 },
  { bottom: 0, left: 0, borderBottomWidth: LINE, borderLeftWidth: LINE, borderBottomLeftRadius: 10 },
  { bottom: 0, right: 0, borderBottomWidth: LINE, borderRightWidth: LINE, borderBottomRightRadius: 10 },
]

const s = StyleSheet.create({
  box:      { borderRadius: 18, borderWidth: 1, borderColor: colors.edge, backgroundColor: colors.card, overflow: 'hidden' },
  boxEmpty: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  boxDone:  { borderColor: colors.primary },
  boxBad:   { borderColor: colors.bad },
  frame:    { width: 104, height: 76, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  corner:   { position: 'absolute', width: 18, height: 18, borderColor: colors.primary },
  add:      { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  photo:    { width: '100%', height: 180, backgroundColor: colors.line },
  bar:      { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, paddingHorizontal: 16 },
  sheetCard: { marginHorizontal: SIDE, marginTop: 8 },
})
