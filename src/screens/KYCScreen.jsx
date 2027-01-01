import { useState, useEffect } from 'react'
import { ActivityIndicator, Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import * as ImagePicker from 'expo-image-picker'
import * as DocumentPicker from 'expo-document-picker'
import { Camera, CheckCircle, Clock, FolderOpen, ShieldCheck, ShieldX, Upload } from 'lucide-react-native'
import api from '../api/client'
import useCountries from '../hooks/useCountries'
import useRegions from '../hooks/useRegions'
import { useAuth } from '../context/AuthContext'
import CountrySelect from '../components/CountrySelect'
import RegionSelect from '../components/RegionSelect'
import { Button, Card, Chip, Field, Header, MenuRow, Page, Row, SheetHeader, Steps, ui } from '../components/ui'
import { colors } from '../theme/colors'

const ID_TYPES = [
  { value: 'national_id',     label: 'National ID Card' },
  { value: 'passport',        label: 'Passport' },
  { value: 'drivers_license', label: "Driver's Licence" },
  { value: 'residence_permit',label: 'Residence Permit' },
]

const DOC_HINTS = {
  national_id: 'Upload the front and back of a government-issued national ID. Name, photo and number must be clearly visible.',
  passport: 'Upload the photo page of your passport. Make sure the MRZ code and your photo are not blurred.',
  drivers_license: 'Upload the front and back of a valid driver\'s licence. Expiry date and licence number must be readable.',
  residence_permit: 'Upload the front and back of your residence permit. Both sides must be visible and in date.',
}

const DOC_EXAMPLES = {
  national_id: ['Front of card', 'Back of card', 'Selfie with card'],
  passport: ['Passport photo page', 'Selfie with passport'],
  drivers_license: ['Front of licence', 'Back of licence', 'Selfie with licence'],
  residence_permit: ['Front of permit', 'Back of permit', 'Selfie with permit'],
}

const STEPS = ['About you', 'Your document', 'Photos', 'Check your details']

export default function KYCScreen() {
  const navigation = useNavigation()
  const { user, refreshProfile } = useAuth()
  const { countries } = useCountries()

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [kycData, setKycData] = useState(null)
  const [step, setStep] = useState(0)

  const [form, setForm] = useState({
    full_name: user?.full_name || '', date_of_birth: '',
    nationality: countries[0].name, address: '', city: '', region: '', country: countries[0].name,
    id_type: 'national_id', id_number: '', id_expiry: '',
    id_front_url: '', id_back_url: '', selfie_url: '',
  })

  // Pre-fill from profile
  useEffect(() => {
    if (user) setForm(f => ({
      ...f,
      full_name: user.full_name || f.full_name,
      address: user.street || f.address,
      city: user.city || f.city,
      country: user.country || f.country,
    }))
  }, [user])

  useEffect(() => {
    api.get('kyc/status')
      .then(({ data }) => setKycData(data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const submit = async () => {
    setSubmitting(true)
    try {
      await api.post('kyc/submit', form)
      Toast.show({ type: 'success', text1: "KYC submitted! We'll review it shortly." })
      await refreshProfile()
      navigation.goBack()
    } catch (err) {
      Toast.show({ type: 'error', text1: err.response?.data?.detail || 'Submission failed' })
    } finally { setSubmitting(false) }
  }

  const canNext = () => {
    if (step === 0) return form.full_name && form.date_of_birth && form.nationality && form.address && form.city && form.country
    if (step === 1) return form.id_type && form.id_number && form.id_expiry
    if (step === 2) return form.id_front_url && form.id_back_url && form.selfie_url
    return true
  }

  if (loading) {
    return <View style={[ui.page, ui.center]}><ActivityIndicator size="large" color={colors.primary} /></View>
  }

  const kycKey = kycData?.kyc_status
  if (kycKey === 'verified') return <StatusScreen status="verified" navigation={navigation} />
  if (kycKey === 'under_review' || (kycKey === 'pending' && kycData.submission)) return <StatusScreen status="pending" navigation={navigation} />
  if (kycKey === 'rejected') return (
    <StatusScreen status="rejected" reason={kycData.submission?.rejection_reason} navigation={navigation}
      onRetry={() => setKycData({ kyc_status: null, submission: null })} />
  )

  const back = () => (step > 0 ? setStep(s => s - 1) : navigation.goBack())

  // The key makes every step start at the top of the page.
  return (
    <Page key={step} title="Verify your identity" onBack={back}>
      <Steps step={step + 1} total={STEPS.length} label={STEPS[step]} />
      {step === 0 && <StepPersonal form={form} set={set} countries={countries} />}
      {step === 1 && <StepDocument form={form} set={set} />}
      {step === 2 && <StepPhotos form={form} set={set} />}
      {step === 3 && <StepReview form={form} />}
      {step < 3
        ? <Button title="Next" onPress={() => setStep(s => s + 1)} disabled={!canNext()} style={s.next} />
        : <Button title="Submit for verification" onPress={submit} loading={submitting} style={s.next} />}
    </Page>
  )
}

function StepPersonal({ form, set, countries }) {
  const countryCode = countries.find(c => c.name === form.country)?.code
  const { regions } = useRegions(countryCode)

  return (
    <>
      <Field label="Full legal name" placeholder="As on your ID document" value={form.full_name} onChangeText={v => set('full_name', v)} />
      <Field label="Date of birth" placeholder="YYYY-MM-DD" value={form.date_of_birth} onChangeText={v => set('date_of_birth', v)} />
      <Labelled label="Nationality">
        <CountrySelect options={countries} value={form.nationality} onChange={c => set('nationality', c.name)} placeholder="Select nationality" />
      </Labelled>
      <Field label="Home address" placeholder="Street address" value={form.address} onChangeText={v => set('address', v)} />
      <Labelled label="Country">
        <CountrySelect
          options={countries}
          value={form.country}
          onChange={c => { set('country', c.name); set('region', '') }}
          placeholder="Select country"
        />
      </Labelled>
      {regions.length > 0 ? (
        <Labelled label="Region (optional)">
          <RegionSelect options={regions} value={form.region} onChange={r => set('region', r.name)} placeholder="Select region" />
        </Labelled>
      ) : (
        <Field label="Region (optional)" value={form.region} onChangeText={v => set('region', v)} />
      )}
      <Field label="City" value={form.city} onChangeText={v => set('city', v)} />
    </>
  )
}

function StepDocument({ form, set }) {
  return (
    <>
      <Text style={ui.label}>Document type</Text>
      <View style={s.chips}>
        {ID_TYPES.map(t => (
          <Chip key={t.value} label={t.label} active={form.id_type === t.value} onPress={() => set('id_type', t.value)} />
        ))}
      </View>
      <Text style={[ui.hint, s.docHint]}>
        {DOC_HINTS[form.id_type]} You will need: {DOC_EXAMPLES[form.id_type].join(', ').toLowerCase()}.
      </Text>
      <Field label="Document number" value={form.id_number} onChangeText={v => set('id_number', v)} autoCapitalize="characters" />
      <Field label="Expiry date" placeholder="YYYY-MM-DD" value={form.id_expiry} onChangeText={v => set('id_expiry', v)} />
    </>
  )
}

function StepPhotos({ form, set }) {
  return (
    <>
      <Text style={[ui.body, s.photoIntro]}>Take clear, well-lit photos. All 4 corners must be visible.</Text>
      <PhotoUploader label="Front of document" value={form.id_front_url} onChange={v => set('id_front_url', v)} hint="Place document on a dark surface" />
      <PhotoUploader label="Back of document" value={form.id_back_url} onChange={v => set('id_back_url', v)} hint="Required for ID cards and licences" />
      <PhotoUploader label="Selfie holding document" value={form.selfie_url} onChange={v => set('selfie_url', v)} hint="Hold document next to your face" />
    </>
  )
}

function StepReview({ form }) {
  const idLabel = ID_TYPES.find(t => t.value === form.id_type)?.label || form.id_type
  return (
    <>
      <Card>
        <Row first label="Full name" value={form.full_name} />
        <Row label="Date of birth" value={form.date_of_birth} />
        <Row label="Nationality" value={form.nationality} />
        <Row label="Address" value={[form.address, form.city, form.region, form.country].filter(Boolean).join(', ')} />
      </Card>
      <Card style={s.gap}>
        <Row first label="Document" value={idLabel} />
        <Row label="Number" value={form.id_number} />
        <Row label="Expiry" value={form.id_expiry} />
      </Card>
      <View style={s.thumbs}>
        {[{ url: form.id_front_url, label: 'Front' }, { url: form.id_back_url, label: 'Back' }, { url: form.selfie_url, label: 'Selfie' }].map(({ url, label }) => (
          <View key={label} style={ui.flex}>
            <Image source={{ uri: url }} style={s.thumb} resizeMode="cover" accessibilityLabel={label} />
            <Text style={[ui.hint, s.thumbLabel]}>{label}</Text>
          </View>
        ))}
      </View>
      <Text style={ui.hint}>By submitting you confirm this information is accurate. Verification takes 1–2 business days.</Text>
    </>
  )
}

// Converts a local file URI (from the document picker) into a base64 data
// URI, the same shape ImagePicker's `base64: true` option returns.
async function uriToDataUri(uri, fallbackMimeType) {
  const blob = await (await fetch(uri)).blob()
  const dataUri = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = () => resolve(reader.result)
    reader.readAsDataURL(blob)
  })
  if (dataUri.startsWith('data:image/')) return dataUri
  // Some local file:// blobs don't carry a usable mime type — rebuild the
  // data URI using the type the document picker reported.
  const base64 = dataUri.split(',')[1] || ''
  return `data:${fallbackMimeType || 'image/jpeg'};base64,${base64}`
}

function PhotoUploader({ label, value, onChange, hint }) {
  const insets = useSafeAreaInsets()
  const [showSheet, setShowSheet] = useState(false)

  const pickFromLibrary = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (status !== 'granted') {
      Toast.show({ type: 'error', text1: 'Camera roll permission required' })
      return
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
      base64: true,
    })
    if (!result.canceled && result.assets[0]) {
      onChange('data:image/jpeg;base64,' + result.assets[0].base64)
    }
  }

  const pickFromFiles = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true })
    if (result.canceled || !result.assets?.[0]) return
    try {
      const dataUri = await uriToDataUri(result.assets[0].uri, result.assets[0].mimeType)
      onChange(dataUri)
    } catch {
      Toast.show({ type: 'error', text1: 'Could not read that file' })
    }
  }

  const pick = () => setShowSheet(true)
  const closeSheet = () => setShowSheet(false)

  const runAndClose = (fn) => async () => { closeSheet(); await fn() }

  return (
    <View style={s.photo}>
      <Text style={ui.label}>{label}</Text>
      {value ? (
        <View style={s.photoDone}>
          <Image source={{ uri: value }} style={s.preview} resizeMode="cover" accessibilityLabel={label} />
          <CheckCircle size={20} color={colors.good} />
          <Text style={[ui.menuTitle, ui.flex]}>Photo added</Text>
          <TouchableOpacity style={s.remove} onPress={() => onChange('')} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Remove ${label}`}>
            <Text style={ui.link}>Remove</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity style={s.upload} onPress={pick} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Add photo: ${label}`}>
          <View style={ui.menuIcon}><Upload size={20} color={colors.primary} /></View>
          <View style={ui.flex}>
            <Text style={ui.menuTitle}>Add photo</Text>
            <Text style={ui.hint}>{hint}</Text>
          </View>
        </TouchableOpacity>
      )}

      <Modal visible={showSheet} animationType="slide" transparent onRequestClose={closeSheet}>
        <View style={ui.overlay}>
          <TouchableOpacity style={ui.flex} activeOpacity={1} onPress={closeSheet} accessibilityRole="button" accessibilityLabel="Close" />
          <View style={[ui.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <SheetHeader title={label} onClose={closeSheet} />
            <Card style={s.sheetCard}>
              <MenuRow first icon={Camera} title="Choose from Photos" sub="Pick an image from your camera roll" onPress={runAndClose(pickFromLibrary)} />
              <MenuRow icon={FolderOpen} title="Choose from Files" sub="Upload a saved document or image" onPress={runAndClose(pickFromFiles)} />
            </Card>
          </View>
        </View>
      </Modal>
    </View>
  )
}

