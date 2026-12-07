import type { Pocket, Transaction } from '~/types'

export const account = {
  userName: 'Ana Santos',
  balance: 2500,
  last4: '1234',
  capLimit: 500,
  capUsed: 200
}

export const pockets: Pocket[] = [
  { id: 'laptop', name: 'Laptop', saved: 6000, goal: 30000, locked: true },
  { id: 'emergency', name: 'Emergency', saved: 1500, goal: 5000, locked: false }
]

export const transactions: Transaction[] = [
  { id: 't1', title: 'Sent to Ben D.', date: 'Today, 9:12 AM', amount: -200, kind: 'sent' },
  { id: 't2', title: 'Cash in', date: 'Yesterday, 4:30 PM', amount: 1000, kind: 'in' },
  { id: 't3', title: 'Laptop pocket', date: 'Mon, 10:05 AM', amount: -500, kind: 'pocket' }
]
