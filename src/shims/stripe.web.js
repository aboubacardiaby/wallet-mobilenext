// Web stand-in for @stripe/stripe-react-native, which only supports Android and iOS.
// metro.config.js swaps it in for web builds; native builds use the real package.
// It lets the app load in a browser. Every payment call returns an error.
const unavailable = async () => ({
  error: { code: 'Failed', message: 'Payments are not available in the web version.' },
})

const stripe = {
  createPaymentMethod: unavailable,
  confirmPayment: unavailable,
  collectBankAccountForPayment: unavailable,
}

export const StripeProvider = ({ children }) => children
export const CardField = () => null
export const useStripe = () => stripe
