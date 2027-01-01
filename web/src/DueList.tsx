import { useState } from 'react'
import type { Account, Occurrence } from './generated'
import { OccurrenceEditor } from './OccurrenceEditor'

export type DueProps = { items: Occurrence[], accounts: Map<string,Account>, today: string }

export function DueList({ items, accounts }: DueProps) {
  const [editing, setEditing] = useState<Occurrence>()
  if (!items.length) return null
  return <section className="ledger">
    <h2>Scheduled dates</h2>
    {items.map(item => <div key={item.id} className="item">
      <div><strong>{item.name}</strong><small>{item.dueDate} · {item.state}</small></div>
      <div className="money">{accounts.get(item.accountId)?.currency} {item.amount}</div>
      {item.state !== 'PAID' && <button onClick={() => setEditing(item)}>Change or skip</button>}
    </div>)}
    {editing && <OccurrenceEditor item={editing} close={() => setEditing(undefined)} />}
  </section>
}
