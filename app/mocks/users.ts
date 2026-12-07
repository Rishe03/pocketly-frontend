export interface MockUser {
  name: string
  mobile: string // digits only, without +63
  mpin: string
  role: 'user' | 'admin'
}

const users: MockUser[] = [
  { name: 'Ana Santos', mobile: '9171234567', mpin: '1234', role: 'user' },
  { name: 'Admin', mobile: '9170000000', mpin: '9999', role: 'admin' }
]

export const findMockUser = (mobile: string, mpin: string) =>
  users.find(u => u.mobile === mobile && u.mpin === mpin)

// Sign-up adds the new customer to this fake database (memory only, gone on refresh).
// Returns false if the number is already taken.
export const registerMockUser = (name: string, mobile: string, mpin: string) => {
  if (users.some(u => u.mobile === mobile)) return false
  users.push({ name, mobile, mpin, role: 'user' })
  return true
}
