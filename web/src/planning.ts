import { ledger } from './ledger'

export const plans = ledger.enhanceEndpoints({
  addTagTypes: ['Plans'],
  endpoints: {
    getSchedules: { providesTags: ['Plans'] },
    getOccurrences: { providesTags: ['Plans'] },
    createSchedule: { invalidatesTags: ['Plans'] },
    editSchedule: { invalidatesTags: ['Plans'] },
    editOccurrence: { invalidatesTags: ['Plans'] },
  },
})
