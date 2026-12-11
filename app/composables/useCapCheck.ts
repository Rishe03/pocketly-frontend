import { useAccountStore } from '~/stores/account'

export const useCapCheck = (total: () => number) => {
  const account = useAccountStore()

  const cap = computed(() => account.dailyCap)
  const capText = computed(() => formatPesoTrim(cap.value ?? 0))
  const capLeft = computed(() => account.capLeft ?? 0)
  const state = computed<'none' | 'warn' | 'blocked'>(() => {
    const t = total()
    if (cap.value === null || t === 0) return 'none'
    if (t > capLeft.value) return 'blocked'
    return (account.spentToday + t) / cap.value >= 0.8 ? 'warn' : 'none'
  })
  const usedPercent = computed(() =>
    cap.value ? Math.round(((account.spentToday + total()) / cap.value) * 100) : 0
  )
  const leftAfter = computed(() => Math.max(0, roundPeso(capLeft.value - total())))

  return { cap, capText, capLeft, state, usedPercent, leftAfter }
}
