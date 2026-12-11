import type { Transaction } from '~/mocks/accounts'
import { addDaysISO } from '~/utils/dates'

export interface Overview {
  acquired: number // money that came in: completed cash-ins and incoming transfers
  savings: number // money moved from Main Balance into pockets (deposits, opening deposits included)
  spending: number // money that left the account: completed cash-outs, bank transfers (with fee), transfers sent
  spentPct: number // spending and savings as shares of the bigger of "came in" and "spent + saved"
  savedPct: number // (so the two never add up to more than 100)
}

export const OVERVIEW_DAYS = 30

const round2 = (n: number) => Math.round(n * 100) / 100

// Home's 30-day overview, from the transaction list. `today` is 'YYYY-MM-DD'; the window includes it.
export function computeOverview(transactions: Transaction[], today: string, days = OVERVIEW_DAYS): Overview {
  const from = addDaysISO(today, -(days - 1))
  let acquired = 0
  let savings = 0
  let spending = 0

  for (const t of transactions) {
    const day = t.at.slice(0, 10)
    if (t.status !== 'completed' || day < from || day > today) continue
    if (t.sign === '+') acquired = round2(acquired + t.amount)
    else if (t.sign === '-') spending = round2(spending + t.amount + (t.fee ?? 0))
    else if (t.category === 'pockets' && t.title === 'Pocket deposit') savings = round2(savings + t.amount)
  }

  const base = Math.max(acquired, round2(spending + savings))
  let spentPct = base > 0 ? Math.round((spending / base) * 100) : 0
  let savedPct = base > 0 ? Math.round((savings / base) * 100) : 0
  if (spentPct + savedPct > 100) {
    // rounding can make 50.5 + 49.5 read as 51 + 50
    if (savedPct > 0) savedPct = 100 - spentPct
    else spentPct = 100
  }
  return { acquired, savings, spending, spentPct, savedPct }
}
