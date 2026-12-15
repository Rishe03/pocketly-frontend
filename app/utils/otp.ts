// One-time codes. There is no SMS gateway yet: the backend team seeds one demo code, and the app
// says so on the code screen. When the server's /auth/verify-otp route is missing, the app checks
// the code against the same seeded value (see services/httpApi.ts).
export const DEMO_OTP = '123456'
export const OTP_LENGTH = 6
export const OTP_RESEND_SECONDS = 30

export const isOtpShape = (code: string) => new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code)
