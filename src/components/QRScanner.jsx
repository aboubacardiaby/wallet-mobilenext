// Fills its parent with the camera and calls onScan once with the first QR code it sees.
import { useEffect, useRef } from 'react'
import { AccessibilityInfo, Animated, Easing, View, Text, TouchableOpacity, StyleSheet, Linking, Platform } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { Camera } from 'lucide-react-native'
import { colors } from '../theme/colors'

// expo-camera 15 still reads the old prop names in the browser. Phones use the new ones.
const webProps = (onScan) => Platform.OS === 'web' ? {
  type: 'back',
  barCodeScannerSettings: { barCodeTypes: ['qr'], interval: 250 },
  onBarCodeScanned: ({ nativeEvent }) => onScan(nativeEvent),
} : {}

// `active` turns the camera off while a result is shown or another page is open.
export default function QRScanner({ onScan, active = true }) {
  const [permission, requestPermission] = useCameraPermissions()
  const done = useRef(false)

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) requestPermission()
    // Ask once when the scanner opens, not again after the user answers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!permission])

  // Each time the camera comes back it may read one new code.
  useEffect(() => { if (active) done.current = false }, [active])

  const handleScan = ({ data }) => {
    if (done.current || !data) return
    done.current = true
    onScan(data)
  }

  const blocked = permission && !permission.granted && !permission.canAskAgain

  if (permission && !permission.granted) {
    return (
      <View style={[StyleSheet.absoluteFill, s.message]}>
        <Camera size={48} color={colors.onDark} strokeWidth={1.5} />
        <Text style={s.text}>Allow the camera to scan a QR code.</Text>
        {/* After a refusal the phone no longer asks, so only its settings can change it. */}
        {blocked && Platform.OS === 'web'
          ? <Text style={s.text}>Turn it on in your browser settings.</Text>
          : (
            <TouchableOpacity style={s.btn} onPress={blocked ? () => Linking.openSettings() : requestPermission} activeOpacity={0.8} accessibilityRole="button">
              <Text style={s.btnText}>{blocked ? 'Open settings' : 'Allow camera'}</Text>
            </TouchableOpacity>
          )}
      </View>
    )
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      {permission?.granted && active && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={handleScan}
          {...webProps(handleScan)}
        />
      )}
      {/* Dark around the frame, clear inside it. */}
      <View style={[StyleSheet.absoluteFill, s.noTouch]}>
        <View style={[s.shade, s.flex]} />
        <View style={s.middle}>
          <View style={[s.shade, s.flex]} />
          <View style={s.frame}>
            <View style={[s.corner, s.tl]} /><View style={[s.corner, s.tr]} />
            {active && <ScanLight />}
            <View style={[s.corner, s.bl]} /><View style={[s.corner, s.br]} />
          </View>
          <View style={[s.shade, s.flex]} />
        </View>
        <View style={[s.shade, s.below]}>
          <Text style={s.text}>Point at a Kalipeh QR code</Text>
        </View>
      </View>
    </View>
  )
}

// People who turned animations off on their phone see no moving line.
let still = false
AccessibilityInfo.isReduceMotionEnabled?.().then(on => { still = !!on }).catch(() => {})

// A soft line that drops through the frame while the camera looks for a code.
function ScanLight() {
  const way = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (still) return
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(way, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' }),
      Animated.delay(300),
    ]))
    loop.start()
    return () => loop.stop()
  }, [way])
  return (
    <Animated.View style={[s.light, {
      opacity: way.interpolate({ inputRange: [0, 0.15, 0.85, 1], outputRange: [0, 1, 1, 0] }),
      transform: [{ translateY: way.interpolate({ inputRange: [0, 1], outputRange: [20, FRAME - 20] }) }],
    }]} />
  )
}

const FRAME = 250
const s = StyleSheet.create({
  flex:    { flex: 1 },
  noTouch: { pointerEvents: 'none' },
  shade:   { backgroundColor: colors.shade },
  middle:  { flexDirection: 'row', height: FRAME },
  below:   { flex: 1.5, alignItems: 'center', paddingTop: 24 },
  frame:   { width: FRAME, height: FRAME },
  light:   { position: 'absolute', top: 0, left: 20, right: 20, height: 2, borderRadius: 1, backgroundColor: colors.lit },
  corner:  { position: 'absolute', width: 44, height: 44, borderColor: colors.onDark },
  tl:      { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 20 },
  tr:      { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 20 },
  bl:      { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 20 },
  br:      { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 20 },
  message: { alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32, paddingBottom: 140 },
  text:    { fontSize: 16, lineHeight: 22, color: colors.onDark, textAlign: 'center' },
  btn:     { minHeight: 48, paddingHorizontal: 28, borderRadius: 24, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '600', color: colors.primary },
})
