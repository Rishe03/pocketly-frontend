const pad = (n: number) => String(n).padStart(2, '0')
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayISO = () => toISODate(new Date())

// 'YYYY-MM-DDTHH:mm' in the device's local time
export const nowISO = () => {
  const d = new Date()
  return `${toISODate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const parseISODate = (iso: string) => {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const parseISODateTime = (iso: string) => {
  const [datePart = '', timePart = '00:00'] = iso.split('T')
  const [y = 0, m = 1, d = 1] = datePart.split('-').map(Number)
  const [h = 0, min = 0] = timePart.split(':').map(Number)
  return new Date(y, m - 1, d, h, min)
}

const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const longDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

// formatMonthDay -> "Oct 12", formatLongDate -> "Dec 15, 2026" (kept off the export lines: the auto-import scanner misreads them)
export const formatMonthDay = (iso: string) => monthDay.format(parseISODate(iso))
export const formatLongDate = (iso: string) => longDate.format(parseISODate(iso))

// Oct 17, 21:56
export const formatDateTime = (iso: string) => {
  const d = parseISODateTime(iso)
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getHours()}:${pad(d.getMinutes())}`
}

// Today, 9:08 (otherwise like formatDateTime)
export const formatAuditTime = (iso: string) => {
  if (iso.slice(0, 10) !== todayISO()) return formatDateTime(iso)
  const d = parseISODateTime(iso)
  return `Today, ${d.getHours()}:${pad(d.getMinutes())}`
}

// 13:00 today, Yesterday, or Oct 18
export const formatNotificationTime = (iso: string) => {
  const d = parseISODateTime(iso)
  const day = iso.slice(0, 10)
  if (day === todayISO()) return `${pad(d.getHours())}:${pad(d.getMinutes())}`
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (day === toISODate(yesterday)) return 'Yesterday'
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`
}

// 'YYYY-MM-DD' moved by n days (n can be negative)
export const addDaysISO = (iso: string, n: number) => {
  const d = parseISODate(iso)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

// Whole days from one 'YYYY-MM-DD' to another (positive when `to` is later)
export const daysBetweenISO = (from: string, to: string) =>
  Math.round((parseISODate(to).getTime() - parseISODate(from).getTime()) / 86_400_000)

// Milliseconds from now until a 'YYYY-MM-DDTHH:mm' local time (negative once it has passed)
export const msUntil = (iso: string) => parseISODateTime(iso).getTime() - Date.now()

// 2 days 4 hours · 3 hours 12 minutes · 12 minutes · less than a minute
export const formatCountdown = (ms: number) => {
  const minutes = Math.max(0, Math.floor(ms / 60_000))
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const mins = minutes % 60
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
  if (days) return hours ? `${unit(days, 'day')} ${unit(hours, 'hour')}` : unit(days, 'day')
  if (hours) return mins ? `${unit(hours, 'hour')} ${unit(mins, 'minute')}` : unit(hours, 'hour')
  return mins ? unit(mins, 'minute') : 'less than a minute'
}
