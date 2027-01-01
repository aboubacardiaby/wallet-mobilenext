import { useEffect, useRef } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, Linking, Platform } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'

// expo-camera 15 still reads the old prop names in the browser. Phones use the new ones.
const webProps = (onScan) => Platform.OS === 'web' ? {
  type: 'back',
  barCodeScannerSettings: { barCodeTypes: ['qr'], interval: 250 },
  onBarCodeScanned: ({ nativeEvent }) => onScan(nativeEvent),
} : {}

// Shows the camera and calls onScan once with the text of the first QR code it sees.
export default function QRScanner({ onScan, onClose }) {
  const [permission, requestPermission] = useCameraPermissions()
  const done = useRef(false)

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) requestPermission()
    // Ask once when the scanner opens, not again after the user answers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!permission])

  const handleScan = ({ data }) => {
    if (done.current || !data) return
    done.current = true
    onScan(data)
  }

  const blocked = permission && !permission.granted && !permission.canAskAgain

  return (
    <View style={s.wrap}>
      {permission?.granted ? (
        <View style={s.box}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handleScan}
            {...webProps(handleScan)}
          />
          <View style={s.frame} pointerEvents="none" />
        </View>
      ) : permission ? (
        <View style={[s.box, s.message]}>
          <Text style={s.text}>Allow the camera to scan a QR code.</Text>
          {/* After a refusal the phone no longer asks, so only its settings can change it. */}
          {blocked && Platform.OS === 'web'
            ? <Text style={s.text}>Turn it on in your browser settings.</Text>
            : (
              <TouchableOpacity onPress={blocked ? () => Linking.openSettings() : requestPermission}>
                <Text style={s.link}>{blocked ? 'Open settings' : 'Allow camera'}</Text>
              </TouchableOpacity>
            )}
        </View>
      ) : <View style={s.box} />}
      <TouchableOpacity onPress={onClose} style={s.close}>
        <Text style={s.link}>Close camera</Text>
      </TouchableOpacity>
    </View>
  )
}

const s = StyleSheet.create({
  wrap:    { width: '100%' },
  box:     { width: '100%', height: 280, borderRadius: 14, overflow: 'hidden', backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  frame:   { width: 180, height: 180, borderWidth: 3, borderColor: '#fff', borderRadius: 20 },
  message: { backgroundColor: '#F3F4F6', padding: 20, gap: 12 },
  text:    { fontSize: 14, color: '#374151', textAlign: 'center' },
  close:   { alignItems: 'center', paddingTop: 12 },
  link:    { fontSize: 14, fontWeight: '700', color: '#6D2FE0' },
})
