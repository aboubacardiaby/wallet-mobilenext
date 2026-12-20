import { useRef } from 'react'
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import Spinner from './Spinner'

// Reads one QR code with the camera, then calls onScan(text). Phones only.
export default function QRScanner({ onScan }) {
  const [permission, requestPermission] = useCameraPermissions()
  const scanned = useRef(false)   // the camera reports the same code many times a second

  if (!permission) return <View style={s.box}><Spinner /></View>
  if (!permission.granted) {
    return (
      <View style={s.box}>
        <Text style={s.text}>Kalipeh needs the camera to scan a code.</Text>
        <TouchableOpacity style={s.btn} onPress={permission.canAskAgain ? requestPermission : () => Linking.openSettings()}>
          <Text style={s.btnText}>{permission.canAskAgain ? 'Allow camera' : 'Open settings'}</Text>
        </TouchableOpacity>
      </View>
    )
  }
  return (
    <CameraView
      style={s.camera}
      facing="back"
      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
      onBarcodeScanned={({ data }) => {
        if (scanned.current) return
        scanned.current = true
        onScan(data)
      }}
    />
  )
}

const s = StyleSheet.create({
  camera:  { width: '100%', aspectRatio: 1, borderRadius: 16, overflow: 'hidden' },
  box:     { width: '100%', aspectRatio: 1, borderRadius: 16, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  text:    { fontSize: 14, color: '#374151', textAlign: 'center' },
  btn:     { backgroundColor: '#4F46E5', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 20 },
  btnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
})
