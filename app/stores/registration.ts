import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useRegistrationStore = defineStore('registration', () => {
  const fullName = ref('')
  const mobile = ref('') // 10 digits after +63
  const email = ref('')
  const verified = ref(false) // the mobile number passed the one-time code step
  const verificationToken = ref('') // single-use token from POST /auth/verify-otp (memory only)
  const mpinSet = ref(false) // only a yes/no flag, the MPIN itself is never kept here
  const dailyCap = ref<number | null>(null) // pesos; null = no cap
  const capDecided = ref(false)

  function setDetails(d: { fullName: string, mobile: string, email: string }) {
    fullName.value = d.fullName
    mobile.value = d.mobile
    email.value = d.email
    verified.value = false
    verificationToken.value = ''
    mpinSet.value = false
    dailyCap.value = null
    capDecided.value = false
  }

  function setVerified(token = '') {
    verified.value = true
    verificationToken.value = token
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
    verified.value = false
    verificationToken.value = ''
    mpinSet.value = false
    dailyCap.value = null
    capDecided.value = false
  }

  return {
    fullName,
    mobile,
    email,
    verified,
    verificationToken,
    mpinSet,
    dailyCap,
    capDecided,
    setDetails,
    setVerified,
    setMpinSet,
    setDailyCap,
    reset
  }
})
