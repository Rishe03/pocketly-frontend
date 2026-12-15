export interface CashOutDraft {
  sourceId: string // 'main' or a pocket id (bank transfers: always 'main')
  amount: number
  bankId: string // '' for a cashier cash-out
  accountNo: string // bank transfers: the recipient's account number at that bank
  accountName: string // bank transfers: the name on that account
  otpVerified: boolean // the one-time code step passed for this cash-out
  otpToken: string // single-use verification_token returned by POST /auth/verify-otp (memory only)
}

export const emptyCashOutDraft = (): CashOutDraft => ({ sourceId: '', amount: 0, bankId: '', accountNo: '', accountName: '', otpVerified: false, otpToken: '' })

export const useCashOutDraft = () => useState<CashOutDraft>('cash-out-draft', emptyCashOutDraft)
