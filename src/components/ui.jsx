// The shared look of the app. Build screens from these so they all match.
import { forwardRef, useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Switch,
  ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { ArrowLeft, ChevronRight, X } from 'lucide-react-native'
import Spinner from './Spinner'
import Enter from './Enter'
import PurpleGlow from './PurpleGlow'
import { colors } from '../theme/colors'

// Phones break a long email or reference by themselves; a browser has to be told.
export const breakLong = Platform.OS === 'web' ? { maxWidth: '100%', overflowWrap: 'anywhere' } : null
// The space left and right of every page and sheet.
export const SIDE = 16
// Each field draws its own focus border, so the browser's black box is not needed.
export const noOutline = Platform.OS === 'web' ? { outlineStyle: 'none' } : null

// The line where you type: purple instead of the phone's green.
export const cursor = Platform.OS === 'web' ? null : { cursorColor: colors.primary, selectionColor: colors.primary }

// Browsers paint a blue patch behind saved details they fill in. This delays that colour forever.
// Keyboard users see a purple ring instead of the browser's black box.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const style = document.createElement('style')
  style.textContent = `
    input:-webkit-autofill { transition: background-color 999999s, color 999999s; }
    :focus-visible:not(input):not(textarea) { outline: 2px solid ${colors.lit}; outline-offset: 2px; }`
  document.head.appendChild(style)
}

// The light page starts with round corners on top of the purple. Put it last in a purple header.
export const Lip = () => <View style={ui.lip} />

