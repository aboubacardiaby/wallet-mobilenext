// A field that opens a calendar: choose the year, the month and the day. Nothing to type.
// `value` and `onChange` use 'YYYY-MM-DD'; days before `min` or after `max` cannot be chosen.
import { useRef, useState } from 'react'
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native'
import { SheetHeader, ui, SIDE } from './ui'
import { MONTHS, WEEKDAYS, fromIso, longDate, monthRows, toIso, today } from '../utils/dates'
import { colors } from '../theme/colors'

const YEAR_ROW = 52

// `firstYear` is the year the list opens at while nothing is chosen.
export default function DateField({ label, value, onChange, min, max, firstYear }) {
  const [open, setOpen] = useState(false)
  return (
    <View style={ui.fieldWrap}>
      <Text style={ui.label}>{label}</Text>
      <TouchableOpacity
        style={ui.field}
        onPress={() => { Keyboard.dismiss(); setOpen(true) }}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${longDate(value) || 'not chosen'}`}
      >
        <Text style={[s.value, !value && s.placeholder]}>{longDate(value) || 'Choose a date'}</Text>
        <CalendarDays size={20} color={colors.primary} />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Calendar
          title={label}
          value={value}
          min={min}
          max={max}
          firstYear={firstYear}
          onClose={() => setOpen(false)}
          onPick={date => { onChange(date); setOpen(false) }}
        />
      </Modal>
    </View>
  )
}

function Calendar({ title, value, min, max, firstYear, onPick, onClose }) {
  const insets = useSafeAreaInsets()
  const chosen = fromIso(value)
  const [year, setYear] = useState(chosen?.year ?? null)
  const [month, setMonth] = useState(chosen?.month ?? null)
  const [view, setView] = useState(chosen ? 'day' : 'year')
  const list = useRef(null)

  const first = fromIso(min).year
  const last = fromIso(max).year
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i)
  const opensAt = Math.floor(((year ?? firstYear ?? first) - first) / 4) * YEAR_ROW
  // A month counts when at least one of its days can be chosen.
  const monthOk = (y, m) => toIso(y, m, 31) >= min && toIso(y, m, 1) <= max
  const move = step => {
    const d = new Date(year, month + step, 1)
    setYear(d.getFullYear())
    setMonth(d.getMonth())
  }
  const canMove = step => {
    const d = new Date(year, month + step, 1)
    return monthOk(d.getFullYear(), d.getMonth())
  }
  const now = today()

  return (
    <View style={ui.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={[ui.sheet, { paddingBottom: insets.bottom + 20 }]}>
        <SheetHeader title={title} onClose={onClose} />

        <View style={s.parts}>
          <Part text={year ?? 'Year'} active={view === 'year'} onPress={() => setView('year')} />
          <Part text={month == null ? 'Month' : MONTHS[month]} active={view === 'month'} disabled={year == null} onPress={() => setView('month')} />
          <Part text="Day" active={view === 'day'} disabled={month == null} onPress={() => setView('day')} />
        </View>

        <View style={s.body}>
          {view === 'year' && (
            <ScrollView
              ref={list}
              onLayout={() => list.current?.scrollTo({ y: Math.max(0, opensAt - 2 * YEAR_ROW), animated: false })}
              contentContainerStyle={s.grid}
              showsVerticalScrollIndicator={false}
            >
              {years.map(y => (
                <Cell key={y} style={s.year} text={y} active={y === year} onPress={() => {
                  setYear(y)
                  if (month != null && !monthOk(y, month)) setMonth(null)
                  setView('month')
                }} />
              ))}
            </ScrollView>
          )}

          {view === 'month' && (
            <View style={s.grid}>
              {MONTHS.map((name, m) => (
                <Cell key={name} style={s.month} text={name} active={m === month} disabled={!monthOk(year, m)} onPress={() => { setMonth(m); setView('day') }} />
              ))}
            </View>
          )}

          {view === 'day' && (
            <>
              <View style={s.monthLine}>
                <Arrow icon={ChevronLeft} label="Month before" disabled={!canMove(-1)} onPress={() => move(-1)} />
                <Text style={s.monthName}>{MONTHS[month]} {year}</Text>
                <Arrow icon={ChevronRight} label="Next month" disabled={!canMove(1)} onPress={() => move(1)} />
              </View>
              <View style={s.week}>
                {WEEKDAYS.map(d => <Text key={d} style={s.weekday}>{d}</Text>)}
              </View>
              {monthRows(year, month).map((row, i) => (
                <View key={i} style={s.week}>
                  {row.map((day, j) => {
                    if (!day) return <View key={j} style={s.day} />
                    const date = toIso(year, month, day)
                    return (
                      <Cell key={j} style={s.day} text={day} label={longDate(date)} active={date === value} ring={date === now} disabled={date < min || date > max} onPress={() => onPick(date)} />
                    )
                  })}
                </View>
              ))}
            </>
          )}
        </View>
      </View>
    </View>
  )
}

function Part({ text, active, disabled, onPress }) {
  return (
    <TouchableOpacity style={[s.part, active && s.partActive]} onPress={onPress} disabled={disabled} activeOpacity={0.7} accessibilityRole="tab" accessibilityState={{ selected: active, disabled: !!disabled }}>
      <Text style={[s.partText, active && s.partTextActive]} numberOfLines={1}>{text}</Text>
    </TouchableOpacity>
  )
}

function Cell({ style, text, label, active, ring, disabled, onPress }) {
  return (
    <TouchableOpacity style={[s.cell, style]} onPress={onPress} disabled={disabled} activeOpacity={0.6} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!active, disabled: !!disabled }}>
      <View style={[s.pill, ring && s.pillRing, active && s.pillActive]}>
        <Text style={[s.cellText, disabled && s.cellOff, active && s.cellTextActive]}>{text}</Text>
      </View>
    </TouchableOpacity>
  )
}

function Arrow({ icon: Icon, label, disabled, onPress }) {
  return (
    <TouchableOpacity style={ui.iconBtn} onPress={onPress} disabled={disabled} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}>
      <Icon size={22} color={disabled ? colors.switchOff : colors.text} />
    </TouchableOpacity>
  )
}

const s = StyleSheet.create({
  value:       { flex: 1, fontSize: 16, color: colors.text },
  placeholder: { color: colors.textSoft },

  parts:          { flexDirection: 'row', gap: 4, marginHorizontal: SIDE, marginTop: 4, padding: 4, borderRadius: 26, backgroundColor: colors.line },
  part:           { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderRadius: 22 },
  partActive:     { backgroundColor: colors.card },
  partText:       { fontSize: 14, fontWeight: '600', color: colors.textSoft },
  partTextActive: { color: colors.primary },

  // The same height for all three, so the sheet does not jump.
  body:  { height: 372, paddingHorizontal: 16, paddingTop: 12 },
  grid:  { flexDirection: 'row', flexWrap: 'wrap' },
  year:  { width: '25%', height: YEAR_ROW },
  month: { width: '33.33%', height: 64 },

  monthLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthName: { fontSize: 16, fontWeight: '700', color: colors.text },
  week:      { flexDirection: 'row' },
  weekday:   { flex: 1, paddingVertical: 8, fontSize: 13, textAlign: 'center', color: colors.textSoft },
  day:       { flex: 1, height: 46 },

  cell:           { alignItems: 'stretch', justifyContent: 'center', padding: 2 },
  pill:           { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 1.5, borderColor: 'transparent' },
  pillRing:       { borderColor: colors.line },
  pillActive:     { backgroundColor: colors.primary, borderColor: colors.primary },
  cellText:       { fontSize: 15, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  cellOff:        { fontWeight: '400', color: colors.switchOff },
  cellTextActive: { color: colors.onDark },
})