function StatusScreen({ status, reason, navigation, onRetry }) {
  const { Icon, color, title, sub } = {
    verified: { Icon: ShieldCheck, color: colors.good, title: 'You are verified',     sub: 'Your account is fully verified.' },
    pending:  { Icon: Clock,       color: colors.warn, title: 'Under review',         sub: "We're reviewing your documents." },
    rejected: { Icon: ShieldX,     color: colors.bad,  title: 'Verification failed',  sub: 'Your submission was rejected.' },
  }[status]
  return (
    <View style={ui.page}>
      <Header title="Verify your identity" />
      <View style={[ui.column, s.status]}>
        <Icon size={64} color={color} strokeWidth={1.5} />
        <Text style={s.statusTitle}>{title}</Text>
        <Text style={ui.body}>{sub}</Text>
        {reason ? (
          <Card style={s.reason}>
            <Text style={ui.hint}>Reason</Text>
            <Text style={s.reasonText}>{reason}</Text>
          </Card>
        ) : null}
        <View style={s.statusButtons}>
          {status === 'rejected' && onRetry && <Button title="Try again" onPress={onRetry} />}
          <Button title="Back to Profile" kind="secondary" onPress={() => navigation.goBack()} />
        </View>
      </View>
    </View>
  )
}

function Labelled({ label, children }) {
  return (
    <View style={ui.fieldWrap}>
      <Text style={ui.label}>{label}</Text>
      {children}
    </View>
  )
}

