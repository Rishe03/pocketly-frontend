import type { AppNotification, Pocket, Transaction } from '~/types/models'
import { formatLongDate } from '~/utils/dates'
import { formatPesoTrim } from '~/utils/formatPesoTrim'

// Everything that happened to pockets, for the Pockets tab on Notifications. Pure functions: no
// store, no cookie, no network.
//
// From the server (already loaded): pocket rows in the transaction history (funds added, funds
// withdrawn) and "goal reached" notifications. The server records no row for a pocket being
// created, edited, locked or deleted, so those are kept as short notes on this device only
// (usePocketNotes, a non-secret cookie) when the customer does them in the app.

export type PocketNoteAction = 'created' | 'edited' | 'locked' | 'deleted'

// One per-device note: pocket name, action, amount and time only
export interface PocketNote {
  id: string
  action: PocketNoteAction
  name: string
  amount?: number // the goal (created, edited) in pesos
  until?: string // locked: 'YYYY-MM-DD'
  at: string // 'YYYY-MM-DDTHH:mm', local time
  pocketId?: string
}

export interface PocketEvent {
  key: string
  source: 'server' | 'device'
  icon: 'goal' | 'received' | 'blocked'
  title: string
  body: string
  at: string
  pocketId?: string
}

// A cookie holds about 4 KB, so only the newest notes stay
export const NOTES_MAX = 20
const NAME_MAX = 30

export function addNote(notes: PocketNote[], note: Omit<PocketNote, 'id'>, max = NOTES_MAX): PocketNote[] {
  const name = note.name.trim().slice(0, NAME_MAX)
  const next: PocketNote = { ...note, name, id: `${note.at}-${note.action}-${notes.length}-${name}` }
  return [next, ...notes].slice(0, max)
}

// What the customer changed in the edit form
export function editAction(before: Pocket, changes: { lockUntil: string | null }): 'locked' | 'edited' {
  return changes.lockUntil && changes.lockUntil !== before.lockUntil ? 'locked' : 'edited'
}

function noteEvent(n: PocketNote): PocketEvent {
  const goal = n.amount ? ` · goal ${formatPesoTrim(n.amount)}` : ''
  switch (n.action) {
    case 'created':
      return { key: `note-${n.id}`, source: 'device', icon: 'goal', title: 'Pocket created', body: `${n.name}${goal}`, at: n.at, pocketId: n.pocketId }
    case 'locked':
      return { key: `note-${n.id}`, source: 'device', icon: 'blocked', title: 'Pocket locked', body: `${n.name}${n.until ? ` is locked until ${formatLongDate(n.until)}` : ''}`, at: n.at, pocketId: n.pocketId }
    case 'deleted':
      return { key: `note-${n.id}`, source: 'device', icon: 'blocked', title: 'Pocket deleted', body: n.name, at: n.at }
    default:
      return { key: `note-${n.id}`, source: 'device', icon: 'goal', title: 'Pocket edited', body: `${n.name}${goal}`, at: n.at, pocketId: n.pocketId }
  }
}

// A pocket row of the history: Main Balance to pocket, or pocket to Main Balance
function historyEvent(t: Transaction): PocketEvent {
  const out = t.title === 'Pocket withdrawal'
  const name = t.detail ?? 'a pocket'
  return {
    key: `tx-${t.id}`,
    source: 'server',
    icon: out ? 'blocked' : 'received',
    title: out ? 'Withdrawn from pocket' : 'Added to pocket',
    body: out
      ? `${formatPesoTrim(t.amount)} moved from ${name} to Main Balance`
      : `${formatPesoTrim(t.amount)} moved from Main Balance to ${name}`,
    at: t.at,
    pocketId: t.sourceId
  }
}

// Pocket history rows plus the per-device notes, newest first. "Goal reached" comes from the
// server's own notifications, so it is not repeated here; the Money tab never uses this list.
export function pocketActivity(transactions: Transaction[], notes: PocketNote[]): PocketEvent[] {
  const rows = transactions.filter(t => t.category === 'pockets' && t.status === 'completed' && !t.slip).map(historyEvent)
  return [...rows, ...notes.map(noteEvent)].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
}

export type FeedFilter = 'all' | 'money' | 'pockets'
export type FeedItem
  = { type: 'notification', at: string, n: AppNotification }
    | { type: 'event', at: string, e: PocketEvent }

// The rows of the Notifications list for a tab, newest first. Pocket events (history rows and
// device notes) belong to All and Pockets only, so the Money tab never repeats them; the server's
// own notifications keep their group.
export function notificationFeed(filter: FeedFilter, notifications: AppNotification[], events: PocketEvent[]): FeedItem[] {
  const ns: FeedItem[] = notifications
    .filter(n => filter === 'all' || n.group === filter)
    .map(n => ({ type: 'notification', at: n.at, n }))
  const es: FeedItem[] = filter === 'money' ? [] : events.map(e => ({ type: 'event', at: e.at, e }))
  return [...ns, ...es].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
}
