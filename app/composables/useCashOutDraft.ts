export interface CashOutDraft {
  sourceId: string // 'main' or a pocket id
  amount: number
  bankId: string // '' for a cashier cash-out
}

export const useCashOutDraft = () =>
  useState<CashOutDraft>('cash-out-draft', () => ({ sourceId: '', amount: 0, bankId: '' }))
