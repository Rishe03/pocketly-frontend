import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useRegistrationStore = defineStore('registration', () => {
  const fullName = ref('')
  const mobile = ref('') // 10 digits after +63
  const email = ref('')
  const mpinSet = ref(false) // only a yes/no flag, the MPIN itself is never kept here
  const dailyCap = ref<number | null>(null) // pesos; null = no cap
  const capDecided = ref(false)

  function setDetails(d: { fullName: string, mobile: string, email: string }) {
    fullName.value = d.fullName
    mobile.value = d.mobile
    email.value = d.email
    mpinSet.value = false
    dailyCap.value = null
    capDecided.value = false
  }

  function setMpinSet() {
    mpinSet.value = true
  }

  function setDailyCap(cap: number | null) {
    dailyCap.value = cap
    capDecided.value = true
  }

  function reset() {
    fullName.value = ''
    mobile.value = ''
    email.value = ''
    mpinSet.value = false
    dailyCap.value = null
    capDecided.value = false
  }

  return {
    fullName,
    mobile,
    email,
    mpinSet,
    dailyCap,
    capDecided,
    setDetails,
    setMpinSet,
    setDailyCap,
    reset
  }
})
