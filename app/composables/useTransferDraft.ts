export interface TransferDraft {
  toMobile: string // 10 digits after +63
  amount: number
}

export const useTransferDraft = () =>
  useState<TransferDraft>('transfer-draft', () => ({ toMobile: '', amount: 0 }))
