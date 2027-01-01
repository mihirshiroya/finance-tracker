import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { Account, Occurrence, Reminders } from './generated'
import { OccurrenceEditor } from './OccurrenceEditor'
import { Payment, type PaymentMode } from './Payment'
import { Calendar, shiftDay } from './Calendar'
import { plans } from './planning'

export type DueProps = { items: Occurrence[], accounts: Map<string,Account>, today: string }

function Preferences({value}: {value: Reminders}) {
  const [save, result] = plans.usePutRemindersMutation()
  const { register, handleSubmit, formState: {isDirty}, reset } = useForm({defaultValues: value})
  return <details className="preferences-panel">
    <summary>Reminder settings</summary>
    <form onSubmit={handleSubmit(async reminders => {
      const response = await save({ reminders })
      if (response.data) reset(response.data)
    })}>
      <label className="check"><input type="checkbox" {...register('enabled')} />Show reminders in Bills</label>
      <label>Days before due date
        <input type="number" min="0" max="30" required {...register('daysBefore', {valueAsNumber:true})} />
      </label>
      <button disabled={result.isLoading}>Save reminders</button>
      {result.isError && <p role="alert">Could not save reminders. Please try again.</p>}
      {result.isSuccess && !isDirty && <p role="status">Reminders saved.</p>}
    </form>
  </details>
}

export function dueGroup(item: Occurrence, today: string) {
  if (item.state === 'PAID') return 'Paid'
  if (item.state === 'SKIPPED') return 'Skipped'
  return item.dueDate === today ? 'Today' : item.dueDate < today ? 'Overdue' : 'Upcoming'
}

type Selection = { item: Occurrence, mode: PaymentMode | 'edit' }

export function DueList({ items, accounts, today }: DueProps) {
  const [selection, choose] = useState<Selection>()
  const [calendar, setCalendar] = useState(false)
  const [selected, select] = useState(today)
  const preferences = plans.useGetRemindersQuery()
  const [remind, result] = plans.useSetReminderMutation()
  const sorted = [...items].sort((a,b) => a.dueDate.localeCompare(b.dueDate))
  const visible = sorted.filter(item => !calendar || item.dueDate === selected)
  const close = () => choose(undefined)
  const account = (item: Occurrence) => {
    const a = accounts.get(item.accountId)
    return a ? a.alias + ' · ' + a.currency : ''
  }
  function actions(item: Occurrence) {
    const open = item.state === 'OPEN'
    const payment = (mode: PaymentMode) => choose({mode, item})
    const showReminder = open && preferences.data?.enabled && !item.dismissed
      && (!item.snoozeUntil || item.snoozeUntil <= today)
      && item.dueDate <= shiftDay(today, preferences.data.daysBefore)
    const updateReminder = (dismissed: boolean) => remind({id: item.id, reminder: {
      version: item.version, dismissed, snoozeUntil: dismissed ? undefined : shiftDay(today, 1),
    }})
    return <div key={item.id} className="item due-item">
      <div><strong>{item.name}</strong><small>{item.dueDate} · {account(item)} {item.tentative && ' · Tentative'}</small></div>
      <div className="money">{item.amount}</div>
      <div className="actions">
        {open && <>
          <button className="solid" onClick={() => payment('record')}>Record payment</button>
          <button onClick={() => payment('match')}>Find matches</button>
        </>}
        {item.state === 'PAID' ? <button onClick={() => payment('undo')}>Unlink</button>
          : <button onClick={() => choose({item,mode:'edit'})}>Change or skip</button>}
      </div>
      {showReminder && <div className="actions notice">Reminder
        <button disabled={result.isLoading} onClick={() => updateReminder(false)}>Snooze until tomorrow</button>
        <button disabled={result.isLoading} onClick={() => updateReminder(true)}>Dismiss</button>
      </div>}
    </div>
  }
  return <section className="ledger due">
    <div className="toolbar"><h2>Due dates</h2>
      <div className="actions">
        <button aria-pressed={!calendar} onClick={() => setCalendar(false)}>List</button>
        <button aria-pressed={calendar} onClick={() => setCalendar(true)}>Calendar</button>
      </div>
    </div>
    {preferences.data && <Preferences value={preferences.data} />}
    {preferences.isError && <p role="alert">Could not load reminders. <button onClick={preferences.refetch}>Retry</button></p>}
    {result.isError && <p role="alert">The reminder changed. Review it and try again.</p>}
    {calendar && <Calendar items={items} today={today} selected={selected} select={select} />}
    {!visible.length && <p>No scheduled dates to display.</p>}
    {['Overdue','Today','Upcoming','Paid','Skipped'].map(group => {
      const dates = visible.filter(item => dueGroup(item, today) === group)
      return dates.length ? <div className="due-group" key={group}><h3>{group}</h3>{dates.map(actions)}</div> : null
    })}
    {selection && (selection.mode === 'edit'
      ? <OccurrenceEditor item={selection.item} close={close} />
      : <Payment item={selection.item} mode={selection.mode} today={today} account={account(selection.item)} close={close} />)}
  </section>
}
