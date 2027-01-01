import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Editor } from './LedgerForms'
import { confirmBalance, createKeyFactory } from './ledger'
import { billError, plans } from './planning'
import type { Occurrence } from './generated'

export type PaymentMode = 'record' | 'match' | 'undo'
type Props = {
  mode: PaymentMode
  item: Occurrence
  today: string
  account: string
  close: () => void
}

export function Payment({ mode, item, today, account, close }: Props) {
  const [key] = useState(createKeyFactory)
  const [settle] = plans.useSettleMutation()
  const [unlink] = plans.useUnlinkMutation()
  const matches = plans.useGetMatchesQuery({ id: item.id }, {skip: mode !== 'match', refetchOnMountOrArgChange: true})
  const { register, handleSubmit, setError, formState: {isSubmitting, errors} } = useForm({
    defaultValues: { amount: item.amount.replace(/^-/, ''), postedOn: today, transactionId: '' },
  })
  const submit = handleSubmit(async ({ amount, postedOn, transactionId }) => {
    const { id, version } = item
    try {
      if (mode === 'undo') {
        if (await confirmBalance(confirmOverdraft => unlink({id, unlink: {version, confirmOverdraft}}).unwrap())) close()
        return
      }
      const settlement = mode === 'match'
        ? { version, transactionId }
        : { version, amount: item.amount.startsWith('-') ? '-' + amount : amount, postedOn }
      const retryKey = key({id, settlement})
      if (await confirmBalance(confirmOverdraft => settle({
        id, 'Idempotency-Key': retryKey, settlement: {...settlement, confirmOverdraft},
      }).unwrap())) close()
    } catch (error) {
      setError('root', { message: billError(error) })
    }
  })
  const title = {record: 'Record payment', match: 'Find matches', undo: 'Unlink payment'}[mode]
  const canSubmit = mode !== 'match' || (!matches.isFetching && !matches.isError && !!matches.data?.length)
  return <Editor title={title} close={close}>
    <form onSubmit={submit}>
      <p><strong>{item.name}</strong> · {item.dueDate}<br />{account} · {item.amount}</p>
      {mode === 'record' && <>
        <p>Record an {item.amount.startsWith('-') ? 'expense' : 'income payment'} that already happened. No money will move.</p>
        <label>Amount<input required inputMode="decimal" pattern="[0-9]+([.][0-9]+)?" {...register('amount')} /></label>
        <label>Payment date<input type="date" required max={today} {...register('postedOn')} /></label>
      </>}
      {mode === 'match' && <>
        <p>Choose a matching transaction within three days. Linking leaves your balance unchanged.</p>
        {matches.isFetching ? <p role="status">Searching…</p>
          : matches.isError ? <p role="alert">Unable to load matches. <button type="button" onClick={matches.refetch}>Retry</button></p>
          : !matches.data?.length ? <p>No matching transactions found.</p>
          : <fieldset><legend>Matching transactions</legend>
              {matches.data.map(entry => <label className="check" key={entry.id}>
                <input type="radio" required value={entry.id} {...register('transactionId')} />
                {entry.postedOn} · {entry.merchant || 'Transaction'} · {entry.amount} {entry.notes}
              </label>)}
            </fieldset>}
      </>}
      {mode === 'undo' && <p>{item.createdPayment
        ? 'This will delete the transaction recorded for this bill, reverse its balance change and reopen the bill.'
        : 'This will reopen the bill. Your existing transaction and balance will stay unchanged.'}</p>}
      {errors.root && <p role="alert">{errors.root.message}</p>}
      {canSubmit && <button className="solid" disabled={isSubmitting}>
        {{record:'Confirm payment', match:'Link transaction', undo:'Confirm unlink'}[mode]}
      </button>}
    </form>
  </Editor>
}
