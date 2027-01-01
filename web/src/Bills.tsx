import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import type { Account, Category, Schedule, Terms } from './generated'
import { plans } from './planning'
import { Editor } from './LedgerForms'
import { createKeyFactory, errorMessage, localDate } from './ledger'
import { DueList } from './DueList'

type Props = { accounts: Account[], categories: Category[], today: string }
const frequencies = {
  ONCE: 'Once', WEEKLY: 'Weekly', FORTNIGHTLY: 'Fortnightly', MONTHLY: 'Monthly', YEARLY: 'Yearly',
}

function ScheduleForm({ accounts, categories, today, item, close }: Props & {item?: Schedule, close: () => void}) {
  const [key] = useState(createKeyFactory)
  const [create] = plans.useCreateScheduleMutation()
  const [edit] = plans.useEditScheduleMutation()
  const [preview, dates] = plans.usePreviewScheduleMutation()
  const {register, watch, setError, handleSubmit, formState: {errors, isSubmitting}} = useForm<Terms & {direction: string}>({
    defaultValues: {
      name: item?.name, accountId: item?.accountId, categoryId: item?.categoryId,
      amount: item?.amount.replace(/^-/, ''), anchor: item?.anchor ?? today,
      frequency: item?.frequency ?? 'MONTHLY', tentative: item?.tentative ?? false,
      direction: item && !item.amount.startsWith('-') ? 'income' : 'expense',
    },
  })
  const anchor = watch('anchor')
  const frequency = watch('frequency')
  useEffect(() => {
    if (!anchor || !frequency) return
    const timer = setTimeout(() => preview({preview: {anchor, frequency}}), 250)
    return () => clearTimeout(timer)
  }, [anchor, frequency, preview])
  const submit = handleSubmit(async ({direction, amount, tentative, ...input}) => {
    const terms = {...input, amount: direction === 'expense' ? '-' + amount : amount, tentative: direction === 'income' && tentative}
    try {
      if (item) await edit({id: item.id, editSchedule: {...terms, version: item.version, paused: item.paused}}).unwrap()
      else await create({'Idempotency-Key': key(terms), terms}).unwrap()
      close()
    } catch (error) {
      setError('root', {message: errorMessage(error)})
    }
  })
  return <form onSubmit={submit}>
    <label>Name<input required maxLength={100} {...register('name')} /></label>
    <label>Account<select {...register('accountId')} required>
      {accounts.map(a => <option key={a.id} value={a.id}>{a.alias} ({a.currency})</option>)}
    </select></label>
    <div className="pair">
      <label>Direction<select {...register('direction')}>
        <option value="expense">Expense</option><option value="income">Income</option>
      </select></label>
      <label>Amount<input required pattern="[0-9]+([.][0-9]+)?" inputMode="decimal" {...register('amount')} /></label>
    </div>
    {watch('direction') === 'income' && <label className="check"><input type="checkbox" {...register('tentative')} />Tentative income</label>}
    <label>Category<select {...register('categoryId')} required>
      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select></label>
    <div className="pair">
      <label>Start date<input required type="date" {...register('anchor')} /></label>
      <label>Frequency<select {...register('frequency')}>
        {Object.entries(frequencies).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
    </div>
    <p role="status">{dates.data && dates.originalArgs?.preview.anchor === anchor && dates.originalArgs.preview.frequency === frequency ? 'Scheduled for ' + dates.data.join(', ') : dates.isError ? 'Could not preview dates.' : 'Checking dates…'}</p>
    {errors.root && <p role="alert">{errors.root.message}</p>}
    <button className="solid" disabled={isSubmitting}>Save schedule</button>
  </form>
}

export default function Bills({timeZone}: {timeZone: string}) {
  const accounts = plans.useGetAccountsQuery()
  const categories = plans.useGetCategoriesQuery()
  const schedules = plans.useGetSchedulesQuery()
  const due = plans.useGetOccurrencesQuery()
  const [edit] = plans.useEditScheduleMutation()
  const [selected, setSelected] = useState<Schedule | 'new'>()
  const [failed, setFailed] = useState(false)
  const close = () => setSelected(undefined)
  const today = localDate(timeZone)
  const errors = [accounts, categories, schedules, due].filter(q => q.isError)
  if (errors.length) return <p role="alert">Unable to load bills. <button onClick={() => errors.forEach(q => q.refetch())}>Retry</button></p>
  if (!accounts.data || !categories.data || !schedules.data || !due.data) return <p role="status">Loading bills…</p>
  if (!accounts.data.length) return <section className="empty"><h2>Add an account before scheduling bills</h2><Link to="/accounts">View accounts</Link></section>
  const byId = new Map(accounts.data.map(a => [a.id, a]))
  async function toggle({ id, ...schedule }: Schedule) {
    setFailed(false)
    try {
      await edit({id, editSchedule: {...schedule, paused: !schedule.paused}}).unwrap()
    } catch {
      setFailed(true)
    }
  }
  return <div className="bills">
    <section className="ledger">
      <div className="toolbar">
        <h2>Schedules</h2>
        <button className="solid" onClick={() => setSelected('new')}><Plus />Add schedule</button>
      </div>
      {!schedules.data.length && <p>Schedule a bill or expected income to see upcoming dates.</p>}
      {failed && <p role="alert">Could not update this schedule. Review the dates and try again.</p>}
      {schedules.data.map(s => <div className="item" key={s.id}>
        <div><strong>{s.name}</strong>
          <small>{byId.get(s.accountId)?.alias} · {frequencies[s.frequency]} {s.paused && ' · Paused'} {s.tentative && ' · Tentative'}</small>
        </div>
        <div className="money">{byId.get(s.accountId)?.currency} {s.amount}</div>
        <div className="actions">
          <button onClick={() => setSelected(s)}>Edit schedule</button>
          <button onClick={() => toggle(s)}>{s.paused ? 'Resume' : 'Pause'}</button>
        </div>
      </div>)}
      {selected && <Editor title={selected === 'new' ? 'Add schedule' : 'Edit schedule'} close={close}>
        <ScheduleForm today={today} accounts={accounts.data} categories={categories.data}
          item={selected === 'new' ? undefined : selected} close={close} />
      </Editor>}
    </section>
    <DueList items={due.data} accounts={byId} today={today} />
  </div>
}
