// One-time codes are generated, hashed, and verified by the backend (POST /auth/send-otp and POST /auth/verify-otp).
export const OTP_LENGTH = 6
export const OTP_RESEND_SECONDS = 30

export const isOtpShape = (code: string) => new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code)

// A code the server accepted lives this long (the backend's 5-minute TTL), less a small margin
export const OTP_REUSE_SECONDS = 270

// Remembers, in memory only, WHEN a code was last sent for a number and purpose. Never the code,
// never the number itself (a short key is enough). Lets the code screen be left and re-entered
// without sending a second SMS, which would also expire the first. Gone on reload, by design.
const sentAt = new Map<string, number>()
const sentKey = (mobile: string, purpose: string) => `${purpose}:${mobile}`

export const noteOtpSent = (mobile: string, purpose: string, now = Date.now()) => {
  sentAt.set(sentKey(mobile, purpose), now)
}
export const forgetOtpSent = (mobile: string, purpose: string) => {
  sentAt.delete(sentKey(mobile, purpose))
}

// Seconds since the last send, or null when there is no live code to reuse
export const otpAgeSeconds = (mobile: string, purpose: string, now = Date.now()) => {
  const at = sentAt.get(sentKey(mobile, purpose))
  if (at === undefined) return null
  const age = Math.floor((now - at) / 1000)
  return age >= 0 && age < OTP_REUSE_SECONDS ? age : null
}
