import { describe, expect, it } from 'vitest'
import type { Pocket, PocketActivity } from '~/types/models'
import { BANNER_MAX, bannerReminders, buildReminders, capReminder, reminderTone, withRead } from '~/utils/reminders'
import { forgetOtpSent, noteOtpSent, otpAgeSeconds, OTP_REUSE_SECONDS } from '~/utils/otp'

const TODAY = '2026-12-13'
const pocket = (id: string, saved: number, target: number, activity: PocketActivity[] = [], lockUntil: string | null = null): Pocket =>
  ({ id, name: `Pocket ${id}`, saved, target, lockUntil, activity })
const input = (over: Partial<Parameters<typeof buildReminders>[0]> = {}) => ({
  pockets: [] as Pocket[],
  today: TODAY,
  goalDateFor: (p: Pocket) => p.lockUntil,
  dailyCap: null as number | null,
  spentToday: 0,
  ...over
})

describe('overspending reminder (today against the daily cap)', () => {
  it('stays quiet below 80% of the cap, with no cap, or with nothing spent', () => {
    expect(capReminder(500, 399, TODAY)).toBeNull()
    expect(capReminder(null, 900, TODAY)).toBeNull()
    expect(capReminder(500, 0, TODAY)).toBeNull()
    expect(capReminder(0, 100, TODAY)).toBeNull()
  })
  it('starts at exactly 80% and links to Insights', () => {
    const r = capReminder(500, 400, TODAY)!
    expect(r).toMatchObject({ kind: 'cap', to: '/stats', id: `cap-${TODAY}-80` })
    expect(r.title).toMatch(/ahead of your plan/i)
    expect(r.body).toContain('80%')
  })
  it('gets a new id for each 10% step, for the cap being reached, and for a new day', () => {
    const ids = [capReminder(500, 400, TODAY)!.id, capReminder(500, 450, TODAY)!.id, capReminder(500, 500, TODAY)!.id, capReminder(500, 400, '2026-12-14')!.id]
    expect(new Set(ids).size).toBe(4)
    expect(capReminder(500, 480, TODAY)!.id).toBe(capReminder(500, 490, TODAY)!.id) // same 10% step
  })
  it('says the cap is used up once spending reaches it', () => {
    expect(capReminder(500, 520, TODAY)!.title).toMatch(/reached/i)
  })
})

describe('buildReminders', () => {
  it('puts the spending reminder first, then goals that are almost there, then pockets that are behind', () => {
    const near = pocket('a', 900, 1000)
    const behind = pocket('b', 100, 5000, [], '2027-06-01')
    const list = buildReminders(input({ pockets: [behind, near], dailyCap: 500, spentToday: 450 }))
    expect(list.map(r => r.kind)).toEqual(['cap', 'near', 'behind'])
    expect(list.every(r => !r.read)).toBe(true)
  })
  it('lists every pocket that is behind its goal date, not only the first', () => {
    const list = buildReminders(input({ pockets: [pocket('b', 100, 5000, [], '2027-06-01'), pocket('c', 50, 4000, [], '2027-03-01')] }))
    expect(list.filter(r => r.kind === 'behind').map(r => r.id.split('-')[1])).toEqual(['b', 'c'])
  })
  it('skips goals that are reached and goals without a target', () => {
    expect(buildReminders(input({ pockets: [pocket('d', 1000, 1000), pocket('e', 10, 0)] }))).toEqual([])
  })
  it('marks the ids it was given as read, and a new situation (new id) as unread again', () => {
    const base = input({ dailyCap: 500, spentToday: 400 })
    const first = buildReminders(base)
    const afterRead = buildReminders(base, [first[0]!.id])
    expect(afterRead[0]!.read).toBe(true)
    const worse = buildReminders({ ...base, spentToday: 460 }, [first[0]!.id])
    expect(worse[0]!.read).toBe(false)
  })
})

describe('banners and read state', () => {
  const base = input({ pockets: [pocket('a', 900, 1000), pocket('f', 850, 1000), pocket('g', 810, 1000)], dailyCap: 500, spentToday: 450 })

  it('shows only the unread reminders, at most BANNER_MAX at a time', () => {
    const list = buildReminders(base)
    expect(list.length).toBeGreaterThan(BANNER_MAX)
    expect(bannerReminders(list)).toHaveLength(BANNER_MAX)
  })
  it('pressing X marks that reminder read: its banner goes, the next one steps up, and the unread count drops by one', () => {
    let seen: string[] = []
    const list = () => buildReminders(base, seen)
    const unread = () => list().filter(r => !r.read).length
    const before = unread()
    const hidden = bannerReminders(list())[0]!
    seen = withRead(seen, [hidden.id], 40)
    expect(bannerReminders(list()).map(r => r.id)).not.toContain(hidden.id)
    expect(bannerReminders(list())).toHaveLength(BANNER_MAX)
    expect(unread()).toBe(before - 1)
    // still in the list (the bell and Notifications), now read
    expect(list().find(r => r.id === hidden.id)?.read).toBe(true)
  })
  it('keeps each id once and never more than the limit', () => {
    expect(withRead(['x'], ['x'], 40)).toEqual(['x'])
    expect(withRead(['x', 'y'], ['z'], 2)).toEqual(['z', 'x'])
  })
  it('styles unread reminders amber and read ones white on Notifications', () => {
    expect(reminderTone({ read: false })).toBe('unread')
    expect(reminderTone({ read: true })).toBe('read')
  })
})

describe('re-entering the code screen', () => {
  it('reuses a code sent less than the reuse window ago, and forgets it after', () => {
    expect(otpAgeSeconds('9171234567', 'forgot_mpin', 1000)).toBeNull()
    noteOtpSent('9171234567', 'forgot_mpin', 1000)
    expect(otpAgeSeconds('9171234567', 'forgot_mpin', 1000 + 12_000)).toBe(12)
    expect(otpAgeSeconds('9171234567', 'register', 1000 + 12_000)).toBeNull()
    expect(otpAgeSeconds('9171234567', 'forgot_mpin', 1000 + OTP_REUSE_SECONDS * 1000)).toBeNull()
    forgetOtpSent('9171234567', 'forgot_mpin')
    expect(otpAgeSeconds('9171234567', 'forgot_mpin', 2000)).toBeNull()
  })
})
