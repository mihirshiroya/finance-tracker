import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Occurrence } from './generated'

// Calendar inputs carry a date only. UTC keeps the day stable across client time zones.
export function shiftDay(iso: string, days: number) {
  const date = new Date(iso + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function Calendar({ items, today, selected, select }: {
  items: Occurrence[], today: string, selected: string, select: (date: string) => void
}) {
  const first = new Date(selected.slice(0, 7) + '-01T00:00:00Z')
  const year = first.getUTCFullYear(), month = first.getUTCMonth()
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const monthLabel = first.toLocaleDateString(undefined, { year:'numeric', month:'long', timeZone:'UTC' })
  const move = (delta: number) => select(new Date(Date.UTC(year, month + delta, 1)).toISOString().slice(0, 10))
  const totals = new Map<string, { income: number, expenses: number }>()
  for (const item of items) {
    if (item.state !== 'OPEN') continue
    const day = totals.get(item.dueDate) ?? { income:0, expenses:0 }
    day[item.amount.startsWith('-') ? 'expenses' : 'income']++
    totals.set(item.dueDate, day)
  }
  return <>
    <div className="toolbar">
      <button aria-label="Previous month" onClick={() => move(-1)}><ChevronLeft /></button>
      <h3 aria-live="polite">{monthLabel}</h3>
      <button aria-label="Next month" onClick={() => move(1)}><ChevronRight /></button>
    </div>
    <div className="month">
      {['Su','Mo','Tu','We','Th','Fr','Sa'].map(day => <span key={day}>{day}</span>)}
      {Array.from({ length: count }, (_, i) => {
        const date = selected.slice(0, 8) + String(i + 1).padStart(2, '0')
        const day = totals.get(date)
        const description = day ? day.expenses + ' due, ' + day.income + ' expected' : 'No open items'
        return <button key={date} aria-label={date + ', ' + description}
          style={i === 0 ? { gridColumnStart:first.getUTCDay() + 1 } : undefined}
          aria-current={date === today ? 'date' : undefined} aria-pressed={date === selected}
          onClick={() => select(date)}>
          {i + 1}
          <span>{day?.expenses ? '−' + day.expenses : ''} {day?.income ? '+' + day.income : ''}</span>
        </button>
      })}
    </div>
    <div className="toolbar"><small>− bills due · + expected income</small>
      <button onClick={() => select(today)}>Today</button>
    </div>
    <h3>{selected}</h3>
  </>
}
