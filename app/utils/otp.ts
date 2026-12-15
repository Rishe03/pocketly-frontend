// One-time codes are generated, hashed, and verified by the backend (POST /auth/send-otp and POST /auth/verify-otp).
export const OTP_LENGTH = 6
export const OTP_RESEND_SECONDS = 30

export const isOtpShape = (code: string) => new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code)
