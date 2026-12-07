export const roundPeso = (n: number) => Math.round(n * 100) / 100

// "1500.5" becomes "1,500.5": digits and one dot only, max 2 decimals, commas every 3 digits
export const formatAmountText = (raw: string) => {
  let cleaned = raw.replace(/[^\d.]/g, '')
  const dot = cleaned.indexOf('.')
  if (dot !== -1) {
    cleaned = cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, '').slice(0, 2)
  }
  const [whole = '', decimals] = cleaned.split('.')
  const grouped = whole
    .slice(0, 9)
    .replace(/^0+(?=\d)/, '')
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return decimals !== undefined ? `${grouped || '0'}.${decimals}` : grouped
}

export const parseAmountText = (text: string) => Number(text.replace(/,/g, '')) || 0

const exact = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const formatPesoExact = (amount: number) => `₱${exact.format(amount)}` // ₱200.00
