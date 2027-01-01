import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight, Plus, Wallet } from 'lucide-react'
import type { Account, Entry } from './generated'
import { confirmBalance, errorMessage, ledger, matches } from './ledger'
import { AccountForm, Editor, TransactionForm } from './LedgerForms'

function Balances({ accounts }: { accounts: Account[] }) {
  return accounts.map(account => <div key={account.id} className="item">
    <div><strong>{account.alias}</strong>
      <small>{account.type}{account.lastFour && ' •• ' + account.lastFour}</small>
    </div>
    <div className="money">{account.currency} {account.balance}</div>
  </div>)
}

export function Accounts() {
  const [adding, setAdding] = useState(false)
  const {data, isError, refetch} = ledger.useGetAccountsQuery()
  return <section className="ledger">
    <div className="toolbar">
      <h2>Balances</h2>
      <button className="solid" onClick={() => setAdding(true)}><Plus />Add account</button>
    </div>
    {isError ? <button onClick={refetch}>Retry loading accounts</button>
      : !data ? <p role="status">Loading accounts…</p>
      : data.length ? <Balances accounts={data} />
      : <div className="empty"><Wallet /><h3>No accounts yet</h3><p>Start with a bank account, wallet, card or cash balance.</p></div>}
    {adding && <Editor title="Add account" close={() => setAdding(false)}>
      <AccountForm close={() => setAdding(false)} />
    </Editor>}
  </section>
}

export function Ledger({ timeZone, overview = false }: { timeZone: string, overview?: boolean }) {
  const accounts = ledger.useGetAccountsQuery()
  const categories = ledger.useGetCategoriesQuery()
  const entries = ledger.useGetTransactionsQuery()
  const [remove, { isLoading }] = ledger.useDeleteEntryMutation()
  const [editing, setEditing] = useState<Entry | 'new'>()
  const [search, setSearch] = useState('')
  const [account, setAccount] = useState('')
  const [category, setCategory] = useState('')
  const [direction, setDirection] = useState('')
  const [error, setError] = useState('')
  const close = () => setEditing(undefined)
  async function erase(entry: Entry) {
    if (!window.confirm('Delete this transaction and reverse its impact on the balance?')) return
    setError('')
    try {
      await confirmBalance(confirmOverdraft => remove({id: entry.id, version: entry.version, confirmOverdraft}).unwrap())
    } catch (reason) {
      setError(errorMessage(reason))
    }
  }

  const failed = [accounts, categories, entries].filter(query => query.isError)
  if (failed.length) return <p role="alert">Unable to load the ledger. <button onClick={() => failed.forEach(q => q.refetch())}>Retry</button></p>
  if (!accounts.data || !entries.data || !categories.data) return <p role="status">Loading ledger…</p>
  const filtered = entries.data.filter(e => matches(e, search, account, category, direction))
  const accountById = new Map(accounts.data.map(a => [a.id, a]))
  const categoryById = new Map(categories.data.map(c => [c.id, c.name]))
  const rows = (overview ? filtered.slice(0, 5) : filtered).map(entry => {
    const source = accountById.get(entry.accountId)
    const classification = categoryById.get(entry.categoryId)
    return <div className="item" key={entry.id}>
      <div>
        <strong>{entry.merchant || classification}</strong>
        <small>{entry.postedOn} · {source?.alias} · {classification}</small>
        {!overview && <>
          {entry.tags.length > 0 && <small>{entry.tags.map(tag => '#' + tag).join(' ')}</small>}
          {entry.notes && <p>{entry.notes}</p>}
        </>}
      </div>
      <div className="money">{source?.currency} {entry.amount}</div>
      {!overview && <div className="actions">
        <button onClick={() => setEditing(entry)}>Edit</button>
        <button disabled={isLoading} onClick={() => erase(entry)}>Delete</button>
      </div>}
    </div>
  })

  if (overview) return <>
    <section className="banner">
      <h2>Your financial overview</h2>
      <p>Track balances and spending across your accounts.</p>
      <Link to="/accounts">View accounts <ArrowRight /></Link>
    </section>
    <div className="panels">
      <section className="ledger">
        <Link to="/accounts" className="heading"><h2>Balances</h2><ChevronRight /></Link>
        {accounts.data.length ? <Balances accounts={accounts.data} /> : <p>No accounts yet</p>}
      </section>
      <section className="ledger">
        <Link to="/transactions" className="heading"><h2>Recent transactions</h2><ChevronRight /></Link>
        {rows.length ? rows : <p>No transactions yet</p>}
      </section>
    </div>
  </>

  if (!accounts.data.length) return <section className="empty"><Wallet /><h2>Add your first account to record transactions</h2><Link to="/accounts">View accounts</Link></section>
  return <section className="ledger">
    <div className="toolbar">
      <h2>Activity</h2>
      <button className="solid" onClick={() => setEditing('new')}><Plus />Add transaction</button>
    </div>
    <div className="filters">
      <label>Search<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Merchant, tag or note" /></label>
      <label>Account<select value={account} onChange={e => setAccount(e.target.value)}>
        <option value="">All accounts</option>
        {accounts.data.map(a => <option key={a.id} value={a.id}>{a.alias}</option>)}
      </select></label>
      <label>Category<select value={category} onChange={e => setCategory(e.target.value)}>
        <option value="">All categories</option>
        {categories.data.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select></label>
      <label>Direction<select value={direction} onChange={e => setDirection(e.target.value)}>
        <option value="">Both</option><option value="income">Income</option><option value="expense">Expense</option>
      </select></label>
    </div>
    {error && <p role="alert">{error}</p>}
    {rows.length ? rows : <div className="empty"><p>{entries.data.length ? 'No matching transactions' : 'No transactions yet'}</p></div>}
    {editing && <Editor title={editing === 'new' ? 'Add transaction' : 'Edit transaction'} close={close}>
      <TransactionForm entry={editing === 'new' ? undefined : editing} accounts={accounts.data}
        categories={categories.data} timeZone={timeZone} close={close} />
    </Editor>}
  </section>
}
