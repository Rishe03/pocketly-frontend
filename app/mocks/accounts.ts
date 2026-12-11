import { addDaysISO, daysBetweenISO, todayISO } from '~/utils/dates'

export interface PocketActivity {
  id: string
  type: 'opening' | 'allocation' | 'withdrawal'
  amount: number // pesos, always positive
  date: string // 'YYYY-MM-DD'
  to?: 'balance' | 'cashier' // withdrawals only
}

export interface Pocket {
  id: string
  name: string
  target: number // pesos
  saved: number // pesos
  lockUntil: string | null // 'YYYY-MM-DD'; no withdrawals before this date
  activity: PocketActivity[] // newest first
}

export interface Transaction {
  id: string
  category: 'cash-in' | 'cash-out' | 'transfers' | 'pockets'
  icon: 'in' | 'out' | 'transfer' | 'bank' | 'pocket'
  title: string
  detail?: string // shown after a bullet, e.g. "Partner Cashier"
  amount: number // pesos, always positive
  sign: '+' | '-' | '' // '' for moves between your own balance and pockets
  status: 'completed' | 'pending' | 'failed' | 'reversed' | 'cancelled'
  at: string // 'YYYY-MM-DDTHH:mm', local time
  reference?: string // cash-in and cash-out requests, e.g. PKT-4816-7730
  mobile?: string // the Pocketly number the request was made for
  balanceAfter?: number // Main Balance right after a completed cash-in
  sourceId?: string // cash-out: 'main' or a pocket id
  fromMain?: boolean // counts toward the daily cap
  bankId?: string // bank transfers: the partner bank
  fee?: number // pesos taken on top of the amount (bank fee)
  peerName?: string // transfers: the other person's full name
  peerMobile?: string // transfers: the other person's number (10 digits)
}

export interface AppNotification {
  id: string
  group: 'money' | 'pockets'
  icon: 'received' | 'blocked' | 'goal'
  title: string
  body: string
  at: string
  read: boolean
}

export interface AuditLog {
  id: string
  kind: 'signed-in' | 'security' | 'warning'
  title: string
  ip: string
  at: string
}

export interface AccountData {
  balance: number
  dailyCap: number | null // pesos, null = no cap
  profile: { email: string, mpinUpdated: string, requireMpin: boolean } // mpinUpdated is 'YYYY-MM-DD' or ''
  pockets: Pocket[]
  transactions: Transaction[]
  notifications: AppNotification[]
  auditLogs: AuditLog[]
}

const IP = '192.168.254.100'

// The Figma demo data is dated around Oct 20, 2026. So that a demo on any later day still shows
// recent activity (30-day overview, Insights chart) and a Locked pocket, every seed date is moved
// forward by the days since then. Dates never land after today, except lock dates.
// Computed in this one place; it only changes at midnight, so server and browser agree.
const SEED_ANCHOR = '2026-10-20'

function shiftSeed(data: AccountData): AccountData {
  const today = todayISO()
  const offset = Math.max(0, daysBetweenISO(SEED_ANCHOR, today))
  if (offset === 0) return data
  const day = (iso: string) => {
    const moved = addDaysISO(iso, offset)
    return moved > today ? today : moved
  }
  const at = (iso: string) => `${day(iso.slice(0, 10))}${iso.slice(10)}`
  return {
    ...data,
    profile: { ...data.profile, mpinUpdated: data.profile.mpinUpdated ? day(data.profile.mpinUpdated) : '' },
    pockets: data.pockets.map(p => ({
      ...p,
      lockUntil: p.lockUntil ? addDaysISO(p.lockUntil, offset) : null,
      activity: p.activity.map(a => ({ ...a, date: day(a.date) }))
    })),
    transactions: data.transactions.map(t => ({ ...t, at: at(t.at) })),
    notifications: data.notifications.map(n => ({ ...n, at: at(n.at) })),
    auditLogs: data.auditLogs.map(a => ({ ...a, at: at(a.at) }))
  }
}

