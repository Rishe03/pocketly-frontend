import { useAccountStore } from '~/stores/account'

// Daily spending cap editor shared by Settings and Insights, so both make the same store calls
// (changeDailyCap, which also writes the audit log) and stay in sync.
export const CAP_STEP = 50

export const useCapEditor = () => {
  const account = useAccountStore()

  const capOn = computed(() => account.dailyCap !== null)
  const lastCap = ref(account.dailyCap ?? 500) // what the switch restores when turned back on
  const capText = ref(account.dailyCap !== null ? formatAmountText(String(account.dailyCap)) : '')
  const capAmount = computed(() => parseAmountText(capText.value))
  const capMessage = ref('')
  const capIsError = ref(false)
  const unsaved = computed(() => capOn.value && capAmount.value !== account.dailyCap)

  function toggleCap(on: boolean) {
    capMessage.value = ''
    capIsError.value = false
    if (on) {
      account.changeDailyCap(lastCap.value)
      capText.value = formatAmountText(String(lastCap.value))
    } else {
      if (account.dailyCap !== null) lastCap.value = account.dailyCap
      account.changeDailyCap(null)
    }
  }

  function saveCap() {
    if (capAmount.value < CAP_MIN || capAmount.value > CAP_MAX) {
      capIsError.value = true
      capMessage.value = `Type any amount from ${formatPesoTrim(CAP_MIN)} to ${formatPesoTrim(CAP_MAX)}.`
      return false
    }
    account.changeDailyCap(capAmount.value)
    lastCap.value = capAmount.value
    capIsError.value = false
    capMessage.value = 'Your cap is saved.'
    return true
  }

  // The − / + buttons: move to the next multiple of CAP_STEP, kept inside CAP_MIN..CAP_MAX
  function stepCap(direction: 1 | -1) {
    const now = capAmount.value
    const next = direction > 0 ? Math.floor(now / CAP_STEP) * CAP_STEP + CAP_STEP : Math.ceil(now / CAP_STEP) * CAP_STEP - CAP_STEP
    capText.value = formatAmountText(String(Math.min(CAP_MAX, Math.max(CAP_MIN, next))))
    capMessage.value = ''
    capIsError.value = false
  }

  return { capOn, capText, capAmount, capMessage, capIsError, unsaved, toggleCap, saveCap, stepCap }
}
