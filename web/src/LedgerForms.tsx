import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { X } from 'lucide-react'
import { type Account, type Category, type Entry, type NewAccount, type NewEntry } from './generated'
import { confirmBalance, createKeyFactory, errorMessage, ledger, localDate } from './ledger'

export function Editor({ title, children, close }: { title: string, children: ReactNode, close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="editorTitle" onCancel={close}>
    <div className="toolbar">
      <h2 id="editorTitle">{title}</h2>
      <button type="button" aria-label="Close" onClick={close}><X /></button>
    </div>
    {children}
  </dialog>
}

export function AccountForm({ close }: { close: () => void }) {
  const { register, handleSubmit, watch, setError, formState: {errors, isSubmitting} } = useForm<NewAccount>()
  const [create] = ledger.useCreateAccountMutation()
  const [key] = useState(createKeyFactory)
  const submit = handleSubmit(async input => {
    const newAccount = { ...input, alias: input.alias.trim(), lastFour: input.lastFour || undefined }
    if (!newAccount.alias || newAccount.alias.replace(/\D/g, '').length > 4) {
      setError('alias', { message: 'Choose a nickname with at most four digits.' })
      return
    }
    try {
      await create({'Idempotency-Key': key(newAccount), newAccount}).unwrap()
      close()
    } catch (error) {
      setError('root', {message: errorMessage(error)})
    }
  })

  return <form onSubmit={submit}>
    <label>Account name<input required maxLength={100} {...register('alias')} placeholder="Everyday spending" /></label>
    {errors.alias && <p role="alert">{errors.alias.message}</p>}
    <label>Type<select {...register('type')}>
      <option value="BANK">Bank</option><option value="CASH">Cash</option>
      <option value="WALLET">Wallet</option><option value="CARD">Card</option>
    </select></label>
    <label>Opening balance<input required pattern="-?[0-9]+([.][0-9]+)?" placeholder="0.00" {...register('opening')} /></label>
    {watch('type') === 'CARD' && <small>Enter money owed as a negative amount.</small>}
    <label>Last four (optional)<input maxLength={4} pattern="[0-9]{4}" inputMode="numeric" {...register('lastFour')} /></label>
    <small>Use a nickname. Never enter a full account number or security code.</small>
    {errors.root && <p role="alert">{errors.root.message}</p>}
    <button className="solid" disabled={isSubmitting}>Save account</button>
  </form>
}

type Fields = Omit<NewEntry, 'tags'> & { tags: string, direction: 'income' | 'expense' }

export function TransactionForm({ entry, accounts, categories, timeZone, close }: {
  entry?: Entry, accounts: Account[], categories: Category[], timeZone: string, close: () => void
}) {
  const [create] = ledger.useCreateEntryMutation()
  const [edit] = ledger.useEditEntryMutation()
  const [key] = useState(createKeyFactory)
  const { register, handleSubmit, setError, formState: {errors, isSubmitting} } = useForm<Fields>({
    defaultValues: {
      accountId: entry?.accountId ?? accounts[0].id, categoryId: entry?.categoryId,
      direction: entry && !entry.amount.startsWith('-') ? 'income' : 'expense',
      amount: entry?.amount.replace(/^-/, ''), postedOn: entry?.postedOn ?? localDate(timeZone),
      merchant: entry?.merchant, notes: entry?.notes, tags: entry?.tags.join(', '),
    },
  })
  const submit = handleSubmit(async ({ tags, amount, direction, ...rest }) => {
    const payload: NewEntry = {
      ...rest,
      amount: direction === 'expense' ? '-' + amount : amount,
      tags: tags.split(',').map(t => t.trim()).filter(Boolean),
    }
    if (!/[1-9]/.test(amount) || payload.tags.length > 30 || payload.tags.some(tag => tag.length > 64)) {
      setError('root', { message: 'Enter a positive amount and at most 30 tags of up to 64 characters each.' })
      return
    }
    try {
      const saved = await confirmBalance(confirmOverdraft => entry
        ? edit({id: entry.id, editEntry: {...payload, version: entry.version, confirmOverdraft}}).unwrap()
        : create({'Idempotency-Key': key(payload), newEntry: {...payload, confirmOverdraft}}).unwrap())
      if (saved) close()
    } catch (error) {
      setError('root', {message: errorMessage(error)})
    }
  })

  return <form onSubmit={submit}>
    <label>Account<select required {...register('accountId')}>
      {accounts.map(a => <option value={a.id} key={a.id}>{a.alias} ({a.currency})</option>)}
    </select></label>
    <div className="pair">
      <label>Direction<select {...register('direction')}>
        <option value="expense">Expense</option><option value="income">Income</option>
      </select></label>
      <label>Amount<input required inputMode="decimal" pattern="[0-9]+([.][0-9]+)?" placeholder="0.00" {...register('amount')} /></label>
    </div>
    <div className="pair">
      <label>Category<select required {...register('categoryId')}>
        {categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}
      </select></label>
      <label>Date<input required type="date" {...register('postedOn')} /></label>
    </div>
    <label>Merchant<input maxLength={160} {...register('merchant')} /></label>
    <label>Tags<input placeholder="Work, travel" {...register('tags')} /></label>
    <label>Notes<textarea maxLength={2000} {...register('notes')} /></label>
    {errors.root && <p role="alert">{errors.root.message}</p>}
    <button className="solid" disabled={isSubmitting}>Save transaction</button>
  </form>
}
