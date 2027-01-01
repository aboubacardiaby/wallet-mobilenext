// Turns a scanned QR code into the parameters of the Send Money screen.
export function qrPayment(scan, user, countries) {
  const phone = scan?.recipient?.phone_number
  if (!phone) return { error: 'Invalid QR data' }
  if (phone === user?.phone_number) return { error: 'This is your own QR code' }

  // Longest code first, so +1xxx countries are not read as +1.
  const country = [...countries]
    .sort((a, b) => b.dial.length - a.dial.length)
    .find(c => phone.startsWith(c.dial))
  const amount = Number(scan.amount) > 0 ? Number(scan.amount) : null
  const params = { to_phone: phone, to_name: scan.recipient.full_name || '', delivery: 'wallet', country_name: country?.name }

  // Send Money takes the amount in the payer's currency, so only fill it in when both match.
  if (amount && scan.currency && scan.currency === user?.home_currency) {
    return { params: { ...params, amount: String(amount) } }
  }
  return {
    params: { ...params, amount: '' },
    note: amount ? `They asked for ${amount.toLocaleString()} ${scan.currency || ''}`.trim() : null,
  }
}
