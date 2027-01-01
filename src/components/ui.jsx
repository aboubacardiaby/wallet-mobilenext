// The shared look of the app. Build screens from these so they all match.
import { forwardRef, useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Switch,
  ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { ArrowLeft, ChevronRight, Eye, EyeOff, X } from 'lucide-react-native'
import Spinner from './Spinner'
import PurpleGlow from './PurpleGlow'
import { colors } from '../theme/colors'

// Each field draws its own focus border, so the browser's black box is not needed.
export const noOutline = Platform.OS === 'web' ? { outlineStyle: 'none' } : null

// The light page starts with round corners on top of the purple. Put it last in a purple header.
export const Lip = () => <View style={ui.lip} />

// `children` show under the title, still on the purple.
export function Header({ title, back = true, onBack, right, children }) {
  const { top } = useSafeAreaInsets()
  const navigation = useNavigation()
  return (
    <View style={[ui.header, { paddingTop: top + 12 }]}>
      <PurpleGlow />
      <View style={[ui.column, ui.headerRow]}>
        {back && (
          <TouchableOpacity
            style={ui.backBtn}
            onPress={onBack ?? (() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main')))}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={22} color={colors.onDark} />
          </TouchableOpacity>
        )}
        <Text style={[ui.headerTitle, back && ui.headerTitleMid]} numberOfLines={1} accessibilityRole="header">{title}</Text>
        {right ?? (back ? <View style={ui.headerGap} /> : null)}
      </View>
      {children ? <View style={ui.column}>{children}</View> : null}
      <Lip />
    </View>
  )
}

// The big amount on the purple part of a page, like on Send money.
export function AmountHero({ value, onChangeText, currency, hint, editable = true, placeholder = '0', ...input }) {
  return (
    <View style={ui.hero}>
      <TextInput
        style={[ui.heroInput, String(value).length > 7 && ui.heroInputLong, !editable && ui.heroLocked]}
        placeholder={placeholder}
        placeholderTextColor={colors.onDarkSoft}
        selectionColor={colors.onDark}
        accessibilityLabel={`Amount${currency ? ` in ${currency}` : ''}`}
        keyboardType="decimal-pad"
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        {...input}
      />
      {currency ? <Text style={ui.heroCcy}>{currency}</Text> : null}
      {hint ? <Text style={ui.heroHint}>{hint}</Text> : null}
    </View>
  )
}

// Header plus a scrolling page that stays clear of the keyboard.
export function Page({ title, back, onBack, right, hero, children, ...scrollProps }) {
  const { bottom } = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView style={ui.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={title} back={back} onBack={onBack} right={right}>{hero}</Header>
      <ScrollView
        style={ui.flex}
        contentContainerStyle={{ paddingTop: 20, paddingBottom: bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        {...scrollProps}
      >
        <View style={ui.column}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

// The screens before sign-in: purple top like Welcome, the form on a light sheet.
export function AuthPage({ icon: Icon, title, sub, children }) {
  const { top, bottom } = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView style={ui.authPage} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <PurpleGlow />
      <ScrollView contentContainerStyle={ui.grow} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={[ui.authTop, { paddingTop: top + 32 }]}>
          <View style={ui.authIcon}><Icon size={28} color={colors.onDark} /></View>
          <Text style={ui.authTitle} accessibilityRole="header">{title}</Text>
          {sub ? <Text style={ui.authSub}>{sub}</Text> : null}
        </View>
        <View style={ui.authSheet}>
          <View style={[ui.auth, { paddingBottom: bottom + 24 }]}>{children}</View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

// "Step 2 of 4" with a thin bar, for forms split over several pages.
export function Steps({ step, total, label }) {
  return (
    <View style={ui.steps} accessibilityLabel={`Step ${step} of ${total}${label ? `, ${label}` : ''}`}>
      <Text style={ui.hint}>Step {step} of {total}</Text>
      <View style={ui.track}><View style={[ui.trackFill, { width: `${(step / total) * 100}%` }]} /></View>
      {label ? <Text style={ui.stepLabel}>{label}</Text> : null}
    </View>
  )
}

export function Card({ style, children }) {
  return <View style={[ui.card, style]}>{children}</View>
}

export function SectionTitle({ children, first, right }) {
  return (
    <View style={[ui.section, first && ui.sectionFirst]}>
      <Text style={ui.sectionTitle}>{children}</Text>
      {right}
    </View>
  )
}

// A label on the left and its value on the right.
export function Row({ label, value, sub, strong, first, color, valueStyle }) {
  if (value == null || value === '') return null
  return (
    <View style={[ui.row, !first && ui.line]}>
      <Text style={ui.rowLabel}>{label}</Text>
      <View style={ui.rowRight}>
        <Text style={[ui.rowValue, strong && ui.rowStrong, color && { color }, valueStyle]}>{value}</Text>
        {sub ? <Text style={ui.rowSub}>{sub}</Text> : null}
      </View>
    </View>
  )
}

// A tappable line with an icon, used for menus.
export function MenuRow({ icon: Icon, title, sub, subColor, onPress, first, danger, right }) {
  const body = (
    <>
      <View style={[ui.menuIcon, danger && ui.menuIconDanger]}>
        <Icon size={20} color={danger ? colors.bad : colors.primary} />
      </View>
      <View style={ui.flex}>
        <Text style={[ui.menuTitle, danger && { color: colors.bad }]}>{title}</Text>
        {sub ? <Text style={[ui.hint, subColor && { color: subColor }]}>{sub}</Text> : null}
      </View>
      {right ?? (danger || !onPress ? null : <ChevronRight size={18} color={colors.textSoft} />)}
    </>
  )
  if (!onPress) return <View style={[ui.menuRow, !first && ui.line]}>{body}</View>
  return (
    <TouchableOpacity style={[ui.menuRow, !first && ui.line]} onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
      {body}
    </TouchableOpacity>
  )
}

export const Field = forwardRef(function Field(
  { label, hint, error, left, right, style, boxStyle, inputStyle, onFocus, onBlur, multiline, ...input }, ref,
) {
  const [focused, setFocused] = useState(false)
  return (
    <View style={[ui.fieldWrap, style]}>
      {label ? <Text style={ui.label}>{label}</Text> : null}
      <View style={[ui.field, multiline && ui.fieldTall, focused && ui.fieldFocused, error && ui.fieldError, boxStyle]}>
        {left}
        <TextInput
          ref={ref}
          style={[ui.input, multiline && ui.inputTall, inputStyle]}
          placeholderTextColor={colors.textSoft}
          accessibilityLabel={label || input.placeholder}
          multiline={multiline}
          onFocus={e => { setFocused(true); onFocus?.(e) }}
          onBlur={e => { setFocused(false); onBlur?.(e) }}
          {...input}
        />
        {right}
      </View>
      {error && typeof error === 'string'
        ? <Text style={ui.errorText}>{error}</Text>
        : hint ? <Text style={[ui.hint, ui.fieldHint]}>{hint}</Text> : null}
    </View>
  )
})

export function PinField({ value, onChangeText, ...rest }) {
  const [show, setShow] = useState(false)
  return (
    <Field
      placeholder="••••"
      secureTextEntry={!show}
      keyboardType="number-pad"
      maxLength={4}
      value={value}
      onChangeText={onChangeText}
      inputStyle={ui.pin}
      right={
        <TouchableOpacity
          style={ui.eye}
          onPress={() => setShow(v => !v)}
          accessibilityRole="button"
          accessibilityLabel={show ? 'Hide PIN' : 'Show PIN'}
        >
          {show ? <EyeOff size={20} color={colors.textSoft} /> : <Eye size={20} color={colors.textSoft} />}
        </TouchableOpacity>
      }
      {...rest}
    />
  )
}

export function SwitchRow({ label, sub, value, onValueChange, style }) {
  return (
    <View style={[ui.switchRow, style]}>
      <View style={ui.flex}>
        <Text style={ui.menuTitle}>{label}</Text>
        {sub ? <Text style={ui.hint}>{sub}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ true: colors.primary, false: '#C3C8D6' }}
        thumbColor="#fff"
        activeThumbColor="#fff"
        accessibilityLabel={label}
      />
    </View>
  )
}

// kind: primary (one per screen), secondary, danger or text
export function Button({ title, onPress, loading, disabled, kind = 'primary', icon: Icon, style }) {
  const off = disabled && !loading
  const color = off ? colors.textSoft : { primary: colors.onDark, secondary: colors.text, danger: colors.bad, text: colors.primary }[kind]
  return (
    <TouchableOpacity
      style={[ui.btn, ui[`btn_${kind}`], off && kind !== 'text' && ui.btnOff, style]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
    >
      {loading
        ? <Spinner size="sm" color={color} />
        : <>
            {Icon && <Icon size={18} color={color} />}
            <Text style={[ui.btnText, kind === 'text' && ui.btnTextSmall, { color }]}>{title}</Text>
          </>}
    </TouchableOpacity>
  )
}

// Two or three choices side by side.
export function Segmented({ options, value, onChange }) {
  return (
    <View style={ui.segments}>
      {options.map(o => (
        <TouchableOpacity
          key={o.id}
          style={[ui.segment, value === o.id && ui.segmentActive]}
          onPress={() => onChange(o.id)}
          activeOpacity={0.7}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === o.id }}
        >
          <Text style={[ui.segmentText, value === o.id && ui.segmentTextActive]}>{o.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  )
}

export function Chip({ label, active, onPress, style }) {
  return (
    <TouchableOpacity
      style={[ui.chip, active && ui.chipActive, style]}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
    >
      <Text style={[ui.chipText, active && ui.chipTextActive]} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  )
}

export function SheetHeader({ title, onClose }) {
  return (
    <View style={ui.sheetHeader}>
      <Text style={ui.sheetTitle}>{title}</Text>
      <TouchableOpacity style={ui.iconBtn} onPress={onClose} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Close">
        <X size={22} color={colors.text} />
      </TouchableOpacity>
    </View>
  )
}

export const ui = StyleSheet.create({
  flex:   { flex: 1, minWidth: 0 },
  page:   { flex: 1, backgroundColor: colors.page },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // Keeps lines readable when the app is open in a wide browser window.
  column: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20 },

  header:      { backgroundColor: colors.deep, overflow: 'hidden', zIndex: 1, marginBottom: -14 },
  lip:         { height: 24, marginTop: 16, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.page },
  headerRow:   { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '700', color: colors.onDark },
  headerTitleMid: { fontSize: 17, textAlign: 'center' },
  headerGap:   { width: 44 },
  backBtn:     { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },

  hero:          { alignItems: 'center', paddingTop: 16, paddingBottom: 4 },
  heroInput:     { width: '100%', height: 64, fontSize: 50, fontWeight: '600', textAlign: 'center', color: colors.onDark, paddingVertical: 0, fontVariant: ['tabular-nums'], ...noOutline },
  heroInputLong: { fontSize: 36 },
  heroLocked:    { opacity: 0.7 },
  heroCcy:       { fontSize: 16, fontWeight: '600', color: colors.onDark },
  heroHint:      { marginTop: 8, maxWidth: 320, fontSize: 13, lineHeight: 18, color: colors.onDarkSoft, textAlign: 'center' },

  grow:      { flexGrow: 1 },
  authPage:  { flex: 1, backgroundColor: colors.deep, overflow: 'hidden' },
  authTop:   { alignItems: 'center', paddingHorizontal: 24, paddingBottom: 28 },
  authIcon:  { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  authTitle: { fontSize: 26, fontWeight: '700', color: colors.onDark, textAlign: 'center' },
  authSub:   { maxWidth: 340, marginTop: 6, fontSize: 15, lineHeight: 22, color: colors.onDarkSoft, textAlign: 'center' },
  authSheet: { flexGrow: 1, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.page },
  auth:      { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 28 },

  steps:     { marginBottom: 20 },
  track:     { height: 4, borderRadius: 2, backgroundColor: colors.line, marginTop: 8, overflow: 'hidden' },
  trackFill: { height: 4, borderRadius: 2, backgroundColor: colors.primary },
  stepLabel: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 20 },

  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, marginBottom: 12 },
  eye:       { width: 44, height: 46, marginRight: -12, alignItems: 'center', justifyContent: 'center' },

  card:         { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, paddingVertical: 6 },
  line:         { borderTopWidth: 1, borderTopColor: colors.line },
  section:      { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 28, marginBottom: 10 },
  sectionFirst: { marginTop: 0 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  hint:         { fontSize: 13, lineHeight: 18, color: colors.textSoft },
  body:         { fontSize: 15, lineHeight: 22, color: colors.textSoft },
  link:         { fontSize: 14, fontWeight: '600', color: colors.primary },
  iconBtn:      { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  row:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, paddingVertical: 12 },
  rowLabel:  { fontSize: 14, lineHeight: 20, color: colors.textSoft },
  rowRight:  { flex: 1, alignItems: 'flex-end' },
  rowValue:  { fontSize: 14, lineHeight: 20, fontWeight: '500', color: colors.text, textAlign: 'right', fontVariant: ['tabular-nums'] },
  rowStrong: { fontSize: 16, fontWeight: '700' },
  rowSub:    { fontSize: 12, color: colors.textSoft, marginTop: 2, textAlign: 'right' },

  menuRow:        { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10 },
  menuIcon:       { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  menuIconDanger: { backgroundColor: '#FEF2F2' },
  menuTitle:      { fontSize: 15, fontWeight: '600', color: colors.text },

  fieldWrap:    { marginBottom: 16 },
  label:        { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 8 },
  field:        { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, overflow: 'hidden' },
  fieldTall:    { alignItems: 'stretch', paddingVertical: 12 },
  fieldFocused: { borderColor: colors.primary },
  fieldError:   { borderColor: colors.bad },
  fieldHint:    { marginTop: 6 },
  errorText:    { fontSize: 13, color: colors.bad, marginTop: 6 },
  input:        { flex: 1, minWidth: 0, alignSelf: 'stretch', fontSize: 16, color: colors.text, paddingVertical: 0, ...noOutline },
  inputTall:    { minHeight: 72, textAlignVertical: 'top' },
  pin:          { fontSize: 22, letterSpacing: 8 },
  unit:         { fontSize: 15, fontWeight: '600', color: colors.textSoft },

  btn:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, borderRadius: 26, paddingHorizontal: 20 },
  btn_primary:   { backgroundColor: colors.primary },
  btn_secondary: { backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line },
  btn_danger:    { backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line },
  btn_text:      { minHeight: 48 },
  btnOff:        { backgroundColor: '#DFE2EB', borderColor: '#DFE2EB' },
  btnText:       { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  btnTextSmall:  { fontSize: 15 },

  segments:          { flexDirection: 'row', backgroundColor: colors.line, borderRadius: 26, padding: 4, marginBottom: 20 },
  segment:           { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  segmentActive:     { backgroundColor: colors.card },
  segmentText:       { fontSize: 14, fontWeight: '600', color: colors.textSoft },
  segmentTextActive: { color: colors.primary },

  chip:           { minHeight: 40, maxWidth: 220, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 20, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  chipActive:     { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText:       { fontSize: 14, fontWeight: '500', color: colors.text },
  chipTextActive: { color: colors.primary },

  overlay:     { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(10,22,40,0.55)' },
  sheet:       { width: '100%', maxWidth: 600, alignSelf: 'center', maxHeight: '90%', backgroundColor: colors.page, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 8, paddingTop: 10, paddingBottom: 4 },
  sheetTitle:  { flex: 1, fontSize: 18, fontWeight: '700', color: colors.text },
  sheetScroll: { flexGrow: 0, flexShrink: 1, paddingHorizontal: 20 },
})
