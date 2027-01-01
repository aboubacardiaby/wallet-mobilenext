// Every colour of the app. Screens use these names and never write a colour themselves.
// One accent (`primary`); green, amber and red only carry meaning.
export const colors = {
  card:        '#FFFFFF',
  text:        '#111827',
  textSoft:    '#5B6472',
  onDark:      '#FFFFFF',
  good:        '#15803D',
  warn:        '#A16207',
  bad:         '#DC2626',
  badSoft:     '#FEF2F2', // behind a red icon
  badOnDark:   '#FECACA', // an error on the dark background

  deep:        '#1B0B52', // dark background: start, end, and the lights in the middle and on the sides
  deepEnd:     '#4C1FB0',
  glow:        '#7C3FFF',
  glowLeft:    '#2F6F8F',
  glowRight:   '#8A4A5E',
  primary:     '#6D2FE0',
  primarySoft: '#F1EBFF',
  primaryOff:  '#E4DCF7', // a button that cannot be tapped yet
  page:        '#FFFFFF', // the same as the cards, so a page is one even surface
  tint:        '#F7F4FD', // a light fill for what stands on white: PIN boxes, locked fields
  line:        '#EAE5F4', // between rows, and around what you type in
  edge:        '#F0EBF9', // around cards: a very soft line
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
  glass:       'rgba(255,255,255,0.16)', // buttons and boxes on the dark background
  glassLine:   'rgba(255,255,255,0.3)', // their border, and a button there that cannot be tapped yet
  overlay:     'rgba(17,10,45,0.5)', // behind a sheet
  switchOff:   '#C3C8D6',
}
