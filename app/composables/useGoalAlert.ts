import { useAccountStore } from '~/stores/account'
import type { Pocket } from '~/types/models'
import type { GoalOutlook } from '~/utils/goalPlan'

export interface GoalAlert {
  pocket: Pocket
  outlook: GoalOutlook
  overspending: boolean
}

// Home: the one goal most worth a look. It shows when a pocket is behind its goal date,
// or when the customer is overspending (then the least-finished active pocket is suggested).
export const useGoalAlert = () => {
  const account = useAccountStore()
  const overview = useOverview()
  const { goalDateFor } = useGoalDates()

  return computed<GoalAlert | null>(() => {
    const today = todayISO()
    const overspending = isOverspending(overview.value, account.dailyCap, account.spentToday)
    const outlooks = account.pockets
      .map(pocket => ({ pocket, outlook: goalOutlook(pocket, today, goalDateFor(pocket)) }))
      .filter(x => x.outlook.status !== 'complete')
    const behind = outlooks.find(x => x.outlook.status === 'behind')
    if (behind) return { ...behind, overspending }
    if (!overspending || outlooks.length === 0) return null
    const furthest = [...outlooks].sort((a, b) => a.pocket.saved / a.pocket.target - b.pocket.saved / b.pocket.target)[0]!
    return { ...furthest, overspending }
  })
}
