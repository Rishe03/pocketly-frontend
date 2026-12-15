// Forgot MPIN, between its three screens: the number, then the one-time code that passed (and the
// server's verification token, if it sent one). Memory only; the new MPIN is never kept here.
export interface ForgotMpinState { mobile: string, code: string, token: string }

export const emptyForgotMpin = (): ForgotMpinState => ({ mobile: '', code: '', token: '' })

export const useForgotMpin = () => useState<ForgotMpinState>('forgot-mpin', emptyForgotMpin)
