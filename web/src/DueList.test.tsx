import './dialogTest'
import { expect, test, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import userEvent from '@testing-library/user-event'
import { createStore } from './store'
import { dueGroup } from './DueList'
import { Calendar, shiftDay } from './Calendar'
import type { Occurrence } from './generated'
import { Payment } from './Payment'

const bill: Occurrence = {
  id:'o', accountId:'a', scheduleId:'s', categoryId:'c', amount:'-750.00', name:'Rent',
  dueDate:'2028-02-29', originalDate:'2028-02-29', tentative:false, state:'OPEN', version:3,
  dismissed:false, createdPayment:false,
}

test('uses local date strings for due groups and snoozing across leap day', () => {
  expect(shiftDay('2028-02-28', 1)).toBe('2028-02-29')
  expect(shiftDay('2028-02-29', 1)).toBe('2028-03-01')
  expect(dueGroup(bill, '2028-02-28')).toBe('Upcoming')
  expect(dueGroup(bill, '2028-02-29')).toBe('Today')
  expect(dueGroup(bill, '2028-03-01')).toBe('Overdue')
  expect(dueGroup({...bill,state:'PAID'}, '2028-03-01')).toBe('Paid')
})

test('calendar shows the number of expenses and expected income and handles month boundaries', async () => {
  const select = vi.fn()
  const items = [bill, {...bill,id:'i',amount:'1450'}, {...bill,id:'ignored',state:'PAID' as const}]
  render(<Calendar items={items} today="2028-02-29" selected="2028-02-02" select={select} />)
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', {name:'2028-02-29, 1 due, 1 expected'}))
  expect(select).toHaveBeenCalledWith('2028-02-29')
  await user.click(screen.getByRole('button', {name:'Next month'}))
  expect(select).toHaveBeenCalledWith('2028-03-01')
})

test('only links a suggested payment after selection and explicit confirmation', async () => {
  const posted = vi.fn()
  vi.stubGlobal('fetch', async (input: Request | string) => {
    if (typeof input === 'string') return Response.json({token:'csrf'})
    if (input.method === 'GET') return Response.json([{id:'tx', postedOn:'2028-03-01', merchant:'Apartment', amount:'-750.00'}])
    posted(await input.json())
    return Response.json({...bill, state:'PAID'})
  })
  render(<Provider store={createStore()}><Payment mode="match" item={bill} account="Bank"
    today="2028-03-01" close={vi.fn()} /></Provider>)
  const user = userEvent.setup()
  await user.click(await screen.findByRole('radio'))
  expect(posted).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', {name:'Link transaction'}))
  await waitFor(() => expect(posted).toHaveBeenCalledWith({ transactionId:'tx', version:3, confirmOverdraft:false }))
})
