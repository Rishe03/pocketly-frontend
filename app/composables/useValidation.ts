export const useValidation = () => {
  const digitsOnly = (value: string) => value.replace(/\D/g, '')

  // Shows 917 123 4567 as the user types. A leading 0 is dropped,
  // because the +63 box already covers the country code.
  const formatMobile = (value: string) => {
    const d = digitsOnly(value).replace(/^0/, '').slice(0, 10)
    return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 10)].filter(Boolean).join(' ')
  }

  // Philippine mobile: 10 digits after +63, starting with 9
  const isValidMobile = (value: string) => /^9\d{9}$/.test(digitsOnly(value))

  const isValidMpin = (value: string) => /^\d{4}$/.test(value)

  // Easy-to-guess MPINs: one repeated digit (0000), straight runs (1234, 4321), repeated pairs (1212)
  const isWeakMpin = (value: string) => {
    if (!/^\d{4}$/.test(value)) return false
    const d = value.split('').map(Number)
    const allSame = d.every(n => n === d[0])
    const ascending = d.every((n, i) => i === 0 || n === d[i - 1]! + 1)
    const descending = d.every((n, i) => i === 0 || n === d[i - 1]! - 1)
    const repeatedPair = value.slice(0, 2) === value.slice(2)
    return allSame || ascending || descending || repeatedPair
  }

  // 2-60 characters: letters, spaces, dots, apostrophes and hyphens only
  const isValidName = (value: string) => {
    const v = value.trim().replace(/\s+/g, ' ')
    return v.length >= 2 && v.length <= 60 && /^\p{L}[\p{L}\p{M} .'-]*$/u.test(v)
  }

  const isValidEmail = (value: string) => {
    const v = value.trim()
    return v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
  }

  return {
    digitsOnly,
    formatMobile,
    isValidMobile,
    isValidMpin,
    isWeakMpin,
    isValidName,
    isValidEmail
  }
}

// Shown, never enforced: an easy MPIN is the customer's own choice, so they are told once and
// may keep it by entering it again.
export const WEAK_MPIN_NOTE = 'This MPIN is easy to guess. You can still use it: enter it again to confirm, or choose another.'
