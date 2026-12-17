import { describe, expect, it } from 'vitest'
import type { AppNotification, Pocket, Transaction } from '~/types/models'
import { addNote, editAction, NOTES_MAX, notificationFeed, pocketActivity } from '~/utils/pocketActivity'
import type { PocketNote } from '~/utils/pocketActivity'
import { bannerReminders, buildReminders, reminderTone, withRead } from '~/utils/reminders'

const tx = (id: string, title: string, at: string, over: Partial<Transaction> = {}): Transaction => ({
  id, category: 'pockets', icon: 'pocket', title, detail: 'Heartopia Top-up', amount: 250, sign: '', status: 'completed', at, sourceId: 'p1', ...over
})
const notif = (id: string, group: AppNotification['group'], at: string): AppNotification => ({
  id, group, kind: group === 'pockets' ? 'goal' : 'transfer', icon: group === 'pockets' ? 'goal' : 'received', title: `n-${id}`, body: '', at, read: false
})
const note = (action: PocketNote['action'], at: string, over: Partial<PocketNote> = {}): PocketNote =>
  ({ id: `${action}-${at}`, action, name: 'Laptop', at, ...over })

describe('pocket activity list', () => {
  it('turns pocket history rows into added / withdrawn rows, newest first', () => {
    const list = pocketActivity([
      tx('1', 'Pocket deposit', '2026-12-10T09:00'),
      tx('2', 'Pocket withdrawal', '2026-12-12T09:00'),
      tx('3', 'Cash-in', '2026-12-13T09:00', { category: 'cash-in', icon: 'in' })
    ], [])
    expect(list.map(e => e.title)).toEqual(['Withdrawn from pocket', 'Added to pocket'])
    expect(list[1]!.body).toBe('₱250 moved from Main Balance to Heartopia Top-up')
    expect(list[0]!.body).toBe('₱250 moved from Heartopia Top-up to Main Balance')
    expect(list.every(e => e.source === 'server')).toBe(true)
  })
  it('skips pending, failed and slip rows', () => {
    expect(pocketActivity([tx('1', 'Pocket deposit', '2026-12-10T09:00', { status: 'pending' }), tx('2', 'Pocket deposit', '2026-12-10T10:00', { slip: true })], [])).toEqual([])
  })
  it('adds the per-device notes (created, edited, locked, deleted) in time order', () => {
    const list = pocketActivity([tx('1', 'Pocket deposit', '2026-12-11T09:00')], [
      note('created', '2026-12-10T08:00', { amount: 20000 }),
      note('locked', '2026-12-12T08:00', { until: '2027-03-01' }),
      note('edited', '2026-12-13T08:00'),
      note('deleted', '2026-12-14T08:00')
    ])
    expect(list.map(e => e.title)).toEqual(['Pocket deleted', 'Pocket edited', 'Pocket locked', 'Added to pocket', 'Pocket created'])
    expect(list.filter(e => e.source === 'device')).toHaveLength(4)
    expect(list[4]!.body).toBe('Laptop · goal ₱20,000')
    expect(list[2]!.body).toContain('Mar 1, 2027')
  })
  it('keeps at most 20 notes, newest first, with the name cut short', () => {
    let notes: PocketNote[] = []
    for (let i = 0; i < 25; i++) notes = addNote(notes, { action: 'edited', name: 'x'.repeat(50), at: `2026-12-10T10:${String(i).padStart(2, '0')}` })
    expect(notes).toHaveLength(NOTES_MAX)
    expect(notes[0]!.at).toBe('2026-12-10T10:24')
    expect(notes[0]!.name).toHaveLength(30)
    expect(new Set(notes.map(n => n.id)).size).toBe(NOTES_MAX)
  })
  it('calls a new unlock date "locked" and anything else "edited"', () => {
    const p = { id: 'p', name: 'A', saved: 0, target: 100, lockUntil: null, activity: [] } as Pocket
    expect(editAction(p, { lockUntil: '2027-01-01' })).toBe('locked')
    expect(editAction(p, { lockUntil: null })).toBe('edited')
    expect(editAction({ ...p, lockUntil: '2027-01-01' }, { lockUntil: '2027-01-01' })).toBe('edited')
  })
})

describe('Notifications tabs', () => {
  const ns = [notif('a', 'money', '2026-12-13T10:00'), notif('b', 'pockets', '2026-12-13T12:00'), notif('c', 'account', '2026-12-13T09:00')]
  const events = pocketActivity([tx('1', 'Pocket deposit', '2026-12-13T11:00')], [note('created', '2026-12-13T13:00')])
  it('All has everything, newest first', () => {
    const feed = notificationFeed('all', ns, events)
    expect(feed.map(i => i.at)).toEqual(['2026-12-13T13:00', '2026-12-13T12:00', '2026-12-13T11:00', '2026-12-13T10:00', '2026-12-13T09:00'])
  })
  it('Pockets has pocket notifications and pocket events', () => {
    expect(notificationFeed('pockets', ns, events).map(i => i.type)).toEqual(['event', 'notification', 'event'])
  })
  it('Money never repeats pocket events', () => {
    const feed = notificationFeed('money', ns, events)
    expect(feed).toHaveLength(1)
    expect(feed.every(i => i.type === 'notification')).toBe(true)
  })
})

describe('read reminders stay in the list', () => {
  const pockets = [{ id: 'a', name: 'A', saved: 900, target: 1000, lockUntil: null, activity: [] } as Pocket]
  const input = { pockets, today: '2026-12-13', goalDateFor: () => null, dailyCap: 500, spentToday: 450 }
  it('keeps a read reminder, switches it to the read style and drops it from the banners', () => {
    const first = buildReminders(input)
    const id = first[0]!.id
    const after = buildReminders(input, withRead([], [id], 40))
    expect(after).toHaveLength(first.length)
    const r = after.find(x => x.id === id)!
    expect(reminderTone(r)).toBe('read')
    expect(bannerReminders(after).some(x => x.id === id)).toBe(false)
    expect(reminderTone(after.find(x => x.id !== id)!)).toBe('unread')
  })
  it('Mark all read turns every reminder read without removing any', () => {
    const list = buildReminders(input)
    const all = buildReminders(input, withRead([], list.map(r => r.id), 40))
    expect(all).toHaveLength(list.length)
    expect(all.every(r => reminderTone(r) === 'read')).toBe(true)
    expect(bannerReminders(all)).toEqual([])
  })
})
