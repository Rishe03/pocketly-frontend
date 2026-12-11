export interface Bank {
  id: string
  code: string
  name: string
  fee: number // pesos per transfer
  online: boolean
}

export const banks: Bank[] = [
  { id: 'bdo', code: 'BDO', name: 'BDO Unibank', fee: 10, online: true },
  { id: 'bpi', code: 'BPI', name: 'Bank of the Philippine Islands', fee: 10, online: true },
  { id: 'lbp', code: 'LBP', name: 'LandBank', fee: 10, online: true },
  { id: 'ub', code: 'UB', name: 'UnionBank', fee: 10, online: true },
  { id: 'mb', code: 'MB', name: 'Metrobank', fee: 10, online: true },
  { id: 'pnb', code: 'PNB', name: 'Philippine National Bank', fee: 10, online: false }
]

export const findBank = (id: string) => banks.find(b => b.id === id)
