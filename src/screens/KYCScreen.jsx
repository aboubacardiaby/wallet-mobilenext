import { useState, useEffect } from 'react'
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-toast-message'
import { Clock, CreditCard, IdCard, ScanFace, ShieldCheck, ShieldX } from 'lucide-react-native'
import api from '../api/client'
import useCountries from '../hooks/useCountries'
import useRegions from '../hooks/useRegions'
import { useAuth } from '../context/AuthContext'
import CountrySelect from '../components/CountrySelect'
import DateField from '../components/DateField'
import PhotoUploader from '../components/PhotoUploader'
import RegionSelect from '../components/RegionSelect'
import { Button, Card, Chip, Field, Header, Page, Row, Steps, ui } from '../components/ui'
import { longDate, today } from '../utils/dates'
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

// What to photograph for each document. A passport has one page with everything on it.
const SELFIE = { key: 'selfie_url', short: 'Selfie', label: 'Selfie with your document', hint: 'Hold it next to your face', icon: ScanFace, selfie: true }
const twoSides = name => [
  { key: 'id_front_url', short: 'Front', label: `Front of your ${name}`, hint: 'The side with your photo', icon: IdCard },
  { key: 'id_back_url', short: 'Back', label: `Back of your ${name}`, hint: 'The other side', icon: CreditCard },
  SELFIE,
]
const PHOTOS = {
  national_id: twoSides('ID card'),
  passport: [{ key: 'id_front_url', short: 'Passport', label: 'Passport photo page', hint: 'The page with your photo', icon: IdCard }, SELFIE],
  drivers_license: twoSides('licence'),
  residence_permit: twoSides('permit'),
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
      nationality: user.country || f.nationality, // most often the same, and easy to change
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
      // Only the photos this document needs: the back of another document may still be here.
      await api.post('kyc/submit', { ...form, id_back_url: form.id_type === 'passport' ? '' : form.id_back_url })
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
    if (step === 2) return PHOTOS[form.id_type].every(p => form[p.key])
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
      <DateField label="Date of birth" value={form.date_of_birth} onChange={v => set('date_of_birth', v)} min="1910-01-01" max={today()} firstYear={1995} />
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
        {DOC_HINTS[form.id_type]} You will need: {PHOTOS[form.id_type].map(p => p.short.toLowerCase()).join(', ')}.
      </Text>
      <Field label="Document number" value={form.id_number} onChangeText={v => set('id_number', v)} autoCapitalize="characters" />
      <DateField label="Expiry date" value={form.id_expiry} onChange={v => set('id_expiry', v)} min={today(1)} max={`${new Date().getFullYear() + 30}-12-31`} />
    </>
  )
}

function StepPhotos({ form, set }) {
  const photos = PHOTOS[form.id_type]
  const added = photos.filter(p => form[p.key]).length
  return (
    <>
      <Text style={ui.body}>Use good light and show all 4 corners.</Text>
      <Text style={[ui.label, s.added]} accessibilityLiveRegion="polite">{added} of {photos.length} photos added</Text>
      {photos.map(({ key, short, ...photo }) => (
        <PhotoUploader key={key} {...photo} value={form[key]} onChange={v => set(key, v)} />
      ))}
    </>
  )
}

function StepReview({ form }) {
  const idLabel = ID_TYPES.find(t => t.value === form.id_type)?.label || form.id_type
  return (
    <>
      <Card>
        <Row first label="Full name" value={form.full_name} />
        <Row label="Date of birth" value={longDate(form.date_of_birth)} />
        <Row label="Nationality" value={form.nationality} />
        <Row label="Address" value={[form.address, form.city, form.region, form.country].filter(Boolean).join(', ')} />
      </Card>
      <Card style={s.gap}>
        <Row first label="Document" value={idLabel} />
        <Row label="Number" value={form.id_number} />
        <Row label="Expiry" value={longDate(form.id_expiry)} />
      </Card>
      <View style={s.thumbs}>
        {PHOTOS[form.id_type].map(({ key, short }) => (
          <View key={key} style={ui.flex}>
            <Image source={{ uri: form[key] }} style={s.thumb} resizeMode="cover" accessibilityLabel={short} />
            <Text style={[ui.hint, s.thumbLabel]}>{short}</Text>
          </View>
        ))}
      </View>
      <Text style={ui.hint}>By submitting you confirm this information is accurate. Verification takes 1–2 business days.</Text>
    </>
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
  added:         { marginTop: 16 },
  thumbs:        { flexDirection: 'row', gap: 10, marginVertical: 16 },
  thumb:         { width: '100%', height: 88, borderRadius: 12, backgroundColor: colors.line },
  thumbLabel:    { textAlign: 'center', marginTop: 6 },
  status:        { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  statusTitle:   { fontSize: 24, fontWeight: '700', color: colors.text, marginTop: 16, marginBottom: 6, textAlign: 'center' },
  reason:        { alignSelf: 'stretch', marginTop: 20, paddingVertical: 14 },
  reasonText:    { fontSize: 15, lineHeight: 22, color: colors.text, marginTop: 4 },
  statusButtons: { alignSelf: 'stretch', gap: 10, marginTop: 28 },
})
