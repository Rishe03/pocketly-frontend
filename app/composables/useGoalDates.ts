import type { Pocket } from '~/types/models'

// The date each pocket should be finished by, chosen on the Goal timeline.
// The backend has no field for it yet, so it is kept in a cookie on this device
// (pocket id -> 'YYYY-MM-DD'; nothing secret). Without one, the pocket's unlock date is used.
export const useGoalDates = () => {
  const dates = useCookie<Record<string, string>>('pocketly_goal_dates', {
    default: () => ({}),
    sameSite: 'strict',
    maxAge: 60 * 60 * 24 * 365,
    secure: !import.meta.dev
  })

  const goalDateFor = (pocket: Pocket): string | null => dates.value[pocket.id] ?? pocket.lockUntil
  const isCustom = (pocketId: string) => pocketId in dates.value

  function setGoalDate(pocketId: string, date: string | null) {
    const next = Object.fromEntries(Object.entries(dates.value).filter(([id]) => id !== pocketId))
    if (date) next[pocketId] = date
    dates.value = next
  }

  return { goalDateFor, isCustom, setGoalDate }
}
