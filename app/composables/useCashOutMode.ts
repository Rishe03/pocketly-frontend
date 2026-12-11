import { findBank } from '~/mocks/banks'

export const useCashOutMode = () => {
  const draft = useCashOutDraft()
  const bank = computed(() => (draft.value.bankId ? findBank(draft.value.bankId) : undefined))
  const isBank = computed(() => !!bank.value)
  const title = computed(() => (isBank.value ? 'Bank Transfer' : 'Cash-out'))
  const fee = computed(() => bank.value?.fee ?? 0)
  const viaName = computed(() => bank.value?.name ?? 'Partner cashier')
  return { draft, bank, isBank, title, fee, viaName }
}
