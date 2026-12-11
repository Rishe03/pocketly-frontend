import { todayISO } from '~/utils/dates'
import type { Pocket } from '~/mocks/accounts'

// Locked until the lock date arrives: that day itself is already free
export const isPocketLocked = (pocket: Pocket) =>
  pocket.lockUntil !== null && pocket.lockUntil > todayISO()

// Pocket names: 2-24 letters, numbers and simple punctuation, unique per customer (case-insensitive)
export const POCKET_NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} .,'&()-]*$/u
export const cleanPocketName = (name: string) => name.trim().replace(/\s+/g, ' ')
