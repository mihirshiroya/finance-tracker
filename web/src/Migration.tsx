import { useState, type ReactNode } from 'react'
import { api } from './api'
import { useDispatch } from 'react-redux'

import { enhancedApi as review } from './generated'

export default function Migration({ children }: { children: ReactNode }) {
  const dispatch = useDispatch()
  const { data, isError, refetch } = review.useReviewQuery()
  const [confirm, state] = review.useConfirmImportMutation()
  const [zone, setZone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone)
  if (isError) return <main role="alert">Could not load the account review. <button onClick={refetch}>Retry</button></main>
  if (!data) return <main role="status">Checking imported accounts…</main>
  if (!data.pending) return children
  return <main className="profile">
    <section>
      <h1>Check your imported balances</h1>
      <p>These balances are in {data.currency}. A negative card balance means you owe money.
        If an amount or currency looks wrong, stop here and request a review before confirming.</p>
      <form onSubmit={async event => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const accounts = data.accounts.map(({ id, balance, type }) => {
          if (type !== 'CARD') return { id, balance }
          const absolute = balance.replace(/^-/, '')
          return { id, balance: (form.get(id) === 'owed' ? '-' : '') + absolute }
        })
        const result = await confirm({ confirmation: { timeZone: zone, currency: data.currency, accounts } })
        if (!result.error) dispatch(api.util.resetApiState())
      }}>
        <label>Time zone<select value={zone} onChange={event => setZone(event.target.value)}>
          {[...new Set([zone, 'UTC', ...Intl.supportedValuesOf('timeZone')])].map(name =>
            <option key={name}>{name}</option>)}
        </select></label>
        {data.accounts.map(account => <label key={account.id}>
          {account.alias} · {account.balance} {data.currency}
          {account.type === 'CARD' && <select name={account.id} required defaultValue="">
            <option value="">Choose what the card balance means</option>
            <option value="owed">Amount owed</option>
            <option value="credit">Credit in my favor</option>
          </select>}
        </label>)}
        <label><input type="checkbox" required /> I have checked the currency and all balances.</label>
        {state.isError && <p role="alert">Confirmation failed. Check the selections and reload to retry.</p>}
        <button className="solid" disabled={state.isLoading}>Confirm balances</button>
      </form>
    </section>
  </main>
}
