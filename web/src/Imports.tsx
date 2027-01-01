import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { sessionFetch } from './api'
import { confirmBalance, createKeyFactory, errorMessage, ledger } from './ledger'

type Batch = { id: string, createdAt: string, count: number, undone: boolean }
type Row = { date: string, merchant: string, amount: string }
type Result = { changed: number, skipped: number }
type Preview = { rows: Row[], duplicates: boolean[] }
const batches = ledger.injectEndpoints({
  endpoints: build => ({
    importBatches: build.query<Batch[],void>({ query: () => '/api/v1/imports' }),
  }),
})

async function post<T>(path: string, input: object, key?: string): Promise<T> {
  const headers = new Headers()
  if (key) headers.set('Idempotency-Key', key)
  if (!(input instanceof FormData)) headers.set('Content-Type','application/json')
  const response = await sessionFetch(new URL('/api/v1/imports' + path, location.origin), {
    method: 'POST', headers, body: input instanceof FormData ? input : JSON.stringify(input),
  })
  if (!response.ok) throw { status: response.status, data: await response.json().catch(() => ({})) }
  return response.json()
}

// Decimal text stays exact even above Number.MAX_SAFE_INTEGER.
function minor(value: string, digits: number) {
  if (!/^-?\d+(\.\d+)?$/.test(value)) return
  const [whole, fraction = ''] = value.split('.')
  if (fraction.length <= digits) return BigInt(whole + fraction.padEnd(digits,'0'))
}

