// "Krischelle Ann M. Mernilo" becomes "Krischelle M."
export const shortName = (full: string) => {
  const parts = full.trim().split(/\s+/)
  if (parts.length < 2) return parts[0] ?? ''
  return `${parts[0]} ${parts[parts.length - 1]![0]}.`
}

// "9171234567" becomes "+63 917 123 4567"
export const formatMobileFull = (digits: string) =>
  `+63 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`

// Simulated account number built from the mobile number: "4821 7730 15"
export const accountNumber = (mobile: string) => {
  const d = `48${mobile.slice(-8)}`
  return `${d.slice(0, 4)} ${d.slice(4, 8)} ${d.slice(8)}`
}