const s = StyleSheet.create({
  next:          { marginTop: 16 },
  gap:           { marginTop: 12 },
  chips:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  docHint:       { marginTop: 12, marginBottom: 20 },
  photoIntro:    { marginBottom: 20 },
  photo:         { marginBottom: 20 },
  upload:        { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingHorizontal: 16, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.textSoft, backgroundColor: colors.card },
  photoDone:     { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 76, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  preview:       { width: 52, height: 52, borderRadius: 10, backgroundColor: colors.line },
  remove:        { minHeight: 44, paddingHorizontal: 4, justifyContent: 'center' },
  sheetCard:     { marginHorizontal: 20, marginTop: 8 },
  thumbs:        { flexDirection: 'row', gap: 10, marginVertical: 16 },
  thumb:         { width: '100%', height: 88, borderRadius: 12, backgroundColor: colors.line },
  thumbLabel:    { textAlign: 'center', marginTop: 6 },
  status:        { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  statusTitle:   { fontSize: 24, fontWeight: '700', color: colors.text, marginTop: 16, marginBottom: 6, textAlign: 'center' },
  reason:        { alignSelf: 'stretch', marginTop: 20, paddingVertical: 14 },
  reasonText:    { fontSize: 15, lineHeight: 22, color: colors.text, marginTop: 4 },
  statusButtons: { alignSelf: 'stretch', gap: 10, marginTop: 28 },
})
