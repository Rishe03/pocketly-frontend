export interface Pocket {
  id: string
  name: string
  saved: number
  goal: number
  locked: boolean
}

export interface Transaction {
  id: string
  title: string
  date: string
  amount: number // negative = money out, positive = money in
  kind: 'sent' | 'in' | 'pocket'
}
