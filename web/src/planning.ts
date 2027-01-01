import { ledger } from './ledger'
import { errorMessage } from './ledger'

const paymentTags = ['Plans', 'Transactions', 'Accounts'] as const

export const plans = ledger.enhanceEndpoints({
  addTagTypes: ['Plans', 'Reminders'],
  endpoints: {
    getSchedules: { providesTags: ['Plans'] },
    getOccurrences: { providesTags: ['Plans'] },
    createSchedule: { invalidatesTags: ['Plans'] },
    editSchedule: { invalidatesTags: ['Plans'] },
    editOccurrence: { invalidatesTags: ['Plans'] },
    getMatches: { providesTags: ['Transactions', 'Plans'] },
    settle: { invalidatesTags: paymentTags },
    unlink: { invalidatesTags: paymentTags },
    deleteEntry: { invalidatesTags: paymentTags },
    getReminders: { providesTags: ['Reminders'] },
    putReminders: { invalidatesTags: ['Reminders'] },
    setReminder: { invalidatesTags: ['Plans'] },
  },
})

export function billError(error: unknown) {
  const { status } = error as {status?: number}
  if (status === 404 || status === 409) return 'This item changed. Close this dialog and check the latest bill and payment details.'
  return errorMessage(error)
}
