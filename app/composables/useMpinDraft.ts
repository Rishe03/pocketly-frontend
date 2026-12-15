// Holds the first MPIN entry in memory only, just long enough to compare it with the
// confirmation. It is not in Pinia, storage or a cookie, and it is only ever set
// from button and key events in the browser.
let firstEntry = ''
let firstWeak = false // whether that entry is easy to guess, for the note on the confirm step

export const useMpinDraft = () => ({
  save: (value: string, weak = false) => {
    firstEntry = value
    firstWeak = weak
  },
  isWeak: () => firstWeak,
  has: () => firstEntry.length === 4,
  matches: (value: string) => firstEntry === value,
  clear: () => {
    firstEntry = ''
    firstWeak = false
  }
})
