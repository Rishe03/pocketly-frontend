export function formatPeso(
  amount: number,
  options: { decimals?: number, space?: boolean } = {}
) {
  const { decimals = 2, space = false } = options

  const number = new Intl.NumberFormat('en-PH', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(Math.abs(amount))

  return `${amount < 0 ? '-' : ''}₱${space ? ' ' : ''}${number}`
}
