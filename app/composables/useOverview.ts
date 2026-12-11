import { useAccountStore } from '~/stores/account'

// The signed-in customer's 30-day overview (Home)
export const useOverview = () => {
  const account = useAccountStore()
  return computed(() => computeOverview(account.transactions, todayISO()))
}
