// Shared colours. Two sets to compare: the purple one, and the navy, teal and gold of the first
// version. Each has one accent (`primary`); green and red only carry meaning.
// On the web, add ?colors=classic or ?colors=purple to the address to see a set in that tab.
import { Platform } from 'react-native'

const DEFAULT = 'purple'

const shared = {
  card:        '#FFFFFF',
  text:        '#111827',
  textSoft:    '#5B6472',
  onDark:      '#FFFFFF',
  good:        '#15803D',
  warn:        '#A16207',
  bad:         '#DC2626',
}

const sets = {
  purple: {
    deep:        '#1B0B52', // dark background: start, end, and the lights in the middle and on the sides
    deepEnd:     '#4C1FB0',
    glow:        '#7C3FFF',
    glowLeft:    '#2F6F8F',
    glowRight:   '#8A4A5E',
    primary:     '#6D2FE0',
    primarySoft: '#F1EBFF',
    primaryOff:  '#E4DCF7', // a button that cannot be tapped yet
    page:        '#F7F4FD',
    line:        '#EAE5F4',
    violet:      '#7F45F2', // filled shapes on the dark background
    onDarkSoft:  '#D9DCF2',
    cents:       '#BFA8F5',
    track:       '#3A2479', // behind the two QR tabs
    lit:         '#A987FF', // switches and the keyboard ring on the dark background
    artBack:     'rgba(190,160,255,0.28)', // landing page: the card behind and the small label
    artLabel:    '#8F74D8',
    shade:       'rgba(20,8,60,0.62)', // around the camera square
    cta:         '#7F45F2', // main button: on the landing page, then on the number pad pages
    onCta:       '#FFFFFF',
    padCta:      '#FFFFFF',
    onPadCta:    '#111827',
    action:      'rgba(255,255,255,0.16)', // round buttons on Home
    onAction:    '#FFFFFF',
  },
  classic: {
    deep:        '#0A1628',
    deepEnd:     '#1C2736',
    glow:        '#26364B',
    glowLeft:    '#1C2736',
    glowRight:   '#1C2736',
    primary:     '#0B7F7A', // the old teal #0E9E98, darker so white text on it is easy to read
    primarySoft: '#E8F7F5',
    primaryOff:  '#D3E6E4',
    page:        '#F4F6F9',
    line:        '#E3E8EE',
    violet:      '#0E9E98',
    onDarkSoft:  '#C3CAD5',
    cents:       '#9CA8B8',
    track:       '#32425A',
    lit:         '#0E9E98',
    artBack:     '#374151',
    artLabel:    '#4B5A70',
    shade:       'rgba(10,22,40,0.66)',
    cta:         '#F5C842',
    onCta:       '#0A1628',
    padCta:      '#F5C842',
    onPadCta:    '#0A1628',
    action:      '#F5C842',
    onAction:    '#0A1628',
  },
}

// The choice stays in its browser tab, so two tabs can show the two sets side by side.
function chosen() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return DEFAULT
  try {
    const asked = new URLSearchParams(window.location.search).get('colors')
    if (sets[asked]) window.sessionStorage.setItem('colors', asked)
    const saved = window.sessionStorage.getItem('colors')
    return sets[saved] ? saved : DEFAULT
  } catch {
    return DEFAULT
  }
}

export const colors = { ...shared, ...sets[chosen()] }
