// "Maria Santos" becomes "Maria S."
export const shortName = (full: string) => {
  const parts = full.trim().split(/\s+/)
  if (parts.length < 2) return parts[0] ?? ''
  return `${parts[0]} ${parts[parts.length - 1]![0]}.`
}

// "9171234567" becomes "+63 917 123 4567"
export const formatMobileFull = (digits: string) =>
  `+63 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`

// A 10-digit Pocketly account number for display: "1000000002" becomes "1000 0000 02"
export const formatAccountNumber = (digits: string) => {
  const d = digits.replace(/\D/g, '')
  return [d.slice(0, 4), d.slice(4, 8), d.slice(8)].filter(Boolean).join(' ')
}