// The demo customer starts with the data from the Figma design.
// Everyone else (new sign-ups) starts empty.
export const seedAccount = (mobile: string): AccountData =>
  mobile === '9171234567'
    ? shiftSeed({
        balance: 4250.75,
        dailyCap: 500,
        profile: { email: 'ana.santos@example.com', mpinUpdated: '2026-10-27', requireMpin: true },
        pockets: [
          {
            id: 'tuition',
            name: 'Tuition',
            target: 30000,
            saved: 6000,
            lockUntil: '2026-12-15',
            activity: [
              { id: 't3', type: 'allocation', amount: 1000, date: '2026-10-12' },
              { id: 't2', type: 'allocation', amount: 500, date: '2026-10-05' },
              { id: 't1', type: 'opening', amount: 4500, date: '2026-09-20' }
            ]
          },
          {
            id: 'laptop',
            name: 'Laptop',
            target: 45000,
            saved: 12500,
            lockUntil: null,
            activity: [
              { id: 'l2', type: 'allocation', amount: 2500, date: '2026-09-30' },
              { id: 'l1', type: 'opening', amount: 10000, date: '2026-08-14' }
            ]
          },
          {
            id: 'emergency',
            name: 'Emergency',
            target: 5000,
            saved: 3000,
            lockUntil: null,
            activity: [{ id: 'e1', type: 'opening', amount: 3000, date: '2026-07-02' }]
          },
          {
            id: 'org-trip',
            name: 'Org Trip',
            target: 7500,
            saved: 2250,
            lockUntil: null,
            activity: [
              { id: 'o2', type: 'allocation', amount: 1000, date: '2026-10-20' },
              { id: 'o1', type: 'opening', amount: 1250, date: '2026-10-01' }
            ]
          }
        ],
        transactions: [
          { id: 'x1', category: 'cash-in', icon: 'in', title: 'Cash-in', detail: 'Partner Cashier', amount: 500, sign: '+', status: 'completed', at: '2026-10-17T21:56' },
          { id: 'x2', category: 'transfers', icon: 'transfer', title: 'To Lhyzl D.', amount: 50, sign: '-', status: 'completed', at: '2026-10-17T18:00' },
          { id: 'x3', category: 'pockets', icon: 'pocket', title: 'Pocket deposit', detail: 'Tuition', amount: 500, sign: '', status: 'completed', at: '2026-10-14T12:18' },
          { id: 'x4', category: 'cash-out', icon: 'out', title: 'Cash-out', detail: 'Tuition Pocket', amount: 500, sign: '-', status: 'completed', at: '2026-10-09T07:01' },
          { id: 'x5', category: 'transfers', icon: 'bank', title: 'Bank transfer', detail: 'LandBank', amount: 600, sign: '-', status: 'pending', at: '2026-10-09T05:48' },
          { id: 'x6', category: 'transfers', icon: 'transfer', title: 'To Krischelle A.', amount: 550, sign: '', status: 'failed', at: '2026-10-01T19:56' },
          { id: 'x7', category: 'cash-out', icon: 'out', title: 'Cash-out', detail: 'Partner Cashier', amount: 700, sign: '', status: 'reversed', at: '2026-09-24T14:12' },
          { id: 'x8', category: 'transfers', icon: 'transfer', title: 'From Earl C.', amount: 500, sign: '+', status: 'completed', at: '2026-09-24T10:10' }
        ],
        notifications: [
          { id: 'n2', group: 'money', icon: 'blocked', title: 'Daily cap reached', body: 'You have reached your ₱500.00 daily cap. Spending is blocked until 12:00 AM.', at: '2026-10-19T23:11', read: false },
          { id: 'n1', group: 'money', icon: 'received', title: 'You received money', body: 'You received ₱300.00 from Krischelle A. It is now in your Main Balance.', at: '2026-10-19T13:00', read: false },
          { id: 'n3', group: 'pockets', icon: 'goal', title: 'Halfway there', body: 'Your Emergency pocket is now at 60% of its goal.', at: '2026-10-18T16:30', read: false },
          { id: 'n4', group: 'money', icon: 'received', title: 'You received money', body: 'You received ₱120.00 from Krischelle A.', at: '2026-10-18T09:15', read: false }
        ],
        auditLogs: [
          { id: 'a1', kind: 'signed-in', title: 'Signed in', ip: IP, at: '2026-10-19T09:08' },
          { id: 'a2', kind: 'security', title: 'Daily cap changed to ₱500', ip: IP, at: '2026-10-16T06:16' },
          { id: 'a3', kind: 'warning', title: 'Failed MPIN attempt', ip: IP, at: '2026-10-12T18:19' },
          { id: 'a4', kind: 'security', title: 'MPIN required for withdrawals: on', ip: IP, at: '2026-10-09T11:48' },
          { id: 'a5', kind: 'security', title: 'MPIN changed', ip: IP, at: '2026-10-03T07:11' },
          { id: 'a6', kind: 'signed-in', title: 'Signed in', ip: IP, at: '2026-10-01T07:19' }
        ]
      })
    : {
        balance: 0,
        dailyCap: null,
        profile: { email: '', mpinUpdated: '', requireMpin: true },
        pockets: [],
        transactions: [],
        notifications: [],
        auditLogs: []
      }