// `children` show under the title, still on the purple.
export function Header({ title, back = true, onBack, right, children }) {
  const { top } = useSafeAreaInsets()
  const navigation = useNavigation()
  const goBack = onBack ?? (() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main')))
  return (
    <View style={[ui.header, { paddingTop: top + 12 }]}>
      <PurpleGlow />
      <View style={ui.column}><TopBar title={title} onBack={back ? goBack : null} right={right} /></View>
      {children ? <View style={ui.column}>{children}</View> : null}
      <Lip />
    </View>
  )
}

// The title line of every purple page: always centred, whatever stands left and right of it.
export function TopBar({ title, onBack, right }) {
  return (
    <View style={ui.topBar}>
      <View style={ui.topSide}>
        {onBack && (
          <TouchableOpacity style={ui.backBtn} onPress={onBack} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Go back">
            <ArrowLeft size={22} color={colors.onDark} />
          </TouchableOpacity>
        )}
      </View>
      {title ? <Text style={ui.headerTitle} numberOfLines={1} accessibilityRole="header">{title}</Text> : null}
      <View style={[ui.topSide, ui.topRight]}>{right}</View>
    </View>
  )
}

// The chosen amount at the top of the second step. Without onPress it cannot be changed.
export function AmountTop({ text, onPress }) {
  return (
    <TouchableOpacity style={ui.amountTop} onPress={onPress} disabled={!onPress} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`${text}. Change amount`}>
      <Text style={ui.amountTopText} numberOfLines={1} adjustsFontSizeToFit>{text}</Text>
      {onPress ? <Text style={ui.amountTopHint}>Change amount</Text> : null}
    </TouchableOpacity>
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
        contentContainerStyle={{ paddingTop: 16, paddingBottom: bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        {...scrollProps}
      >
        <Enter style={ui.column}>{children}</Enter>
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

// `soft` is for a search box that stands between cards.
export const Field = forwardRef(function Field(
  { label, hint, error, left, right, style, boxStyle, inputStyle, onFocus, onBlur, multiline, soft, ...input }, ref,
) {
  const [focused, setFocused] = useState(false)
  return (
    <View style={[ui.fieldWrap, style]}>
      {label ? <Text style={ui.label}>{label}</Text> : null}
      <View style={[ui.field, multiline && ui.fieldTall, soft && ui.fieldSoft, focused && ui.fieldFocused, error && ui.fieldError, boxStyle]}>
        {left}
        <TextInput
          ref={ref}
          style={[ui.input, multiline && ui.inputTall, inputStyle]}
          {...cursor}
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

// `onDark` is for the purple pages.
export function SwitchRow({ label, sub, value, onValueChange, style, onDark }) {
  return (
    <View style={[ui.switchRow, style]}>
      <View style={ui.flex}>
        <Text style={[ui.menuTitle, onDark && { color: colors.onDark }]}>{label}</Text>
        {sub ? <Text style={ui.hint}>{sub}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={onDark ? { true: colors.lit, false: colors.glassLine } : { true: colors.primary, false: colors.switchOff }}
        thumbColor={colors.card}
        activeThumbColor={colors.card}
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

// A few short choices that fill the line from edge to edge, so none is cut off. options: { id, label }
export function ChipRow({ options, value, onChange, style }) {
  return (
    <View style={[ui.chipRow, style]}>
      {options.map(o => <Chip key={o.id} label={o.label} active={value === o.id} onPress={() => onChange(o.id)} style={ui.chipFill} />)}
    </View>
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
  column: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: SIDE },

  // Every page starts 24 under the purple: 8 of its round edge and 16 here.
  header:      { backgroundColor: colors.deep, overflow: 'hidden', zIndex: 1, marginBottom: -16 },
  // A page with the bottom bar. The bar already stays clear of the phone's own buttons;
  // 40 keeps the last line clear of the round QR button.
  tabPage:     { paddingTop: 16, paddingBottom: 40 },
  lip:         { height: 24, marginTop: 16, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.page },
  topBar:      { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  topSide:     { flexGrow: 1, flexBasis: 0, minWidth: 44, alignItems: 'flex-start' },
  topRight:    { alignItems: 'flex-end' },
  headerTitle: { flexShrink: 1, fontSize: 18, fontWeight: '700', textAlign: 'center', color: colors.onDark },
  headerGap:   { width: 44 },
  backBtn:     { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.glass, alignItems: 'center', justifyContent: 'center' },

  amountTop:     { alignItems: 'center', paddingTop: 12 },
  amountTopText: { fontSize: 34, fontWeight: '700', color: colors.onDark, fontVariant: ['tabular-nums'] },
  amountTopHint: { marginTop: 2, fontSize: 14, color: colors.onDarkSoft },

  steps:     { marginBottom: 20 },
  track:     { height: 4, borderRadius: 2, backgroundColor: colors.line, marginTop: 8, overflow: 'hidden' },
  trackFill: { height: 4, borderRadius: 2, backgroundColor: colors.primary },
  stepLabel: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 20 },

  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, marginBottom: 12 },

  card:         { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.edge, paddingHorizontal: 16, paddingVertical: 6 },
  line:         { borderTopWidth: 1, borderTopColor: colors.line },
  section:      { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 28, marginBottom: 10 },
  sectionFirst: { marginTop: 0 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  hint:         { fontSize: 13, lineHeight: 18, color: colors.textSoft },
  body:         { fontSize: 15, lineHeight: 22, color: colors.textSoft },
  link:         { fontSize: 14, fontWeight: '600', color: colors.primary },
  iconBtn:      { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  row:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, paddingVertical: 12 },
  rowLabel:  { fontSize: 14, lineHeight: 20, color: colors.textSoft },
  rowRight:  { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  rowValue:  { fontSize: 14, lineHeight: 20, fontWeight: '600', color: colors.text, textAlign: 'right', fontVariant: ['tabular-nums'], ...breakLong },
  rowStrong: { fontSize: 16, fontWeight: '700' },
  rowSub:    { fontSize: 13, color: colors.textSoft, marginTop: 2, textAlign: 'right' },

  menuRow:        { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10 },
  menuIcon:       { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  menuIconDanger: { backgroundColor: colors.badSoft },
  menuTitle:      { fontSize: 15, fontWeight: '600', color: colors.text },

  fieldWrap:    { marginBottom: 16 },
  label:        { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 8 },
  field:        { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, overflow: 'hidden' },
  fieldTall:    { alignItems: 'stretch', paddingVertical: 12 },
  fieldSoft:    { borderColor: colors.edge },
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
  btnOff:        { backgroundColor: colors.primaryOff, borderColor: colors.primaryOff },
  btnText:       { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  btnTextSmall:  { fontSize: 15 },

  segments:          { flexDirection: 'row', backgroundColor: colors.line, borderRadius: 26, padding: 4, marginBottom: 20 },
  segment:           { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  segmentActive:     { backgroundColor: colors.card },
  segmentText:       { fontSize: 14, fontWeight: '600', color: colors.textSoft },
  segmentTextActive: { color: colors.primary },

  chip:           { minHeight: 44, maxWidth: 220, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22, borderWidth: 1.5, borderColor: colors.edge, backgroundColor: colors.card },
  chipRow:        { flexDirection: 'row', gap: 6 },
  chipFill:       { flexGrow: 1, flexShrink: 1, alignItems: 'center', paddingHorizontal: 4 },
  chipActive:     { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText:       { fontSize: 14, fontWeight: '600', color: colors.text },
  chipTextActive: { color: colors.primary },

  overlay:     { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet:       { width: '100%', maxWidth: 480, alignSelf: 'center', maxHeight: '90%', backgroundColor: colors.page, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: SIDE + 4, paddingRight: 4, paddingTop: 10, paddingBottom: 4 },
  sheetTitle:  { flex: 1, fontSize: 18, fontWeight: '700', color: colors.text },
  sheetScroll: { flexGrow: 0, flexShrink: 1, paddingHorizontal: SIDE },
})
