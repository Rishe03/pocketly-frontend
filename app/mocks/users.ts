export interface MockUser {
  name: string
  mobile: string // digits only, without +63
  mpin: string
  role: 'user' | 'admin'
}

const users: MockUser[] = [
  { name: 'Ana Santos', mobile: '9171234567', mpin: '1234', role: 'user' },
  { name: 'Admin', mobile: '9170000000', mpin: '9999', role: 'admin' },
  { name: 'Krischelle Aquino', mobile: '9175550123', mpin: '2468', role: 'user' },
  { name: 'Lhyzl Dizon', mobile: '9189876543', mpin: '1357', role: 'user' },
  { name: 'Earl Cruz', mobile: '9209991234', mpin: '1470', role: 'user' }
]

export const findMockUser = (mobile: string, mpin: string) =>
  users.find(u => u.mobile === mobile && u.mpin === mpin)

export const findMockUserByMobile = (mobile: string) => users.find(u => u.mobile === mobile)

// Sign-up adds the new customer to this fake database (memory only, gone on refresh).
// Returns false if the number is already taken.
export const registerMockUser = (name: string, mobile: string, mpin: string) => {
  if (users.some(u => u.mobile === mobile)) return false
  users.push({ name, mobile, mpin, role: 'user' })
  return true
}

export const renameMockUser = (mobile: string, name: string) => {
  const user = users.find(u => u.mobile === mobile)
  if (user) user.name = name
}

// Closing an account frees the number again
export const removeMockUser = (mobile: string) => {
  const index = users.findIndex(u => u.mobile === mobile)
  if (index !== -1) users.splice(index, 1)
}

export const setMockUserMpin = (mobile: string, mpin: string) => {
  const user = users.find(u => u.mobile === mobile)
  if (user) user.mpin = mpin
}
