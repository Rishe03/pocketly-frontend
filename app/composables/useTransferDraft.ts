export interface TransferDraft {
  toAccount: string // the recipient's 10-digit Pocketly account number
  toName: string // their name when known (from an earlier transfer), else ''
  amount: number
  note: string // optional, up to 140 characters
}

export const useTransferDraft = () =>
  useState<TransferDraft>('transfer-draft', () => ({ toAccount: '', toName: '', amount: 0, note: '' }))
