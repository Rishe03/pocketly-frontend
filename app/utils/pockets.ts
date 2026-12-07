import type { Pocket } from '~/mocks/accounts'

// Locked until the lock date arrives: that day itself is already free
export const isPocketLocked = (pocket: Pocket) =>
  pocket.lockUntil !== null && pocket.lockUntil > todayISO()