export default function Imports() {
  const dispatch = useDispatch()
  const accounts = ledger.useGetAccountsQuery()
  const categories = ledger.useGetCategoriesQuery()
  const history = batches.useImportBatchesQuery()
  const [account, setAccount] = useState('')
  const [category, setCategory] = useState('')
  const [table, setTable] = useState<string[][]>([])
  const [columns, setColumns] = useState([0,1,2])
  const [preview, setPreview] = useState<Preview>()
  const [omitted, setOmitted] = useState<number[]>([])
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  const [statement,setStatement] = useState('')
  const [key] = useState(createKeyFactory)
  const [undoKey] = useState(createKeyFactory)

  if (accounts.isError || categories.isError) return <p role="alert">Could not load the ledger.</p>
  if (!accounts.data || !categories.data) return <p role="status">Loading accounts…</p>
  if (!accounts.data.length) return <p>Add an account before importing or exporting statements.</p>
  const selected = accounts.data.find(a => a.id === account) ?? accounts.data[0]
  const accountId = selected.id
  const categoryId = category || categories.data[0]?.id
  const digits = selected.balance.split('.')[1]?.length ?? 0
  const target = minor(statement, digits)
  const difference = target === undefined ? null : target - minor(selected.balance, digits)!
  const included = preview?.rows.filter((_,i) => !preview.duplicates[i] && !omitted.includes(i)) ?? []

  async function perform(work: () => Promise<void>) {
    setBusy(true)
    setNotice('')
    try { await work() }
    catch (err) {
      setNotice(err instanceof Error ? 'Check your file and mapping. Use ISO dates, signed decimal amounts and non-empty merchants.' : errorMessage(err))
    } finally { setBusy(false) }
  }

  function reset() { setPreview(undefined); setOmitted([]); setNotice('') }
  function complete(result: Result) {
    reset()
    setNotice(result.changed + ' changed, ' + result.skipped + ' skipped.')
    dispatch(ledger.util.invalidateTags(['Accounts','Transactions']))
    history.refetch()
  }

  async function inspect() {
    reset()
    if (new Set(columns).size !== 3) throw Error()
    const rows = table.slice(1).map(row => {
      const [date,merchant,amount] = columns.map(col => row[col]?.trim())
      if (!date || !merchant || !amount) throw Error()
      return { date, merchant, amount }
    })
    const duplicates = await post<boolean[]>('/preview',{ accountId, categoryId, rows, confirmOverdraft:false })
    setPreview({ rows, duplicates })
  }

  async function save() {
    const input = { accountId, categoryId, rows:included }
    await confirmBalance(async confirmOverdraft => {
      complete(await post<Result>('',{...input,confirmOverdraft},key(input)))
    })
  }

  async function undo(id:string) {
    if (!window.confirm('Undo this import? Edited and bill-linked transactions will stay.')) return
    await confirmBalance(async confirmed => {
      complete(await post<Result>('/'+id+'/undo?confirmOverdraft='+confirmed,{},undoKey(id)))
    })
  }

  return <div className="profile">
    <section>
      <h2>Statement reconciliation</h2>
      <label>Account<select disabled={busy} value={accountId} onChange={e => {reset();setAccount(e.target.value);setStatement('')}}>
        {accounts.data.map(a => <option key={a.id} value={a.id}>{a.alias} ({a.currency})</option>)}
      </select></label>
      <p>Posted balance {selected.currency} {selected.balance}</p>
      <label>Statement ending balance<input inputMode="decimal" value={statement} onChange={e => setStatement(e.target.value)}/></label>
      {statement && <p role="status">{difference === null ? 'Enter a valid balance.' :
        difference === 0n ? 'Balances match.' : 'Statement minus ledger: ' + difference + ' minor units ('+selected.currency+')'}</p>}
    </section>
    <section>
      <h2>Import statement</h2>
      <p>CSV or Excel with a header row, or OFX. Up to 500 transactions and 1 MB. Confirm that amounts are in {selected.currency}. Expenses are negative.</p>
      <fieldset disabled={busy}>
        <label>Statement file<input style={{maxWidth:'100%'}} type="file" accept=".csv,.xlsx,.xls,.ofx" onChange={e => {
          reset(); setTable([]); setColumns([0,1,2])
          const file=e.target.files?.[0]
          if (file) perform(async () => {
            const data = new FormData()
            data.append('file',file)
            setTable(await post<string[][]>('/parse',data))
          })
        }}/></label>
        {table.length > 0 && <>
          <label>Category<select value={categoryId} onChange={e => {reset();setCategory(e.target.value)}}>
            {categories.data.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
          {['Date (YYYY-MM-DD)','Merchant','Signed amount'].map((label,i) => <label key={label}>{label}
            <select value={columns[i]} onChange={e => {reset();setColumns(columns.map((n,j)=>i===j?Number(e.target.value):n))}}>
              {table[0].map((column,n) => <option key={n} value={n}>{n+1} · {column}</option>)}
            </select></label>)}
          <button onClick={()=>perform(inspect)}>Preview rows</button>
        </>}
        {preview && <>
          <p>Matching dates, merchants and amounts in this account are skipped. Clear any other rows to exclude them.</p>
          {preview.rows.map((r,i) => <label key={i} className="check">
            <input type="checkbox" checked={!preview.duplicates[i] && !omitted.includes(i)}
              disabled={preview.duplicates[i]} onChange={e => setOmitted(e.target.checked ? omitted.filter(n => n !== i) : [...omitted,i])}/>
            {r.date} · {r.merchant} · {r.amount} {preview.duplicates[i] && '· Duplicate'}
          </label>)}
          <button className="solid" disabled={!included.length} onClick={()=>perform(save)}>Import {included.length} selected</button>
        </>}
      </fieldset>
      <p role="status">{busy ? 'Working…' : notice}</p>
    </section>
    <section>
      <h2>Import history</h2>
      {history.isError ? 'History unavailable.' : history.data?.length === 0 && 'No imports yet.'}
      {history.data?.map(batch => <div className="item" key={batch.id}>
        <span>{new Date(batch.createdAt).toLocaleString()} · {batch.count} remaining</span>
        {batch.undone ? 'Undone' : <button disabled={busy} onClick={()=>perform(()=>undo(batch.id))}>Undo</button>}
      </div>)}
    </section>
    <section>
      <h2>Export transactions</h2>
      <form action="/api/v1/exports" method="get">
        <input type="hidden" name="accountId" value={accountId} />
        <label>From<input type="date" name="from" required /></label>
        <label>Through<input type="date" name="to" required /></label>
        <label>Format<select name="format"><option value="csv">CSV</option><option value="pdf">PDF (ASCII text)</option></select></label>
        <button className="solid">Download</button>
      </form>
    </section>
  </div>
}
