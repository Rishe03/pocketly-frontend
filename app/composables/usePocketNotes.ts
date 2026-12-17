import type { PocketNote } from '~/utils/pocketActivity'
import { addNote } from '~/utils/pocketActivity'

// Short notes about pocket changes the server keeps no record of (created, edited, locked, deleted).
// Kept in a cookie on this device only: pocket name, action, amount and time. Nothing secret, at
// most 20 entries.
export const usePocketNotes = () => {
  const notes = useCookie<PocketNote[]>('pocketly_pocket_notes', {
    default: () => [],
    sameSite: 'strict',
    maxAge: 60 * 60 * 24 * 90,
    secure: !import.meta.dev
  })

  function record(note: Omit<PocketNote, 'id' | 'at'>) {
    notes.value = addNote(notes.value, { ...note, at: nowISO() })
  }

  return { notes, record }
}
