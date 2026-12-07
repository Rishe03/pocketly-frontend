const trimmed = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

export const formatPesoTrim = (amount: number) => `₱${trimmed.format(amount)}`
