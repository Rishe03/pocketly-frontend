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
  const capBusy = ref(false) // a change is on its way to the server

  // Sends one cap change; shows the server's answer if it says no
  async function send(cap: number | null) {
    capBusy.value = true
    const result = await account.changeDailyCap(cap)
    capBusy.value = false
    if (!result.ok) {
      capIsError.value = true
      capMessage.value = result.message
    }
    return result.ok
  }

  async function toggleCap(on: boolean) {
    if (capBusy.value) return
    capMessage.value = ''
    capIsError.value = false
    if (on) {
      if (await send(lastCap.value)) capText.value = formatAmountText(String(lastCap.value))
    } else {
      if (account.dailyCap !== null) lastCap.value = account.dailyCap
      await send(null)
    }
  }

  async function saveCap() {
    if (capBusy.value) return false
    if (capAmount.value < CAP_MIN || capAmount.value > CAP_MAX) {
      capIsError.value = true
      capMessage.value = `Type any amount from ${formatPesoTrim(CAP_MIN)} to ${formatPesoTrim(CAP_MAX)}.`
      return false
    }
    capMessage.value = ''
    capIsError.value = false
    if (!(await send(capAmount.value))) return false
    lastCap.value = capAmount.value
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

  return { capOn, capText, capAmount, capMessage, capIsError, capBusy, unsaved, toggleCap, saveCap, stepCap }
}
