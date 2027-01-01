import { useState } from 'react'
import { Link } from 'react-router-dom'
import { plans } from './planning'
import { createKeyFactory, localDate } from './ledger'

export function NextWeek({zone}: {zone:string}) {
  const due = plans.useGetOccurrencesQuery()
  const accounts = plans.useGetAccountsQuery()
  const today = localDate(zone)
  const end = new Date(Date.parse(today) + 7*86400000).toISOString().slice(0,10)
  const items = due.data?.filter(o => o.state === 'OPEN' && o.dueDate < end)
  return <section className="ledger"><Link to="/bills"><h2>Next 7 days and overdue</h2></Link>
    {due.isError ? 'Could not load due items.' : !items ? 'Loading…' : !items.length ? 'Nothing due.' :
      items.map(o => <Link className="item" to="/bills" key={o.id}>{o.name} · {o.dueDate} {o.tentative && '(tentative)'}
        <strong>{accounts.data?.find(a => a.id === o.accountId)?.currency} {o.amount}</strong></Link>)}
  </section>
}

export function Forecast() {
  const base = plans.useForecastQuery(undefined, {refetchOnMountOrArgChange:true})
  const [simulate, scenario] = plans.useScenarioMutation()
  if (!base.data) return <p>{base.isError ? 'Forecast unavailable.' : 'Loading…'}</p>
  if (!base.data.length) return <Link to="/accounts">Add an account to start forecasting</Link>
  const dates = base.data[0].days
  return <div className="profile"><section>
    <h2>Can I spend this?</h2>
    <p>Try a temporary expense. Tentative and overdue income are excluded.</p>
    <form onSubmit={e => {
      e.preventDefault()
      const values = new FormData(e.currentTarget)
      simulate({scenario:{accountId:String(values.get('account')), amount:String(values.get('amount')), date:String(values.get('date'))}})
    }}>
      <label>Account<select name="account">{base.data.map(a => <option key={a.accountId} value={a.accountId}>{a.alias}</option>)}</select></label>
      <label>Amount<input name="amount" required inputMode="decimal" /></label>
      <label>Date<input type="date" name="date" required min={dates[0].date} defaultValue={dates[0].date} max={dates[29].date} /></label>
      <button className="solid" disabled={scenario.isLoading}>Try expense</button>
      {scenario.isError && <p role="alert">Check your amount and date.</p>}
      {scenario.data && <button type="button" onClick={scenario.reset}>Clear scenario</button>}
    </form></section>
    {(scenario.data ?? base.data).map(a => {
      const points = a.days.map(d => Number(d.closing))
      const min = Math.min(...points), range = Math.max(...points)-min || 1
      return <section key={a.accountId}>
        <h2>{a.alias} · {a.currency}</h2>
        <p>{scenario.data ? 'Scenario' : '30 days'} · Posted {a.posted}</p>
        <p>Lowest {a.lowest} on {a.lowDate} · Closing {a.closing}</p>
        <strong>{a.shortfall ? 'Shortfall from '+a.shortfall : 'No projected shortfall'}</strong>
        <svg role="img" aria-label="Daily closing balances, listed below" viewBox="0 0 300 85">
          <polyline stroke="currentColor" fill="none" strokeWidth="2" points={points.map((n,i)=> (i*10+5)+','+(78-(n-min)/range*70)).join(' ')} />
        </svg>
        <details><summary>Daily balances and causes</summary>{a.days.map(d =>
          <div key={d.date}><p>{d.date} · Close {d.closing}</p>
            {d.events.map(x => <div key={x.id ?? 'scenario'}>{x.name} · {x.amount} → {x.balance}</div>)}
          </div>)}</details>
      </section>
    })}
  </div>
}

export function Budgets({zone}:{zone:string}) {
  const [month,setMonth] = useState(localDate(zone).slice(0,7))
  const categories = plans.useGetCategoriesQuery()
  const budgets = plans.useBudgetsQuery({month},{refetchOnMountOrArgChange:true})
  const [save,state] = plans.useSaveLimitMutation()
  const [key] = useState(createKeyFactory)
  return <div className="profile"><section>
    <h2>Monthly limits</h2>
    <label>Month<input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} /></label>
    <form onSubmit={async e => {
      e.preventDefault()
      const form = new FormData(e.currentTarget)
      const categoryId = String(form.get('category')) || undefined
      const version = budgets.currentData?.find(b => (b.categoryId ?? undefined) === categoryId)?.version
      const limit = {month,categoryId,version,limit:String(form.get('limit'))}
      const result = await save({limit,'Idempotency-Key':key(limit)})
      if (!result.error) budgets.refetch()
    }}>
      <label>Category<select name="category"><option value="">All expenses</option>
        {categories.data?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Limit<input name="limit" required inputMode="decimal"/></label>
      <button className="solid" disabled={!budgets.currentData || state.isLoading}>Save limit</button>
      {(state.isError || budgets.isError) && <p role="alert">Check the amount and refresh to review any changes.</p>}
    </form>
  </section>
  {budgets.currentData?.map(b => <section key={b.id}>
    <h2>{b.name} · {b.currency}</h2>
    <details><summary>Remaining {b.remaining}</summary>
      <p>Limit {b.limit} − actual {b.actual} − committed {b.committed}</p>
      {b.items.map(i => <Link className="item" key={i.id} to={i.committed?'/bills':'/transactions'}>
        {i.date} · {i.name} · {i.committed?'Committed':'Posted'} {i.amount}</Link>)}
    </details></section>)}</div>
}
