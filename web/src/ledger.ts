import { enhancedApi, type Entry } from './generated'

// A posting can change both account balances and the transaction list.
export const ledger = enhancedApi.enhanceEndpoints({
  addTagTypes: ['Accounts', 'Transactions'],
  endpoints: {
    getAccounts: { providesTags: ['Accounts'] },
    getTransactions: { providesTags: ['Transactions'] },
    createAccount: { invalidatesTags: ['Accounts'] },
    createEntry: { invalidatesTags: ['Accounts', 'Transactions'] },
    editEntry: { invalidatesTags: ['Accounts', 'Transactions'] },
    deleteEntry: { invalidatesTags: ['Accounts', 'Transactions'] },
  },
})

export function localDate(timeZone: string) {
  return new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone,
  }).format(new Date())
}

export function errorMessage(error: unknown) {
  const { status, data } = error as {status?: number, data?: {code?: string}}
  if (status === 401) return 'Session ended. Reload to sign in.'
  if (status === 404 || data?.code === 'STALE_VERSION') return 'This transaction changed. Close this window and reopen it to review the latest version.'
  if (status === 422) return 'Check the details and the number of decimal places for this currency.'
  if (status === 409) return 'The request conflicts with a previous change. Review the latest balances before trying again.'
  return 'Could not confirm the change. Retry with the same details to avoid duplicates.'
}

export async function confirmBalance(save: (confirmed: boolean) => Promise<unknown>) {
  try {
    await save(false)
  } catch (error) {
    if ((error as {data?: {code?: string}}).data?.code !== 'LOW_BALANCE') throw error
    if (!window.confirm('This change would leave an account below zero. Record it anyway?')) return false
    await save(true)
  }
  return true
}

// Keep the same key for equivalent retries, even if the first response was lost.
export function createKeyFactory() {
  let previous: string
  let key: string
  return (payload: unknown) => {
    const serialized = JSON.stringify(payload)
    if (previous !== serialized) {
      previous = serialized
      key = crypto.randomUUID()
    }
    return key
  }
}

export function matches(entry: Entry, search: string, accountId: string, categoryId: string, direction: string) {
  const description = [entry.merchant, entry.notes, ...entry.tags].join(' ').toLowerCase()
  return (!accountId || entry.accountId === accountId)
    && (!categoryId || entry.categoryId === categoryId)
    && (!direction || entry.amount.startsWith('-') === (direction === 'expense'))
    && description.includes(search.trim().toLowerCase())
}
